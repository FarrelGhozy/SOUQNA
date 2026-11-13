import { Elysia, t } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { storageService, type StorageFolder } from '../../services/storage/index.js';
import { AppError, ok } from '../../utils/response.js';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MAX_SIZES: Record<StorageFolder, number> = {
  avatars: 2 * 1024 * 1024, // 2MB
  stores: 2 * 1024 * 1024,  // 2MB
  products: 5 * 1024 * 1024, // 5MB
};

export const uploadRoutes = new Elysia({ prefix: '/uploads' })
  .use(authContext)
  .post(
    '/',
    async ({ user, body }) => {
      requireAuth(user);

      const folder = body.folder as StorageFolder;
      if (!['avatars', 'stores', 'products'].includes(folder)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Folder tujuan tidak valid. Pilihan: avatars, stores, products.');
      }

      const file = body.file;
      if (!file || !(file instanceof Blob)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Berkas gambar wajib diunggah.');
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `Format berkas tidak didukung: ${file.type}. Format yang diperbolehkan: JPEG, PNG, WebP.`
        );
      }

      const maxSize = MAX_SIZES[folder];
      if (file.size > maxSize) {
        const mb = maxSize / (1024 * 1024);
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `Ukuran berkas melebihi batas maksimum untuk folder ${folder} (${mb} MB).`
        );
      }

      const result = await storageService.upload(file, {
        folder,
        mimeType: file.type,
        originalFilename: file.name,
      });

      return ok(result, 'Berkas berhasil diunggah.');
    },
    {
      body: t.Object({
        folder: t.String(),
        file: t.File(),
      }),
      detail: {
        tags: ['Uploads & Media'],
        summary: 'Mengunggah gambar ke storage aktif (Local / S3)',
      },
    }
  );
