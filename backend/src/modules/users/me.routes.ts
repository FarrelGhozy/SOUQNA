import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { updateProfileSchema } from './me.schema.js';
import { meService } from './me.service.js';

export const meRoutes = new Elysia({ prefix: '/me' })
  .use(authContext)
  .get(
    '/',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await meService.getMe(authed.id);
      return ok(data, 'Profil pengguna berhasil dimuat.');
    },
    {
      detail: {
        tags: ['User & Profile'],
        summary: 'Mengambil data profil pengguna yang sedang login',
      },
    }
  )
  .patch(
    '/',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await meService.updateProfile(authed.id, {
        fullName: body.full_name,
        phone: body.phone,
        defaultLocation: body.default_location,
        avatarUrl: body.avatar_url,
      });
      return ok(data, 'Profil berhasil diperbarui.');
    },
    {
      ...updateProfileSchema,
      detail: {
        tags: ['User & Profile'],
        summary: 'Memperbarui profil pengguna',
      },
    }
  );
