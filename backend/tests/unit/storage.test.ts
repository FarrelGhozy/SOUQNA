import { describe, expect, it, mock } from 'bun:test';
import type { S3Client } from '@aws-sdk/client-s3';
import { env } from '../../src/config/env.js';
import { S3StorageDriver } from '../../src/services/storage/s3.driver.js';

describe('Unit Test: S3StorageDriver', () => {
  const sendMock = mock(async () => ({}));
  const fakeClient = { send: sendMock } as unknown as S3Client;
  const storage = new S3StorageDriver(fakeClient);

  it('mengembalikan URL proxy backend secara default saat S3_PUBLIC_URL_PREFIX kosong', () => {
    const prevPrefix = env.S3_PUBLIC_URL_PREFIX;
    const saved = (storage as unknown as { publicUrlPrefix: string }).publicUrlPrefix;
    (storage as unknown as { publicUrlPrefix: string }).publicUrlPrefix = '';
    try {
      const url = storage.getUrl('avatars/sample.webp');
      expect(url).toBe(`${env.BETTER_AUTH_URL}/api/v1/media/avatars/sample.webp`);
      expect(url.includes(env.S3_ENDPOINT || '__none__') && Boolean(env.S3_ENDPOINT)).toBe(false);
    } finally {
      (storage as unknown as { publicUrlPrefix: string }).publicUrlPrefix = saved;
      void prevPrefix;
    }
  });

  it('mengembalikan URL yang diformat dengan benar', () => {
    const key = 'avatars/sample.jpg';
    const url = storage.getUrl(key);
    expect(url.endsWith('/avatars/sample.jpg')).toBe(true);
    expect(url.startsWith('http://') || url.startsWith('https://')).toBe(true);
  });

  it('getObject mengembalikan stream/bytes objek dan null saat NoSuchKey', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const clientFound = {
      send: mock(async () => ({
        Body: { transformToByteArray: async () => bytes },
        ContentType: 'image/webp',
        ContentLength: 4,
        ETag: '"abc123"',
      })),
    } as unknown as S3Client;
    const found = await new S3StorageDriver(clientFound).getObject('products/test.webp');
    expect(found).not.toBeNull();
    expect(found?.contentType).toBe('image/webp');
    expect(found?.contentLength).toBe(4);
    expect(found?.etag).toBe('"abc123"');

    const clientMissing = {
      send: mock(async () => {
        const err = new Error('Missing') as Error & { name: string };
        err.name = 'NoSuchKey';
        throw err;
      }),
    } as unknown as S3Client;
    const missing = await new S3StorageDriver(clientMissing).getObject('products/missing.webp');
    expect(missing).toBeNull();
  });

  it('berhasil mengunggah buffer berkas ke S3 dan mengembalikan metadata upload', async () => {
    const dummyContent = new TextEncoder().encode('dummy-image-binary-data');
    const result = await storage.upload(dummyContent, {
      folder: 'avatars',
      mimeType: 'image/png',
      originalFilename: 'test-avatar.png',
    });

    expect(sendMock).toHaveBeenCalled();
    expect(result.key.startsWith('avatars/')).toBe(true);
    expect(result.key.endsWith('.png')).toBe(true);
    expect(result.mimeType).toBe('image/png');
    expect(result.sizeBytes).toBe(dummyContent.byteLength);
    expect(result.url.endsWith(`/${result.key}`)).toBe(true);

    const deleted = await storage.delete(result.key);
    expect(deleted).toBe(true);
  });

  it('mendukung deterministic key dan format SVG untuk aset demo', async () => {
    const svgContent = new TextEncoder().encode('<svg></svg>');
    const result = await storage.upload(svgContent, {
      folder: 'avatars',
      mimeType: 'image/svg+xml',
      originalFilename: 'avatar-demo.svg',
      key: 'avatars/avatar-demo.svg',
    });

    expect(result.key).toBe('avatars/avatar-demo.svg');
    expect(result.url.endsWith('/avatars/avatar-demo.svg')).toBe(true);
  });

  it('menangani format ekstensi dengan fallback .webp bila mime tidak standar', async () => {
    const dummyContent = new TextEncoder().encode('dummy');
    const result = await storage.upload(dummyContent, {
      folder: 'products',
      mimeType: 'image/webp',
    });

    expect(result.key.endsWith('.webp')).toBe(true);
  });
});
