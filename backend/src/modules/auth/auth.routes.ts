import { Elysia, t } from 'elysia';
import { authService } from './auth.service.js';
import { ok } from '../../utils/response.js';

export const authRoutes = new Elysia({ prefix: '/auth' })
  .post(
    '/register',
    async ({ body }) => {
      const result = await authService.register({
        email: body.email,
        password: body.password,
        fullName: body.full_name,
        phone: body.phone,
        defaultLocation: body.default_location,
      });
      return ok(result, 'Pendaftaran akun berhasil.');
    },
    {
      body: t.Object({
        email: t.String({ format: 'email' }),
        password: t.String({ minLength: 6 }),
        full_name: t.String({ minLength: 1 }),
        phone: t.Optional(t.String()),
        default_location: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Pendaftaran akun civitas baru',
      },
    }
  )
  .post(
    '/login',
    async ({ body }) => {
      const result = await authService.login({
        email: body.email,
        password: body.password,
      });
      return ok(result, 'Berhasil masuk.');
    },
    {
      body: t.Object({
        email: t.String(),
        password: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Masuk akun civitas',
      },
    }
  )
  .post(
    '/refresh',
    async ({ body }) => {
      const result = await authService.refresh(body.refresh_token);
      return ok(result, 'Token berhasil diperbarui.');
    },
    {
      body: t.Object({
        refresh_token: t.String(),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Rotasi refresh token baru',
      },
    }
  )
  .post(
    '/logout',
    async ({ body }) => {
      const result = await authService.logout(body?.refresh_token);
      return ok(result, 'Berhasil keluar.');
    },
    {
      body: t.Optional(
        t.Object({
          refresh_token: t.Optional(t.String()),
        })
      ),
      detail: {
        tags: ['Authentication'],
        summary: 'Keluar dan mencabut sesi token aktif',
      },
    }
  )
  .post(
    '/google',
    async ({ body }) => {
      const result = await authService.googleLogin(body.id_token);
      return ok(result, 'Berhasil masuk dengan akun Google.');
    },
    {
      body: t.Object({
        id_token: t.String({ minLength: 1 }),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Masuk atau pendaftaran akun civitas melalui Google OAuth ID-Token',
      },
    }
  )
  .post(
    '/forgot-password',
    async ({ body, request }) => {
      const clientIp = request.headers.get('x-forwarded-for') || '127.0.0.1';
      const result = await authService.forgotPassword(body.email, clientIp);
      return ok(result, result.message);
    },
    {
      body: t.Object({
        email: t.String({ format: 'email' }),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Permintaan tautan pemulihan kata sandi civitas',
      },
    }
  )
  .post(
    '/reset-password',
    async ({ body }) => {
      const result = await authService.resetPassword(body.token, body.new_password);
      return ok(result, result.message);
    },
    {
      body: t.Object({
        token: t.String({ minLength: 1 }),
        new_password: t.String({ minLength: 6 }),
      }),
      detail: {
        tags: ['Authentication'],
        summary: 'Mengatur ulang kata sandi dengan token pemulihan',
      },
    }
  );
