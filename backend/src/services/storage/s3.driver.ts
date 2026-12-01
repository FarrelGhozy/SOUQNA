import path from 'node:path';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../../config/env.js';
import type { IStorageService, StorageUploadResult, UploadOptions } from './storage.interface.js';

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
      })
    );

    return {
      key,
      url: this.getUrl(key),
      mimeType: options.mimeType,
      sizeBytes: buffer.byteLength,
    };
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

  getUrl(key: string): string {
    const cleanKey = key.replace(/^\/+/, '');
    if (this.publicUrlPrefix) {
      return `${this.publicUrlPrefix}/${cleanKey}`;
    }
    if (this.endpoint && this.forcePathStyle) {
      return `${this.endpoint}/${this.bucket}/${cleanKey}`;
    }
    return `https://${this.bucket}.s3.amazonaws.com/${cleanKey}`;
  }
}
