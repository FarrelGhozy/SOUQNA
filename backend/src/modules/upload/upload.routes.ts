import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { uploadFileSchema } from './upload.schema.js';
import { uploadService } from './upload.service.js';

export const uploadRoutes = new Elysia({ prefix: '/uploads' })
  .use(authContext)
  .post(
    '/',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const result = await uploadService.uploadImage(body.folder, body.file, authed.id);
      return ok(result, 'Berkas berhasil diunggah.');
    },
    {
      ...uploadFileSchema,
      detail: {
        tags: ['Uploads & Media'],
        summary: 'Mengunggah gambar ke storage aktif (S3 WebP-only)',
      },
    }
  );
