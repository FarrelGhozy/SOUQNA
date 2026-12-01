export type StorageFolder = 'avatars' | 'stores' | 'products';

export interface StorageUploadResult {
  key: string;       // e.g. "products/c4a1b2c3-uuid.webp"
  url: string;       // Public accessible URL
  mimeType: string;  // image/jpeg, image/png, image/webp
  sizeBytes: number; // File size in bytes
}

export interface UploadOptions {
  folder: StorageFolder;
  originalFilename?: string;
  mimeType: string;
  /** Opsional: kunci deterministik (misal "products/ayam-geprek.jpg") agar re-seed tidak menduplikasi objek. */
  key?: string;
}

export interface IStorageService {
  upload(
    file: Blob | Buffer | Uint8Array | ArrayBuffer,
    options: UploadOptions
  ): Promise<StorageUploadResult>;
  delete(key: string): Promise<boolean>;
  getUrl(key: string): string;
}
