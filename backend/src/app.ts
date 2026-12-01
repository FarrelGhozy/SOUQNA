import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { staticPlugin } from '@elysiajs/static';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import { AppError, type ApiErrorResponse } from './utils/response.js';

// Pastikan folder uploads lokal tersedia
const uploadDir = path.resolve(process.cwd(), env.STORAGE_LOCAL_DIR);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
for (const sub of ['avatars', 'stores', 'products']) {
  const subDir = path.join(uploadDir, sub);
  if (!fs.existsSync(subDir)) {
    fs.mkdirSync(subDir, { recursive: true });
  }
}

// Route modules
import { authRoutes } from './modules/auth/auth.routes.js';
import { meRoutes } from './modules/auth/me.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { cartCheckoutRoutes } from './modules/order/cart-checkout.routes.js';
import { orderRoutes } from './modules/order/order.routes.js';
import { merchantRoutes } from './modules/merchant/merchant.routes.js';
import { extraRoutes } from './modules/extra/extra.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';

const requestStartTimes = new WeakMap<Request, number>();

export const app = new Elysia()
  .onRequest(({ request }) => {
    requestStartTimes.set(request, performance.now());
  })
  .onAfterResponse(({ request, set, response }) => {
    const start = requestStartTimes.get(request);
    const durationMs = start !== undefined ? Math.round(performance.now() - start) : 0;
    const url = new URL(request.url);
    const status =
      response instanceof Response
        ? response.status
        : typeof set.status === 'number'
          ? set.status
          : 200;
    const time = new Date().toTimeString().slice(0, 8);
    console.log(`[${time}] ${request.method} ${url.pathname}${url.search} ${status} (${durationMs}ms)`);
  })
  // Global Plugins
  .use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  )
  .use(
    swagger({
      path: '/swagger',
      documentation: {
        info: {
          title: 'SOUQNA REST API',
          version: '1.0.0',
          description:
            'RESTful API Backend Pasar Civitas Kampus UNIDA Gontor berbasis Bun, Elysia.js, Prisma ORM, dan MySQL 8.0.',
        },
        tags: [
          { name: 'Authentication', description: 'Registrasi, Login, dan Rotasi Token Sesi' },
          { name: 'User & Profile', description: 'Pengelolaan data profil civitas kampus' },
          { name: 'Uploads & Media', description: 'Penyimpanan berkas media lokal & S3' },
          { name: 'Catalog & Products', description: 'Katalog publik, varian, dan pencarian produk' },
          { name: 'Stores & Merchants', description: 'Profil toko dan gerai merchant civitas' },
          { name: 'Cart & Checkout', description: 'Keranjang belanja dan checkout atomik COD multi-toko' },
          { name: 'Orders & COD', description: 'Alur pesanan 4-tahap tunai di lokasi kampus' },
          { name: 'Merchant Operations', description: 'Manajemen gerai toko, produk, dan pesanan masuk' },
          { name: 'Wishlist, Reviews & Chat', description: 'Wishlist, ulasan verified, dan pesan obrolan kampus' },
          { name: 'Admin Panel', description: 'Dashboard, moderasi, audit log, dan kupon voucher' },
        ],
      },
    })
  )
  .use(
    staticPlugin({
      assets: path.resolve(process.cwd(), env.STORAGE_LOCAL_DIR),
      prefix: '/uploads',
    })
  )

  // Standard Error Handler
  .onError(({ code, error, request, set }): ApiErrorResponse => {
    const time = new Date().toTimeString().slice(0, 8);
    const url = new URL(request.url);
    const routeLabel = `${request.method} ${url.pathname}${url.search}`;

    if (error instanceof AppError) {
      set.status = error.statusCode;
      console.warn(`[${time}] WARN ${routeLabel} ${error.statusCode} ${error.code}: ${error.message}`);
      return {
        success: false,
        message: error.message,
        code: error.code,
        errors: error.errors,
      };
    }

    if (code === 'VALIDATION') {
      set.status = 400;
      const fields = (error as any).all?.map((e: any) => ({
        field: String(e.path || ''),
        message: e.message || 'Nilai tidak valid',
      }));
      const summary = fields?.map((f: { field: string; message: string }) => `${f.field || 'body'}: ${f.message}`).join('; ') || 'Validasi gagal';
      console.warn(`[${time}] WARN ${routeLabel} 400 VALIDATION_ERROR: ${summary}`);
      return {
        success: false,
        message: 'Validasi data masukan tidak sesuai spesifikasi.',
        code: 'VALIDATION_ERROR',
        errors: fields,
      };
    }

    if (code === 'NOT_FOUND') {
      set.status = 404;
      console.warn(`[${time}] WARN ${routeLabel} 404 NOT_FOUND: Rute endpoint tidak ditemukan.`);
      return {
        success: false,
        message: 'Rute endpoint tidak ditemukan.',
        code: 'NOT_FOUND',
      };
    }

    console.error(`[${time}] ERROR ${routeLabel} 500 INTERNAL_ERROR:`, error);
    set.status = 500;
    return {
      success: false,
      message: 'Terjadi kesalahan internal pada server.',
      code: 'INTERNAL_ERROR',
    };
  })

  // Health check
  .get('/health', () => ({
    status: 'ok',
    app: 'SOUQNA Backend',
    runtime: 'Bun',
    framework: 'Elysia.js',
    timestamp: new Date().toISOString(),
  }))

  // Mount API v1
  .group('/api/v1', (v1) =>
    v1
      .use(authRoutes)
      .use(meRoutes)
      .use(uploadRoutes)
      .use(catalogRoutes)
      .use(cartCheckoutRoutes)
      .use(orderRoutes)
      .use(merchantRoutes)
      .use(extraRoutes)
      .use(adminRoutes)
  );
