import { Errors } from '../../lib/errors.js';
import { storageService, type StorageFolder } from '../../services/storage/index.js';

const ALLOWED_FOLDERS = new Set<StorageFolder>(['avatars', 'stores', 'products']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MAX_SIZES: Record<StorageFolder, number> = {
  avatars: 2 * 1024 * 1024, // 2MB
  stores: 2 * 1024 * 1024, // 2MB
  products: 5 * 1024 * 1024, // 5MB
};

function isStorageFolder(value: string): value is StorageFolder {
  return ALLOWED_FOLDERS.has(value as StorageFolder);
}

export const uploadService = {
  async uploadImage(folderInput: string, file: File | Blob | unknown) {
    if (!isStorageFolder(folderInput)) {
      throw Errors.validation('Folder tujuan tidak valid. Pilihan: avatars, stores, products.');
    }

    if (!file || !(file instanceof Blob)) {
      throw Errors.validation('Berkas gambar wajib diunggah.');
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throw Errors.validation(
        `Format berkas tidak didukung: ${file.type}. Format yang diperbolehkan: JPEG, PNG, WebP.`
      );
    }

    const maxSize = MAX_SIZES[folderInput];
    if (file.size > maxSize) {
      const mb = maxSize / (1024 * 1024);
      throw Errors.validation(
        `Ukuran berkas melebihi batas maksimum untuk folder ${folderInput} (${mb} MB).`
      );
    }

    const originalFilename = file instanceof File ? file.name : undefined;

    return await storageService.upload(file, {
      folder: folderInput,
      mimeType: file.type,
      originalFilename,
    });
  },
};
