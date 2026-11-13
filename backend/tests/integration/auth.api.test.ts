import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';

describe('Integration Test: Authentication & User Profile API', () => {
  const uniqueSuffix = Date.now().toString(36);
  const testUserEmail = `user_${uniqueSuffix}@unida.gontor.ac.id`;
  const testPassword = 'PasswordUNIDA2026!';
  let accessToken = '';
  let refreshToken = '';

  it('POST /api/v1/auth/register menolak email format tidak valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'bukan-email',
          password: 'password123',
          full_name: 'Budi Test',
        }),
      })
    );
    expect(res.status).toBe(400);
    const json: any = await res.json();
    expect(json.success).toBe(false);
  });

  it('POST /api/v1/auth/register menolak password terlalu pendek (<6 karakter)', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `valid_${uniqueSuffix}@kampus.id`,
          password: '123',
          full_name: 'Budi Test',
        }),
      })
    );
    expect(res.status).toBe(400);
    const json: any = await res.json();
    expect(json.success).toBe(false);
  });

  it('POST /api/v1/auth/register berhasil mendaftarkan pengguna baru', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: testPassword,
          full_name: 'Ahmad Mahasiswa Baru',
          phone: '081234567890',
          default_location: 'Gedung Rabithah Lt. 2',
        }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.user.email).toBe(testUserEmail);
    expect(json.data.profile.full_name).toBe('Ahmad Mahasiswa Baru');
    expect(json.data.access_token).toBeDefined();
    expect(json.data.refresh_token).toBeDefined();

    accessToken = json.data.access_token;
    refreshToken = json.data.refresh_token;
  });

  it('POST /api/v1/auth/register menolak pendaftaran email duplikat dengan 409 CONFLICT', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: testPassword,
          full_name: 'Ahmad Duplikat',
        }),
      })
    );
    expect(res.status).toBe(409);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('CONFLICT');
  });

  it('POST /api/v1/auth/login menolak kata sandi salah dengan 401', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: 'PasswordSalahTotal!',
        }),
      })
    );
    expect(res.status).toBe(401);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/v1/auth/login berhasil masuk dengan kredensial yang valid', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: testPassword,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.access_token).toBeDefined();
    expect(json.data.refresh_token).toBeDefined();

    accessToken = json.data.access_token;
    refreshToken = json.data.refresh_token;
  });

  it('GET /api/v1/me berhasil membaca profil pengguna yang login', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.email).toBe(testUserEmail);
    expect(json.data.profile.full_name).toBe('Ahmad Mahasiswa Baru');
  });

  it('PATCH /api/v1/me berhasil memperbarui data profil pengguna', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/me', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: 'Ahmad Al-Gontori',
          default_location: 'Asrama Syanggit Kamar 105',
        }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.full_name).toBe('Ahmad Al-Gontori');
    expect(json.data.default_location).toBe('Asrama Syanggit Kamar 105');
  });

  it('POST /api/v1/auth/refresh melakukan rotasi refresh token', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.access_token).toBeDefined();
    expect(json.data.refresh_token).toBeDefined();
    expect(json.data.refresh_token).not.toBe(refreshToken);

    refreshToken = json.data.refresh_token;
  });

  it('POST /api/v1/auth/logout mencabut refresh token aktif', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      })
    );
    expect(res.status).toBe(200);

    // Refresh token yang sudah dicabut tidak bisa digunakan lagi
    const reusedRes = await app.handle(
      new Request('http://localhost/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refresh_token: refreshToken,
        }),
      })
    );
    expect(reusedRes.status).toBe(401);
  });

  it('POST /api/v1/auth/google berhasil masuk atau mendaftarkan akun baru via Google ID Token', async () => {
    // Simulasi valid Google ID Token JWT (sub & email terencode)
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: 'google-sub-unida-9988',
        email: 'civitas.google@kampus.ac.id',
        name: 'Mahasiswa Google UNIDA',
        picture: '/images/avatars/avatar-student-m2.svg',
        email_verified: true,
      })
    ).toString('base64url');
    const mockIdToken = `${header}.${payload}.mock-signature`;

    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: mockIdToken }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.user.email).toBe('civitas.google@kampus.ac.id');
    expect(json.data.profile.full_name).toBe('Mahasiswa Google UNIDA');
    expect(json.data.access_token).toBeDefined();

    // Login ulang dengan token yang sama menautkan akun tanpa duplikasi
    const res2 = await app.handle(
      new Request('http://localhost/api/v1/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: mockIdToken }),
      })
    );
    expect(res2.status).toBe(200);
    const json2: any = await res2.json();
    expect(json2.data.user.id).toBe(json.data.user.id);
  });

  it('POST /api/v1/auth/forgot-password & reset-password alur pemulihan kata sandi', async () => {
    // 1. Request forgot password dengan email yang ada
    const forgotRes = await app.handle(
      new Request('http://localhost/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testUserEmail }),
      })
    );
    expect(forgotRes.status).toBe(200);
    const forgotJson: any = await forgotRes.json();
    expect(forgotJson.success).toBe(true);
    const resetToken = forgotJson.data.debug_token;
    expect(resetToken).toBeDefined();

    // 2. Request forgot password dengan email sembarang tetap return 200 (anti user enumeration)
    const forgotAnonRes = await app.handle(
      new Request('http://localhost/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nonexistent@kampus.ac.id' }),
      })
    );
    expect(forgotAnonRes.status).toBe(200);

    // 3. Reset password dengan token yang salah / kedaluwarsa -> 400
    const failResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'invalid-token-12345',
          new_password: 'newpassword123',
        }),
      })
    );
    expect(failResetRes.status).toBe(400);

    // 4. Reset password dengan token valid
    const successResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          new_password: 'newpassword123',
        }),
      })
    );
    expect(successResetRes.status).toBe(200);

    // 5. Login menggunakan kata sandi baru
    const newLoginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testUserEmail,
          password: 'newpassword123',
        }),
      })
    );
    expect(newLoginRes.status).toBe(200);

    // 6. Token reset sekali pakai (tidak bisa dipakai ulang)
    const reuseResetRes = await app.handle(
      new Request('http://localhost/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          new_password: 'anotherpassword123',
        }),
      })
    );
    expect(reuseResetRes.status).toBe(400);
  });
});
