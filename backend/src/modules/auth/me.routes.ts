import { Elysia, t } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { authService } from './auth.service.js';
import { ok } from '../../utils/response.js';

export const meRoutes = new Elysia({ prefix: '/me' })
  .use(authContext)
  .get(
    '/',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await authService.getMe(authed.id);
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
      const data = await authService.updateProfile(authed.id, {
        fullName: body.full_name,
        phone: body.phone,
        defaultLocation: body.default_location,
        avatarUrl: body.avatar_url,
      });
      return ok(data, 'Profil berhasil diperbarui.');
    },
    {
      body: t.Object({
        full_name: t.Optional(t.String()),
        phone: t.Optional(t.String()),
        default_location: t.Optional(t.String()),
        avatar_url: t.Optional(t.String()),
      }),
      detail: {
        tags: ['User & Profile'],
        summary: 'Memperbarui profil pengguna',
      },
    }
  )
  .put(
    '/password',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      await authService.changePassword(authed.id, body.current_password, body.new_password);
      return ok(null, 'Kata sandi berhasil diubah.');
    },
    {
      body: t.Object({
        current_password: t.String(),
        new_password: t.String({ minLength: 6 }),
      }),
      detail: {
        tags: ['User & Profile'],
        summary: 'Mengubah kata sandi akun',
      },
    }
  );
