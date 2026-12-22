import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import { normalizeMediaKey } from '../../src/modules/upload/media.routes.js';
import { storageService } from '../../src/services/storage/index.js';

const MINIMAL_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46,
  0x08, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50,
  0x56, 0x50, 0x38, 0x20,
]);

describe('Integration Test: Backend S3 Media Proxy (GET /api/v1/media/*)', () => {
  it('normalizeMediaKey hanya mengizinkan avatars/, stores/, products/ tanpa traversal', () => {
    expect(normalizeMediaKey('products/store-01/2026/12/a.webp')).toBe(
      'products/store-01/2026/12/a.webp'
    );
    expect(normalizeMediaKey('avatars/u1/a.webp')).toBe('avatars/u1/a.webp');
    expect(normalizeMediaKey('stores/s1/logo.webp')).toBe('stores/s1/logo.webp');
    expect(normalizeMediaKey('other-app/secret.png')).toBeNull();
    expect(normalizeMediaKey('../products/a.webp')).toBeNull();
    expect(normalizeMediaKey('products/%2e%2e/secret.webp')).toBeNull();
    expect(normalizeMediaKey('products//a.webp')).toBeNull();
    expect(normalizeMediaKey('products\\a.webp')).toBeNull();
  });

  it('menolak prefix di luar allowlist dan path traversal dengan 400', async () => {
    const resOther = await app.handle(
      new Request('http://localhost/api/v1/media/other-app/secret.png')
    );
    expect(resOther.status).toBe(400);

    const resTraversal = await app.handle(
      new Request('http://localhost/api/v1/media/products/%2e%2e/secret.webp')
    );
    expect(resTraversal.status).toBe(400);
  });

  it('mengembalikan 404 saat berkas media tidak ada di S3', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/media/products/tidak-ada-sama-sekali-e2e.webp')
    );
    expect(res.status).toBe(404);
  });

  it('melayani stream WebP privat dari S3 beserta cache immutable, CORP, dan 304 ETag', async () => {
    const testKey = `products/proxy-test-${crypto.randomUUID()}.webp`;
    await storageService.upload(MINIMAL_WEBP_BYTES, {
      folder: 'products',
      mimeType: 'image/webp',
      key: testKey,
    });

    try {
      const res = await app.handle(new Request(`http://localhost/api/v1/media/${testKey}`));
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/webp');
      expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('cross-origin-resource-policy')).toBe('cross-origin');

      const etag = res.headers.get('etag');
      const bodyBytes = new Uint8Array(await res.arrayBuffer());
      expect(bodyBytes.byteLength).toBe(MINIMAL_WEBP_BYTES.byteLength);

      if (etag) {
        const res304 = await app.handle(
          new Request(`http://localhost/api/v1/media/${testKey}`, {
            headers: { 'If-None-Match': etag },
          })
        );
        expect(res304.status).toBe(304);
      }
    } finally {
      await storageService.delete(testKey);
    }
  });
});
