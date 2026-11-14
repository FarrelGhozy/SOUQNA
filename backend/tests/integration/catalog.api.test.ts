import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';

describe('Integration Test: Catalog, Categories & Stores API', () => {
  let sampleProductSlug = '';
  let sampleStoreSlug = '';

  it('GET /api/v1/categories mengembalikan daftar 6 kategori aktif civitas', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/categories'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(6);

    const slugs = json.data.map((c: any) => c.slug);
    expect(slugs).toContain('makanan-minuman');
    expect(slugs).toContain('atk-buku');
  });

  it('GET /api/v1/stores mengembalikan daftar gerai toko aktif', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/stores'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(3);

    sampleStoreSlug = json.data[0].slug;
    expect(sampleStoreSlug).toBeDefined();
  });

  it('GET /api/v1/stores/:id membaca profil gerai toko berdasarkan slug/id', async () => {
    const res = await app.handle(new Request(`http://localhost/api/v1/stores/${sampleStoreSlug}`));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.slug).toBe(sampleStoreSlug);
    expect(json.data.name).toBeDefined();
    expect(json.data.pickup_location).toBeDefined();
  });

  it('GET /api/v1/products mendukung pagination limit & page', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?limit=5&page=1'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeLessThanOrEqual(5);
    expect(json.meta.page).toBe(1);
    expect(json.meta.limit).toBe(5);
    expect(json.meta.total_items).toBeGreaterThanOrEqual(1);

    sampleProductSlug = json.data[0].slug;
  });

  it('GET /api/v1/products mendukung pencarian teks keyword (q)', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?q=kopi'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    for (const item of json.data) {
      const match =
        item.name.toLowerCase().includes('kopi') ||
        (item.description && item.description.toLowerCase().includes('kopi'));
      expect(match).toBe(true);
    }
  });

  it('GET /api/v1/products mendukung filter rentang harga min & max', async () => {
    const min = 10000;
    const max = 30000;
    const res = await app.handle(
      new Request(`http://localhost/api/v1/products?min_price=${min}&max_price=${max}`)
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    for (const item of json.data) {
      expect(item.min_price).toBeLessThanOrEqual(max);
      expect(item.max_price).toBeGreaterThanOrEqual(min);
    }
  });

  it('GET /api/v1/products mendukung pengurutan harga termurah (sort=price_asc)', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&limit=10'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    const items = json.data;
    if (items.length > 1) {
      for (let i = 0; i < items.length - 1; i++) {
        expect(items[i].min_price).toBeLessThanOrEqual(items[i + 1].min_price);
      }
    }
  });

  it('GET /api/v1/products sortir harga termurah konsisten secara global antar-halaman', async () => {
    const resP1 = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&page=1&limit=3'));
    const resP2 = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&page=2&limit=3'));
    expect(resP1.status).toBe(200);
    expect(resP2.status).toBe(200);
    const j1: any = await resP1.json();
    const j2: any = await resP2.json();
    if (j1.data.length > 0 && j2.data.length > 0) {
      const maxP1 = Math.max(...j1.data.map((x: any) => x.min_price));
      const minP2 = Math.min(...j2.data.map((x: any) => x.min_price));
      expect(maxP1).toBeLessThanOrEqual(minP2);
    }
  });

  it('GET /api/v1/products/:id menolak produk berstatus selain PUBLISHED atau toko nonaktif (404)', async () => {
    const hiddenProd = await prisma.product.findFirst({
      where: { status: { in: ['HIDDEN', 'SUSPENDED'] } },
    });
    if (hiddenProd) {
      const res = await app.handle(new Request(`http://localhost/api/v1/products/${hiddenProd.id}`));
      expect(res.status).toBe(404);
    }
  });

  it('GET /api/v1/products/:id mengembalikan detail produk beserta varian', async () => {
    const res = await app.handle(new Request(`http://localhost/api/v1/products/${sampleProductSlug}`));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.slug).toBe(sampleProductSlug);
    expect(Array.isArray(json.data.variants)).toBe(true);
    expect(json.data.variants.length).toBeGreaterThanOrEqual(1);
    expect(json.data.store).toBeDefined();
  });
});
