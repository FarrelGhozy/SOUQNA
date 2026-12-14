import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { wishlistProductParamSchema } from './wishlist.schema.js';
import { wishlistService } from './wishlist.service.js';

export const wishlistRoutes = new Elysia({ prefix: '/wishlist' })
  .use(authContext)
  .get(
    '/',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await wishlistService.getWishlist(authed.id);
      return ok(data, 'Daftar wishlist berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Mengambil daftar produk wishlist pengguna',
      },
    }
  )
  .post(
    '/:productId',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await wishlistService.addToWishlist(authed.id, params.productId);
      return ok(result, 'Produk berhasil ditambahkan ke wishlist.');
    },
    {
      ...wishlistProductParamSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menambahkan produk ke wishlist',
      },
    }
  )
  .delete(
    '/:productId',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await wishlistService.removeFromWishlist(authed.id, params.productId);
      return ok(result, 'Produk berhasil dihapus dari wishlist.');
    },
    {
      ...wishlistProductParamSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Menghapus produk dari wishlist',
      },
    }
  );
