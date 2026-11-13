import { Elysia, t } from 'elysia';
import { catalogService } from './catalog.service.js';
import { ok, okPage } from '../../utils/response.js';

export const catalogRoutes = new Elysia()
  // 1. Categories
  .get(
    '/categories',
    async () => {
      const data = await catalogService.getCategories();
      return ok(data, 'Daftar kategori berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Catalog & Products'],
        summary: 'Daftar seluruh kategori aktif civitas',
      },
    }
  )

  // 2. Products
  .get(
    '/products',
    async ({ query }) => {
      const result = await catalogService.getProducts({
        q: query.q,
        categoryId: query.category_id,
        storeId: query.store_id,
        minPrice: query.min_price ? Number(query.min_price) : undefined,
        maxPrice: query.max_price ? Number(query.max_price) : undefined,
        sort: query.sort as any,
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 12,
      });
      return okPage(result.items, result.meta, 'Daftar produk berhasil dimuat.');
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        category_id: t.Optional(t.String()),
        store_id: t.Optional(t.String()),
        min_price: t.Optional(t.String()),
        max_price: t.Optional(t.String()),
        sort: t.Optional(t.String()),
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Catalog & Products'],
        summary: 'Mencari & memfilter produk publik',
      },
    }
  )
  .get(
    '/products/:id',
    async ({ params }) => {
      const data = await catalogService.getProductById(params.id);
      return ok(data, 'Detail produk berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Catalog & Products'],
        summary: 'Detail lengkap produk berdasarkan ID atau slug',
      },
    }
  )
  .get(
    '/products/:id/reviews',
    async ({ params }) => {
      const data = await catalogService.getProductReviews(params.id);
      return ok(data, 'Ulasan produk berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Catalog & Products'],
        summary: 'Daftar ulasan terverifikasi suatu produk',
      },
    }
  )

  // 3. Stores
  .get(
    '/stores',
    async () => {
      const data = await catalogService.getStores();
      return ok(data, 'Daftar gerai toko berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Stores & Merchants'],
        summary: 'Daftar seluruh gerai toko aktif di kampus',
      },
    }
  )
  .get(
    '/stores/:id',
    async ({ params }) => {
      const data = await catalogService.getStoreById(params.id);
      return ok(data, 'Profil gerai toko berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Stores & Merchants'],
        summary: 'Detail profil gerai toko',
      },
    }
  )
  .get(
    '/stores/:id/products',
    async ({ params, query }) => {
      const result = await catalogService.getProducts({
        storeId: params.id,
        q: query.q,
        categoryId: query.category_id,
        minPrice: query.min_price ? Number(query.min_price) : undefined,
        maxPrice: query.max_price ? Number(query.max_price) : undefined,
        sort: query.sort as any,
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 12,
      });
      return okPage(result.items, result.meta, 'Produk toko berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      query: t.Object({
        q: t.Optional(t.String()),
        category_id: t.Optional(t.String()),
        min_price: t.Optional(t.String()),
        max_price: t.Optional(t.String()),
        sort: t.Optional(t.String()),
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Stores & Merchants'],
        summary: 'Daftar produk yang dijual oleh toko tertentu',
      },
    }
  );
