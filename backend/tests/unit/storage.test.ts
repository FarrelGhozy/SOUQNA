import { describe, expect, it } from 'bun:test';
import { LocalStorageDriver } from '../../src/services/storage/local.driver.js';

describe('Unit Test: LocalStorageDriver', () => {
  const storage = new LocalStorageDriver();

  it('mengembalikan URL publik yang diformat dengan benar', () => {
    const key = 'avatars/sample.jpg';
    const url = storage.getUrl(key);
    expect(url).toContain('/uploads/avatars/sample.jpg');
    expect(url.startsWith('http://') || url.startsWith('https://')).toBe(true);
  });

  it('berhasil mengunggah buffer berkas dan mengembalikan metadata upload', async () => {
    const dummyContent = new TextEncoder().encode('dummy-image-binary-data');
    const result = await storage.upload(dummyContent, {
      folder: 'avatars',
      mimeType: 'image/png',
      originalFilename: 'test-avatar.png',
    });

    expect(result.key).toContain('avatars/');
    expect(result.key.endsWith('.png')).toBe(true);
    expect(result.mimeType).toBe('image/png');
    expect(result.sizeBytes).toBe(dummyContent.byteLength);
    expect(result.url).toContain('/uploads/avatars/');

    // Hapus kembali berkas uji
    const deleted = await storage.delete(result.key);
    expect(deleted).toBe(true);
  });

  it('mengamankan penghapusan berkas dari upaya path traversal', async () => {
    // Upaya menghapus dengan ../../
    const dangerousKey = '../../../etc/passwd';
    const deleted = await storage.delete(dangerousKey);
    // Harusnya dinormalisasi ke path dalam upload dir dan gagal menghapus file sistem
    expect(deleted).toBe(false);
  });

  it('menangani format ekstensi dengan fallback .webp bila mime tidak standar', async () => {
    const dummyContent = new TextEncoder().encode('dummy');
    const result = await storage.upload(dummyContent, {
      folder: 'products',
      mimeType: 'image/webp',
    });

    expect(result.key.endsWith('.webp')).toBe(true);

    // Clean up
    await storage.delete(result.key);
  });
});
