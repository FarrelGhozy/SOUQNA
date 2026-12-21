import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { buildStructuredObjectKey, isValidWebpBytes } from '../../src/modules/upload/upload.service.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

// Header RIFF....WEBP valid (16 bytes minimal)
const MINIMAL_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x08, 0x00, 0x00, 0x00, // chunk size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20, // VP8
]);

describe('Unit & Integration Test: Media Upload API (WebP Only)', () => {
  let userToken = '';
  let userId = '';

  beforeAll(async () => {
    const userAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    userToken = userAuth.token;
    userId = userAuth.user.id;
  });

  it('helper validasi magic bytes WebP dan struktur folder S3 bekerja akurat', () => {
    expect(isValidWebpBytes(MINIMAL_WEBP_BYTES)).toBe(true);
    expect(isValidWebpBytes(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(false);

    const avatarKey = buildStructuredObjectKey('avatars', 'user-1');
    expect(avatarKey).toMatch(/^avatars\/user-1\/[0-9a-f-]+\.webp$/);

    const pendingStoreKey = buildStructuredObjectKey('stores', 'user-1');
    expect(pendingStoreKey).toMatch(/^stores\/pending-user-1\/logo-[0-9a-f-]+\.webp$/);

    const storeKey = buildStructuredObjectKey('stores', 'user-1', 'store-01');
    expect(storeKey).toMatch(/^stores\/store-01\/logo-[0-9a-f-]+\.webp$/);

    const productKey = buildStructuredObjectKey(
      'products',
      'user-1',
      'store-01',
      new Date('2026-12-21T00:00:00Z')
    );
    expect(productKey).toMatch(/^products\/store-01\/2026\/12\/[0-9a-f-]+\.webp$/);
  });

  it('POST /api/v1/uploads menolak akses jika tidak menyertakan Authorization Bearer', async () => {
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob([MINIMAL_WEBP_BYTES], { type: 'image/webp' }), 'avatar.webp');

    const res = await app.handle(
      new Request('http://localhost/api/v1/uploads', {
        method: 'POST',
        body: formData,
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/uploads menolak tipe berkas non-WebP (PNG/JS)', async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob([pngBytes], { type: 'image/png' }), 'test-profile.png');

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
    expect(json.message).toContain('WebP');
  });

  it('POST /api/v1/uploads menolak spoofing MIME image/webp dengan isi non-WebP', async () => {
    const fakeBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob([fakeBytes], { type: 'image/webp' }), 'fake.webp');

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
    expect(json.message).toContain('bukan gambar WebP');
  });

  it('POST /api/v1/uploads berhasil mengunggah berkas WebP valid ke folder terstruktur', async () => {
    const formData = new FormData();
    formData.append('folder', 'avatars');
    formData.append('file', new Blob([MINIMAL_WEBP_BYTES], { type: 'image/webp' }), 'test-profile.webp');

    const res = await app.handle(
      new Request('http://localhost/api/v1/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
        body: formData,
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<
      ApiEnvelope<{ url: string; key: string; size: number; mime_type: string }>
    >(res);
    expect(json.success).toBe(true);
    expect(json.data.key.startsWith(`avatars/${userId}/`)).toBe(true);
    expect(json.data.key.endsWith('.webp')).toBe(true);
    expect(json.data.url).toContain(json.data.key);
    expect(json.data.size).toBe(MINIMAL_WEBP_BYTES.byteLength);
    expect(json.data.mime_type).toBe('image/webp');
    expect('sizeBytes' in json.data).toBe(false);
    expect('mimeType' in json.data).toBe(false);
  });
});
