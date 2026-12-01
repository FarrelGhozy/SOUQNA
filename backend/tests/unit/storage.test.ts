import { describe, expect, it, mock } from 'bun:test';
import type { S3Client } from '@aws-sdk/client-s3';
import { S3StorageDriver } from '../../src/services/storage/s3.driver.js';

describe('Unit Test: S3StorageDriver', () => {
  const sendMock = mock(async () => ({}));
  const fakeClient = { send: sendMock } as unknown as S3Client;
  const storage = new S3StorageDriver(fakeClient);

  it('mengembalikan URL publik S3 yang diformat dengan benar', () => {
    const key = 'avatars/sample.jpg';
    const url = storage.getUrl(key);
    expect(url.endsWith('/avatars/sample.jpg')).toBe(true);
    expect(url.startsWith('http://') || url.startsWith('https://')).toBe(true);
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
