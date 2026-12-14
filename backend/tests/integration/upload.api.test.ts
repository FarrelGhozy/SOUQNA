import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

describe('Integration Test: Media Upload API', () => {
  let userToken = '';

  beforeAll(async () => {
    const userAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    userToken = userAuth.token;
  });

  it('POST /api/v1/uploads menolak akses jika tidak menyertakan Authorization Bearer', async () => {
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob(['test'], { type: 'image/png' }), 'avatar.png');

    const res = await app.handle(
      new Request('http://localhost/api/v1/uploads', {
        method: 'POST',
        body: formData,
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/uploads menolak tipe berkas selain format gambar (JPEG, PNG, WebP)', async () => {
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob(['console.log("hello")'], { type: 'text/javascript' }), 'script.js');

    const res = await app.handle(
      new Request('http://localhost/api/v1/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      })
    );
    expect(res.status).toBe(400);
    const json = await readJson<ApiEnvelope<null>>(res);
    expect(json.success).toBe(false);
    expect(json.message).toContain('Format berkas tidak didukung');
  });

  it('POST /api/v1/uploads berhasil mengunggah berkas gambar valid', async () => {
    const dummyImageBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]); // PNG magic header
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob([dummyImageBytes], { type: 'image/png' }), 'test-profile.png');

    const res = await app.handle(
      new Request('http://localhost/api/v1/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ url: string; key: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.url).toContain('/avatars/');
    expect(json.data.key.startsWith('avatars/')).toBe(true);
  });
});
