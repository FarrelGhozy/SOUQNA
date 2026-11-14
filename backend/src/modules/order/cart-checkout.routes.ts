import { Elysia, t } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { cartCheckoutService } from './cart-checkout.service.js';
import { ok } from '../../utils/response.js';

export const cartCheckoutRoutes = new Elysia()
  .use(authContext)

  // 1. Cart
  .get(
    '/cart',
    async ({ user }) => {
      const authed = requireAuth(user);
      const data = await cartCheckoutService.getCart(authed.id);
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
    '/cart/items',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const item = await cartCheckoutService.addItem(
        authed.id,
        body.product_variant_id,
        body.quantity
      );
      return ok(item, 'Item berhasil ditambahkan ke keranjang.');
    },
    {
      body: t.Object({
        product_variant_id: t.String(),
        quantity: t.Number({ minimum: 1 }),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Menambahkan varian produk ke keranjang belanja',
      },
    }
  )
  .patch(
    '/cart/items/:id',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await cartCheckoutService.updateItemQuantity(
        authed.id,
        params.id,
        body.quantity
      );
      return ok(result, 'Kuantitas item keranjang berhasil diubah.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        quantity: t.Number({ minimum: 0 }),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengubah kuantitas item keranjang belanja (0 = hapus)',
      },
    }
  )
  .delete(
    '/cart/items/:id',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await cartCheckoutService.removeItem(authed.id, params.id);
      return ok(result, 'Item berhasil dihapus dari keranjang.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Menghapus item dari keranjang',
      },
    }
  )

  // 2. Checkout
  .post(
    '/checkout/preview',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await cartCheckoutService.previewCheckout({
        userId: authed.id,
        items: body.items,
        fulfillmentOptions: body.fulfillment_options as any,
        voucherCode: body.voucher_code,
      });
      return ok(data, 'Simulasi checkout berhasil dihitung.');
    },
    {
      body: t.Object({
        items: t.Optional(
          t.Array(
            t.Object({
              product_variant_id: t.String(),
              quantity: t.Number({ minimum: 1 }),
            })
          )
        ),
        fulfillment_options: t.Record(t.String(), t.Union([t.Literal('PICKUP'), t.Literal('MERCHANT_DELIVERY')])),
        voucher_code: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Simulasi perhitungan checkout dan diskon voucher COD',
      },
    }
  )
  .post(
    '/checkout',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await cartCheckoutService.executeCheckout({
        userId: authed.id,
        items: body.items,
        fulfillmentOptions: body.fulfillment_options as any,
        handoverLocation: body.handover_location,
        handoverLocations: body.handover_locations,
        buyerNote: body.buyer_note,
        voucherCode: body.voucher_code,
      });
      return ok(data, 'Pesanan checkout multi-toko COD berhasil dibuat.');
    },
    {
      body: t.Object({
        items: t.Optional(
          t.Array(
            t.Object({
              product_variant_id: t.String(),
              quantity: t.Number({ minimum: 1 }),
            })
          )
        ),
        fulfillment_options: t.Record(t.String(), t.Union([t.Literal('PICKUP'), t.Literal('MERCHANT_DELIVERY')])),
        handover_location: t.String({ minLength: 1 }),
        handover_locations: t.Optional(t.Record(t.String(), t.String())),
        buyer_note: t.Optional(t.String()),
        voucher_code: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengeksekusi checkout atomik multi-toko COD',
      },
    }
  )
  .get(
    '/checkouts/:id',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const isAdmin = authed.roles.includes('ADMIN');
      const data = await cartCheckoutService.getCheckoutDetail(params.id, authed.id, isAdmin);
      return ok(data, 'Detail checkout berhasil dimuat.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengambil riwayat transaksi checkout induk beserta pesanan tokonya',
      },
    }
  );
