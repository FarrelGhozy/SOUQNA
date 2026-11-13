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
});
