import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../../config/env.js';
import type {
  IStorageService,
  StorageObjectResult,
  StorageUploadResult,
  UploadOptions,
} from './storage.interface.js';

export class S3StorageDriver implements IStorageService {
  private client: S3Client;
  private bucket: string;
  private endpoint: string;
  private forcePathStyle: boolean;
  private publicUrlPrefix: string;

  constructor(customClient?: S3Client) {
    this.bucket = env.S3_BUCKET;
    this.endpoint = env.S3_ENDPOINT.replace(/\/$/, '');
    this.forcePathStyle = env.S3_FORCE_PATH_STYLE;
    this.publicUrlPrefix = env.S3_PUBLIC_URL_PREFIX.replace(/\/$/, '');

    this.client =
      customClient ??
      new S3Client({
        region: env.S3_REGION || 'us-east-1',
        endpoint: this.endpoint || undefined,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
        forcePathStyle: this.forcePathStyle,
      });
  }

  private getExtension(mimeType: string, filename?: string): string {
    switch (mimeType.toLowerCase()) {
      case 'image/jpeg':
      case 'image/jpg':
        return '.jpg';
      case 'image/png':
        return '.png';
      case 'image/webp':
        return '.webp';
      case 'image/svg+xml':
        return '.svg';
      default:
        if (filename && filename.includes('.')) {
          const ext = path.extname(filename).toLowerCase();
          if (['.jpg', '.jpeg', '.png', '.webp', '.svg'].includes(ext)) {
            return ext === '.jpeg' ? '.jpg' : ext;
          }
        }
        return '.webp';
    }
  }

  async upload(
    file: Blob | Buffer | Uint8Array | ArrayBuffer,
    options: UploadOptions
  ): Promise<StorageUploadResult> {
    const ext = this.getExtension(options.mimeType, options.originalFilename);
    const key = options.key
      ? options.key.replace(/^\/+/, '').replace(/\.\./g, '')
      : `${options.folder}/${crypto.randomUUID()}${ext}`;

    let buffer: Uint8Array;
    if (file instanceof Blob) {
      const arrayBuf = await file.arrayBuffer();
      buffer = new Uint8Array(arrayBuf);
    } else if (file instanceof ArrayBuffer) {
      buffer = new Uint8Array(file);
    } else {
      buffer = file as Uint8Array;
    }

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: options.mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    return {
      key,
      url: this.getUrl(key),
      mimeType: options.mimeType,
      sizeBytes: buffer.byteLength,
    };
  }

  private inferContentType(key: string): string {
    switch (path.extname(key).toLowerCase()) {
      case '.webp':
        return 'image/webp';
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.svg':
        return 'image/svg+xml';
      default:
        return 'application/octet-stream';
    }
  }

  async getObject(key: string): Promise<StorageObjectResult | null> {
    const cleanKey = key.replace(/^\/+/, '');
    try {
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: cleanKey,
        })
      );
      if (!res.Body) {
        return null;
      }

      const body =
        typeof res.Body.transformToWebStream === 'function'
          ? (res.Body.transformToWebStream() as ReadableStream<Uint8Array>)
          : await res.Body.transformToByteArray();

      return {
        body,
        contentType: res.ContentType || this.inferContentType(cleanKey),
        contentLength: res.ContentLength,
        etag: res.ETag,
      };
    } catch (err) {
      const e = err as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
      if (
        e?.name === 'NoSuchKey' ||
        e?.name === 'NotFound' ||
        e?.Code === 'NoSuchKey' ||
        e?.$metadata?.httpStatusCode === 404
      ) {
        return null;
      }
      throw err;
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      );
      return true;
    } catch {
      return false;
    }
  }

  async ensurePublicReadAndCors(): Promise<void> {
    try {
      await this.client.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [
              {
                Effect: 'Allow',
                Principal: { AWS: ['*'] },
                Action: ['s3:GetObject'],
                Resource: [`arn:aws:s3:::${this.bucket}/*`],
              },
            ],
          }),
        })
      );
      await this.client.send(
        new PutBucketCorsCommand({
          Bucket: this.bucket,
          CORSConfiguration: {
            CORSRules: [
              {
                AllowedHeaders: ['*'],
                AllowedMethods: ['GET', 'HEAD'],
                AllowedOrigins: ['*'],
                ExposeHeaders: ['ETag'],
                MaxAgeSeconds: 3600,
              },
            ],
          },
        })
      );
    } catch (err) {
      console.warn('⚠️  Gagal mengatur public policy/CORS bucket S3 (pastikan bucket sudah public-read):', err);
    }
  }

  getUrl(key: string): string {
    const cleanKey = key.replace(/^\/+/, '');
    if (this.publicUrlPrefix) {
      return `${this.publicUrlPrefix}/${cleanKey}`;
    }
    return `${env.BETTER_AUTH_URL}/api/v1/media/${cleanKey}`;
  }
}
