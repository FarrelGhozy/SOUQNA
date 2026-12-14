import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import {
  checkoutExecuteSchema,
  checkoutIdParamSchema,
  checkoutPreviewSchema,
} from './checkout.schema.js';
import { checkoutService } from './checkout.service.js';

export const checkoutRoutes = new Elysia()
  .use(authContext)
  .post(
    '/checkout/preview',
    async ({ user, body }) => {
      const authed = requireAuth(user);
      const data = await checkoutService.previewCheckout({
        userId: authed.id,
        items: body.items,
        fulfillmentOptions: body.fulfillment_options,
        voucherCode: body.voucher_code,
      });
      return ok(data, 'Simulasi checkout berhasil dihitung.');
    },
    {
      ...checkoutPreviewSchema,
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
      const data = await checkoutService.executeCheckout({
        userId: authed.id,
        items: body.items,
        fulfillmentOptions: body.fulfillment_options,
        handoverLocation: body.handover_location,
        handoverLocations: body.handover_locations,
        buyerNote: body.buyer_note,
        voucherCode: body.voucher_code,
      });
      return ok(data, 'Pesanan checkout multi-toko COD berhasil dibuat.');
    },
    {
      ...checkoutExecuteSchema,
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
      const data = await checkoutService.getCheckoutDetail(params.id, authed.id, isAdmin);
      return ok(data, 'Detail checkout berhasil dimuat.');
    },
    {
      ...checkoutIdParamSchema,
      detail: {
        tags: ['Cart & Checkout'],
        summary: 'Mengambil riwayat transaksi checkout induk beserta pesanan tokonya',
      },
    }
  );
