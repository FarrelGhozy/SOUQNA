import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

interface CatalogCategoryDto {
  id: string;
  slug: string;
}

interface CatalogStoreDto {
  id: string;
  slug: string;
  name: string;
  pickup_location: string;
}

interface CatalogProductDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  min_price: number;
  max_price: number;
  variants: unknown[];
  store: CatalogStoreDto;
}

describe('Integration Test: Catalog, Categories & Stores API', () => {
  let sampleProductSlug = '';
  let sampleStoreSlug = '';

  it('GET /api/v1/categories mengembalikan daftar kategori barang aktif civitas', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/categories'));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogCategoryDto[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(5);

    const slugs = json.data.map((c) => c.slug);
    expect(slugs).toContain('makanan-minuman');
    expect(slugs).toContain('buku-akademik');
  });

  it('GET /api/v1/stores mengembalikan daftar gerai toko aktif', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/stores'));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogStoreDto[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(3);

    sampleStoreSlug = json.data[0]!.slug;
    expect(sampleStoreSlug).toBeDefined();
  });

  it('GET /api/v1/stores/:id membaca profil gerai toko berdasarkan slug/id', async () => {
    const res = await app.handle(new Request(`http://localhost/api/v1/stores/${sampleStoreSlug}`));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogStoreDto>>(res);
    expect(json.success).toBe(true);
    expect(json.data.slug).toBe(sampleStoreSlug);
    expect(json.data.name).toBeDefined();
    expect(json.data.pickup_location).toBeDefined();
  });

  it('GET /api/v1/products mendukung pagination limit & page', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?limit=5&page=1'));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogProductDto[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeLessThanOrEqual(5);
    expect(json.meta?.page).toBe(1);
    expect(json.meta?.limit).toBe(5);
    expect(json.meta?.total_items).toBeGreaterThanOrEqual(1);

    sampleProductSlug = json.data[0]!.slug;
  });

  it('GET /api/v1/products mendukung pencarian teks keyword (q)', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?q=kopi'));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogProductDto[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    for (const item of json.data) {
      const match =
        item.name.toLowerCase().includes('kopi') ||
        (item.description && item.description.toLowerCase().includes('kopi'));
      expect(Boolean(match)).toBe(true);
    }
  });

  it('GET /api/v1/products mendukung filter rentang harga min & max', async () => {
    const min = 10000;
    const max = 30000;
    const res = await app.handle(
      new Request(`http://localhost/api/v1/products?min_price=${min}&max_price=${max}`)
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogProductDto[]>>(res);
    expect(json.success).toBe(true);
    for (const item of json.data) {
      expect(item.min_price).toBeLessThanOrEqual(max);
      expect(item.max_price).toBeGreaterThanOrEqual(min);
    }
  });

  it('GET /api/v1/products mendukung pengurutan harga termurah (sort=price_asc)', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&limit=10'));
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<CatalogProductDto[]>>(res);
    expect(json.success).toBe(true);
    const items = json.data;
    if (items.length > 1) {
      for (let i = 0; i < items.length - 1; i++) {
        expect(items[i]!.min_price).toBeLessThanOrEqual(items[i + 1]!.min_price);
      }
    }
  });

  it('GET /api/v1/products sortir harga termurah konsisten secara global antar-halaman', async () => {
    const resP1 = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&page=1&limit=3'));
    const resP2 = await app.handle(new Request('http://localhost/api/v1/products?sort=price_asc&page=2&limit=3'));
    expect(resP1.status).toBe(200);
    expect(resP2.status).toBe(200);
    const j1 = await readJson<ApiEnvelope<CatalogProductDto[]>>(resP1);
    const j2 = await readJson<ApiEnvelope<CatalogProductDto[]>>(resP2);
    if (j1.data.length > 0 && j2.data.length > 0) {
      const maxP1 = Math.max(...j1.data.map((x) => x.min_price));
      const minP2 = Math.min(...j2.data.map((x) => x.min_price));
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
    const json = await readJson<ApiEnvelope<CatalogProductDto>>(res);
    expect(json.success).toBe(true);
    expect(json.data.slug).toBe(sampleProductSlug);
    expect(Array.isArray(json.data.variants)).toBe(true);
    expect(json.data.variants.length).toBeGreaterThanOrEqual(1);
    expect(json.data.store).toBeDefined();
  });

  it('GET /api/v1/stores/:id/products menyaring produk dari gerai toko nonaktif', async () => {
    // Cari toko non-aktif (INACTIVE / SUSPENDED)
    let inactiveStore = await prisma.store.findFirst({
      where: { status: { in: ['INACTIVE', 'SUSPENDED'] } },
    });
    if (!inactiveStore) {
      // Jika tidak ada di seed, buat gerai non-aktif dengan produk dummy
      const owner = await prisma.user.findFirst();
      if (owner) {
        inactiveStore = await prisma.store.create({
          data: {
            ownerId: owner.id,
            name: 'Toko Nonaktif Test',
            slug: `store-inactive-${Date.now()}`,
            description: 'Toko nonaktif untuk pengujian',
            pickupLocation: 'Kampus',
            status: 'INACTIVE',
          },
        });
      }
    }
    if (inactiveStore) {
      const res = await app.handle(new Request(`http://localhost/api/v1/stores/${inactiveStore.id}/products`));
      expect(res.status).toBe(200);
      const json = await readJson<ApiEnvelope<CatalogProductDto[]>>(res);
      expect(json.data).toEqual([]);
    }
  });

  it('POST /api/v1/wishlist/:id menolak produk dari toko nonaktif (404)', async () => {
    // Login Budi
    const { token } = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');

    // Cari produk dengan toko INACTIVE atau buat satu
    let prodInactiveStore = await prisma.product.findFirst({
      where: { store: { status: { in: ['INACTIVE', 'SUSPENDED'] } } },
    });
    if (!prodInactiveStore) {
      const cat = await prisma.category.findFirst();
      const owner = await prisma.user.findFirst();
      if (cat && owner) {
        const inStore = await prisma.store.create({
          data: {
            ownerId: owner.id,
            name: 'Toko Tutup Wishlist',
            slug: `store-tutup-${Date.now()}`,
            description: 'Toko tutup untuk pengujian wishlist',
            pickupLocation: 'UNIDA',
            status: 'INACTIVE',
          },
        });
        prodInactiveStore = await prisma.product.create({
          data: {
            storeId: inStore.id,
            categoryId: cat.id,
            name: 'Produk Toko Tutup',
            slug: `prod-tutup-${Date.now()}`,
            description: 'Desc',
            status: 'PUBLISHED',
          },
        });
      }
    }

    if (prodInactiveStore) {
      const res = await app.handle(
        new Request(`http://localhost/api/v1/wishlist/${prodInactiveStore.id}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        })
      );
      expect(res.status).toBe(404);
    }
  });

  it('GET /api/v1/products/:id dan GET /api/v1/wishlist mengembalikan created_at, variants, rating, dan store snake_case (BUG-1 & BUG-3)', async () => {
    const prodRes = await app.handle(new Request('http://localhost/api/v1/products/prod-08'));
    expect(prodRes.status).toBe(200);
    const prodJson = await readJson<ApiEnvelope<Record<string, unknown>>>(prodRes);
    expect(typeof prodJson.data.created_at).toBe('string');
    expect(Number.isNaN(Date.parse(String(prodJson.data.created_at)))).toBe(false);

    const { token } = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    const wlRes = await app.handle(
      new Request('http://localhost/api/v1/wishlist', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(wlRes.status).toBe(200);
    const wlJson = await readJson<
      ApiEnvelope<
        Array<{
          product: {
            id: string;
            created_at: string;
            total_stock: number;
            rating: number;
            review_count: number;
            variants: Array<{ price: number; stock_quantity: number; is_active: boolean }>;
            store: Record<string, unknown>;
          };
        }>
      >
    >(wlRes);
    expect(wlJson.data.length).toBeGreaterThanOrEqual(1);
    const p = wlJson.data[0]!.product;
    expect(Array.isArray(p.variants)).toBe(true);
    expect(p.variants.length).toBeGreaterThanOrEqual(1);
    expect(typeof p.total_stock).toBe('number');
    expect(typeof p.rating).toBe('number');
    expect(typeof p.review_count).toBe('number');
    expect(typeof p.created_at).toBe('string');
    expect(typeof p.store.pickup_location).toBe('string');
    expect('pickupLocation' in p.store).toBe(false);
  });
});
