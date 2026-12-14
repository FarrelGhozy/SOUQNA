import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { addCartItemSchema, removeCartItemSchema, updateCartItemSchema } from './cart.schema.js';
import { cartService } from './cart.service.js';

export const cartRoutes = new Elysia({ prefix: '/cart' })
  .use(authContext)
  .get(
    '/',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await cartService.getCart(authed.id);
      return ok(data, 'Keranjang belanja berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengambil keranjang pengguna terkelompok per toko',
      },
    }
  )
  .post(
    '/items',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const item = await cartService.addItem(authed.id, body.product_variant_id, body.quantity);
      return ok(item, 'Item berhasil ditambahkan ke keranjang.');
    },
    {
      ...addCartItemSchema,
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Menambahkan varian produk ke keranjang belanja',
      },
    }
  )
  .patch(
    '/items/:id',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await cartService.updateItemQuantity(authed.id, params.id, body.quantity);
      return ok(result, 'Kuantitas item keranjang berhasil diubah.');
    },
    {
      ...updateCartItemSchema,
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengubah kuantitas item keranjang belanja (0 = hapus)',
      },
    }
  )
  .delete(
    '/items/:id',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await cartService.removeItem(authed.id, params.id);
      return ok(result, 'Item berhasil dihapus dari keranjang.');
    },
    {
      ...removeCartItemSchema,
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Menghapus item dari keranjang',
      },
    }
  );
