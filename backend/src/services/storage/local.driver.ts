import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.js';
import type { IStorageService, StorageFolder, StorageUploadResult, UploadOptions } from './storage.interface.js';

export class LocalStorageDriver implements IStorageService {
  private baseDir: string;
  private baseUrl: string;

  constructor() {
    this.baseDir = path.resolve(process.cwd(), env.STORAGE_LOCAL_DIR);
    this.baseUrl = env.STORAGE_PUBLIC_BASE_URL.replace(/\/$/, '');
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
      default:
        if (filename && filename.includes('.')) {
          const ext = path.extname(filename).toLowerCase();
          if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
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
    const filename = `${crypto.randomUUID()}${ext}`;
    const targetDir = path.join(this.baseDir, options.folder);

    await fs.mkdir(targetDir, { recursive: true });

    const key = `${options.folder}/${filename}`;
    const fullPath = path.join(targetDir, filename);

    let buffer: Uint8Array;
    if (file instanceof Blob) {
      const arrayBuf = await file.arrayBuffer();
      buffer = new Uint8Array(arrayBuf);
    } else if (file instanceof ArrayBuffer) {
      buffer = new Uint8Array(file);
    } else {
      buffer = file as Uint8Array;
    }

    await Bun.write(fullPath, buffer);

    return {
      key,
      url: this.getUrl(key),
      mimeType: options.mimeType,
      sizeBytes: buffer.byteLength,
    };
  }

  async delete(key: string): Promise<boolean> {
    try {
      // Prevent path traversal
      const safeKey = path.normalize(key).replace(/^(\.\.[\/\\])+/, '');
      const fullPath = path.join(this.baseDir, safeKey);
      await fs.unlink(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  getUrl(key: string): string {
    const cleanKey = key.replace(/^\/+/, '');
    return `${this.baseUrl}/${cleanKey}`;
  }
}
