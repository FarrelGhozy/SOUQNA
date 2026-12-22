import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { env } from './config/env.js';
import { auth } from './lib/auth.js';
import { logger } from './lib/logger.js';
import { errorMiddleware } from './middlewares/error.middleware.js';

import { meRoutes } from './modules/users/me.routes.js';
import { mediaRoutes } from './modules/upload/media.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { checkoutRoutes } from './modules/checkout/checkout.routes.js';
import { orderRoutes } from './modules/orders/order.routes.js';
import { merchantRoutes } from './modules/merchant/merchant.routes.js';
import { wishlistRoutes } from './modules/wishlist/wishlist.routes.js';
import { reviewsRoutes } from './modules/reviews/reviews.routes.js';
import { chatRoutes } from './modules/chat/chat.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { mobileOauthRoutes } from './modules/mobile/mobile-oauth.routes.js';
import { seoRoutes } from './modules/seo/seo.routes.js';

interface OpenApiOperation {
  tags?: string[];
  [key: string]: unknown;
}

async function loadBetterAuthSwaggerFragment() {
  try {
    const schema = await auth.api.generateOpenAPISchema();
    const prefixedPaths: Record<string, Record<string, OpenApiOperation>> = {};

    for (const [rawPath, methods] of Object.entries(schema.paths || {})) {
      const fullPath = rawPath.startsWith('/api/v1/auth') ? rawPath : `/api/v1/auth${rawPath}`;
      const mappedMethods: Record<string, OpenApiOperation> = {};

      for (const [method, operation] of Object.entries(
        (methods || {}) as Record<string, OpenApiOperation>
      )) {
        mappedMethods[method] = {
          ...operation,
          tags: ['Authentication'],
        };
      }
      prefixedPaths[fullPath] = mappedMethods;
    }

    return {
      paths: prefixedPaths,
      schemas: schema.components?.schemas ?? {},
    };
  } catch (err) {
    logger.warn(`Gagal memuat OpenAPI schema Better Auth untuk Swagger: ${String(err)}`);
    return { paths: {}, schemas: {} };
  }
}

const betterAuthSwagger = await loadBetterAuthSwaggerFragment();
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
    logger.httpRequest(request.method, `${url.pathname}${url.search}`, status, durationMs);
  })
  .use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposeHeaders: ['set-auth-token'],
    })
  )
  .use(errorMiddleware)
  .use(
    swagger({
      path: '/swagger',
      documentation: {
        info: {
          title: 'SOUQNA REST API',
          version: '1.0.0',
          description:
            'RESTful API Backend Pasar Civitas Kampus UNIDA Gontor berbasis Bun, Elysia.js, Better Auth, Prisma ORM, dan MySQL 8.0.',
        },
        paths: betterAuthSwagger.paths as Record<string, never>,
        components: {
          schemas: betterAuthSwagger.schemas as Record<string, never>,
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
          },
        },
        tags: [
          { name: 'Authentication', description: 'Better Auth (Email/Password, Google OAuth, Session & Bearer)' },
          { name: 'User & Profile', description: 'Pengelolaan data profil civitas kampus' },
          { name: 'Uploads & Media', description: 'Penyimpanan berkas media S3-compatible' },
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

  // Health check
  .get('/health', () => ({
    status: 'ok',
    app: 'SOUQNA Backend',
    runtime: 'Bun',
    framework: 'Elysia.js',
    timestamp: new Date().toISOString(),
  }))

  // Prerender HTML meta & sitemap.xml untuk crawler SEO / WhatsApp
  .use(seoRoutes)

  // Better Auth handler (/api/v1/auth/*)
  .all('/api/v1/auth/*', ({ request }) => auth.handler(request))

  // Mount API v1 business modules
  .group('/api/v1', (v1) =>
    v1
      .use(meRoutes)
      .use(uploadRoutes)
      .use(mediaRoutes)
      .use(catalogRoutes)
      .use(cartRoutes)
      .use(checkoutRoutes)
      .use(orderRoutes)
      .use(merchantRoutes)
      .use(wishlistRoutes)
      .use(reviewsRoutes)
      .use(chatRoutes)
      .use(adminRoutes)
      .use(mobileOauthRoutes)
  );
