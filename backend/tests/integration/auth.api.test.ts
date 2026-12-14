import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { consumeTestResetToken } from '../../src/lib/auth.js';

interface AuthApiErrorJson {
  code?: string;
  message?: string;
}

interface AuthSessionJson {
  token?: string | null;
  redirect?: boolean;
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

interface MePayload {
  id: string;
  email: string;
  roles: string[];
  has_store: boolean;
  store_id?: string | null;
  profile: {
    id?: string;
    full_name: string;
    phone: string | null;
    avatar_url: string | null;
    default_location: string | null;
  };
  store: {
    id: string;
    name: string;
    slug: string;
    status: string;
  } | null;
}

interface UpdatedProfilePayload {
  id: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  default_location: string | null;
}

describe('Integration: Better Auth & /me API', () => {
  const testUserEmail = `auth.test.${Date.now()}@unida.gontor.ac.id`;
  const testPassword = 'password123';
  let activeToken = '';
  let registeredUserId = '';

  it('POST /api/v1/auth/sign-up/email menolak email format tidak valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Tester Invalid',
          email: 'bukan-email',
          password: testPassword,
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it('POST /api/v1/auth/sign-up/email menolak password terlalu pendek', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Tester Pendek',
          email: `short.${Date.now()}@unida.gontor.ac.id`,
          password: '123',
        }),
      })
    );
    expect(res.status).toBe(400);
  });

  it('POST /api/v1/auth/sign-up/email berhasil mendaftarkan user dan membuat Profile otomatis', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Mahasiswa Penguji',
          email: testUserEmail,
          password: testPassword,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as AuthSessionJson;
    const token = res.headers.get('set-auth-token') ?? json.token ?? '';

    expect(token.length).toBeGreaterThan(10);
    expect(json.user?.email).toBe(testUserEmail);
    expect(json.user?.name).toBe('Mahasiswa Penguji');

    activeToken = token;
    registeredUserId = json.user?.id ?? '';

    const profile = await prisma.profile.findUnique({ where: { userId: registeredUserId } });
    expect(profile?.fullName).toBe('Mahasiswa Penguji');
  });

  it('POST /api/v1/auth/sign-up/email menolak pendaftaran email duplikat', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Duplikat',
          email: testUserEmail,
          password: testPassword,
        }),
      })
    );
    expect(res.status).toBe(422);
    const json = (await res.json()) as AuthApiErrorJson;
    expect(json.code).toBe('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL');
  });

  it('POST /api/v1/auth/sign-in/email menolak kata sandi salah dengan 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: 'wrongpassword',
        }),
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/auth/sign-in/email berhasil masuk dan mengeluarkan Bearer token', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: testPassword,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as AuthSessionJson;
    const token = res.headers.get('set-auth-token') ?? json.token ?? '';

    expect(token.length).toBeGreaterThan(10);
    expect(json.user?.email).toBe(testUserEmail);
    activeToken = token;
  });

  it('GET /api/v1/me mengembalikan 401 tanpa token dan 200 dengan Bearer token valid', async () => {
    const unauthRes = await app.handle(new Request('http://localhost/api/v1/me'));
    expect(unauthRes.status).toBe(401);

    const authRes = await app.handle(
      new Request('http://localhost/api/v1/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
      })
    );
    expect(authRes.status).toBe(200);
    const json = (await authRes.json()) as ApiEnvelope<MePayload>;
    expect(json.success).toBe(true);
    expect(json.data.email).toBe(testUserEmail);
    expect(json.data.profile.full_name).toBe('Mahasiswa Penguji');
    expect(json.data.has_store).toBe(false);
    expect(json.data.roles).toEqual([]);
  });

  it('PATCH /api/v1/me memperbarui profil dan mengembalikan data terbaru', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          full_name: 'Mahasiswa Penguji Updated',
          phone: '081234567890',
          default_location: 'Gedung Terpadu UNIDA',
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as ApiEnvelope<UpdatedProfilePayload>;
    expect(json.success).toBe(true);
    expect(json.data.full_name).toBe('Mahasiswa Penguji Updated');
    expect(json.data.phone).toBe('081234567890');
    expect(json.data.default_location).toBe('Gedung Terpadu UNIDA');
  });

  it('Pengguna nonaktif ditolak pada GET /api/v1/me (401) dan sign-in/email (403)', async () => {
    await prisma.user.update({
      where: { id: registeredUserId },
      data: { isActive: false },
    });

    try {
      const meRes = await app.handle(
        new Request('http://localhost/api/v1/me', {
          headers: { Authorization: `Bearer ${activeToken}` },
        })
      );
      expect(meRes.status).toBe(401);

      const loginRes = await app.handle(
        new Request('http://localhost/api/v1/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: testUserEmail,
            password: testPassword,
          }),
        })
      );
      expect(loginRes.status).toBe(403);
    } finally {
      await prisma.user.update({
        where: { id: registeredUserId },
        data: { isActive: true },
      });
    }
  });

  it('POST /api/v1/auth/request-password-reset & reset-password memulihkan kata sandi sekali pakai', async () => {
    // 1. Request reset untuk email terdaftar
    const forgotRes = await app.handle(
      new Request('http://localhost/api/v1/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          redirectTo: 'http://localhost:5173/reset-password',
        }),
      })
    );
    expect(forgotRes.status).toBe(200);

    const resetToken = consumeTestResetToken(testUserEmail);
    expect(resetToken).toBeDefined();
    if (!resetToken) {
      throw new Error('Reset token tidak terekam di lingkungan test');
    }

    // 2. Request untuk email tidak terdaftar tetap return 200 (anti user enumeration)
    const forgotAnonRes = await app.handle(
      new Request('http://localhost/api/v1/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nonexistent@unida.gontor.ac.id',
          redirectTo: 'http://localhost:5173/reset-password',
        }),
      })
    );
    expect(forgotAnonRes.status).toBe(200);

    // 3. Token tidak valid -> 400
    const failResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'invalid-token-12345',
          newPassword: 'newpassword123',
        }),
      })
    );
    expect(failResetRes.status).toBe(400);

    // 4. Token valid berhasil reset
    const successResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          newPassword: 'newpassword123',
        }),
      })
    );
    expect(successResetRes.status).toBe(200);

    // 5. Login dengan password baru berhasil
    const newLoginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: 'newpassword123',
        }),
      })
    );
    expect(newLoginRes.status).toBe(200);
    const newLoginJson = (await newLoginRes.json()) as AuthSessionJson;
    activeToken = newLoginRes.headers.get('set-auth-token') ?? newLoginJson.token ?? '';

    // 6. Token reset sekali pakai tidak bisa digunakan ulang
    const reuseResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          newPassword: 'anotherpassword123',
        }),
      })
    );
    expect(reuseResetRes.status).toBe(400);
  });

  it('POST /api/v1/auth/change-password mengganti kata sandi saat sesi aktif', async () => {
    const changeRes = await app.handle(
      new Request('http://localhost/api/v1/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          currentPassword: 'newpassword123',
          newPassword: 'changedpassword123',
          revokeOtherSessions: false,
        }),
      })
    );
    expect(changeRes.status).toBe(200);

    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: 'changedpassword123',
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginJson = (await loginRes.json()) as AuthSessionJson;
    activeToken = loginRes.headers.get('set-auth-token') ?? loginJson.token ?? '';
  });

  it('POST /api/v1/auth/sign-out mencabut sesi aktif sehingga Bearer token ditolak', async () => {
    const logoutRes = await app.handle(
      new Request('http://localhost/api/v1/auth/sign-out', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({}),
      })
    );
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await app.handle(
      new Request('http://localhost/api/v1/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
      })
    );
    expect(afterLogoutRes.status).toBe(401);
  });
});
