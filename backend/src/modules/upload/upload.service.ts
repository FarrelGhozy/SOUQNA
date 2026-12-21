import { Errors } from '../../lib/errors.js';
import { storageService, type StorageFolder } from '../../services/storage/index.js';
import { merchantRepository } from '../merchant/merchant.repository.js';

const ALLOWED_FOLDERS = new Set<StorageFolder>(['avatars', 'stores', 'products']);
const WEBP_MIME_TYPE = 'image/webp';

const MAX_SIZES: Record<StorageFolder, number> = {
  avatars: 1 * 1024 * 1024, // 1 MB (target klien <= 150 KB)
  stores: 1 * 1024 * 1024, // 1 MB (target klien <= 150 KB)
  products: 2 * 1024 * 1024, // 2 MB (target klien <= 300 KB)
};

function isStorageFolder(value: string): value is StorageFolder {
  return ALLOWED_FOLDERS.has(value as StorageFolder);
}

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '') || 'unknown';
}

/** Validasi magic bytes WebP: header `RIFF` di byte 0–3 dan `WEBP` di byte 8–11. */
export function isValidWebpBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  );
}

/**
 * Susun struktur folder bucket S3 yang rapi & terkelompok:
 * - avatars/<userId>/<uuid>.webp
 * - stores/<storeId>/logo-<uuid>.webp (atau stores/pending-<userId>/logo-<uuid>.webp)
 * - products/<storeId>/<yyyy>/<mm>/<uuid>.webp
 */
export function buildStructuredObjectKey(
  folder: StorageFolder,
  ownerId: string,
  storeId?: string | null,
  now: Date = new Date()
): string {
  const uuid = crypto.randomUUID();
  const safeUser = sanitizeSegment(ownerId);
  const safeStore = storeId ? sanitizeSegment(storeId) : null;

  switch (folder) {
    case 'avatars':
      return `avatars/${safeUser}/${uuid}.webp`;
    case 'stores':
      return safeStore
        ? `stores/${safeStore}/logo-${uuid}.webp`
        : `stores/pending-${safeUser}/logo-${uuid}.webp`;
    case 'products': {
      const year = String(now.getUTCFullYear());
      const month = String(now.getUTCMonth() + 1).padStart(2, '0');
      const scope = safeStore ?? `user-${safeUser}`;
      return `products/${scope}/${year}/${month}/${uuid}.webp`;
    }
  }
}

export const uploadService = {
  async uploadImage(folderInput: string, file: File | Blob | unknown, userId?: string) {
    if (!isStorageFolder(folderInput)) {
      throw Errors.validation('Folder tujuan tidak valid. Pilihan: avatars, stores, products.');
    }

    if (!file || !(file instanceof Blob)) {
      throw Errors.validation('Berkas gambar wajib diunggah.');
    }

    if (file.type !== WEBP_MIME_TYPE) {
      throw Errors.validation(
        `Format berkas tidak didukung: ${file.type || 'tidak diketahui'}. Seluruh gambar wajib berformat WebP (image/webp).`
      );
    }

    const maxSize = MAX_SIZES[folderInput];
    if (file.size > maxSize) {
      const mb = maxSize / (1024 * 1024);
      throw Errors.validation(
        `Ukuran berkas melebihi batas maksimum untuk folder ${folderInput} (${mb} MB).`
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isValidWebpBytes(bytes)) {
      throw Errors.validation(
        'Berkas bukan gambar WebP yang valid. Pastikan konversi WebP di perangkat berhasil.'
      );
    }

    const store =
      userId && (folderInput === 'stores' || folderInput === 'products')
        ? await merchantRepository.findStoreByOwnerId(userId)
        : null;

    if (folderInput === 'products' && userId && (!store || store.status !== 'ACTIVE')) {
      throw Errors.forbidden('Anda harus memiliki gerai toko aktif untuk mengunggah foto produk.');
    }

    const key = userId
      ? buildStructuredObjectKey(folderInput, userId, store?.id)
      : undefined;

    const originalFilename = file instanceof File ? file.name : undefined;

    const uploaded = await storageService.upload(bytes, {
      folder: folderInput,
      mimeType: WEBP_MIME_TYPE,
      originalFilename,
      key,
    });

    return {
      url: uploaded.url,
      key: uploaded.key,
      size: uploaded.sizeBytes,
      mime_type: uploaded.mimeType,
    };
  },
};
