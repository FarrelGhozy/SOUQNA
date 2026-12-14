import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { cancelOrderSchema, orderIdParamSchema, orderListQuerySchema } from './order.schema.js';
import { orderService } from './order.service.js';

export const orderRoutes = new Elysia({ prefix: '/orders' })
  .use(authContext)
  .get(
    '/',
    async ({ user, query }) => {
      const authed = requireAuth(user);
      const data = await orderService.getBuyerOrders(authed.id, query.status);
      return ok(data, 'Riwayat pesanan berhasil dimuat.');
    },
    {
      ...orderListQuerySchema,
      detail: {
        tags: ['Orders & COD'],
        summary: 'Mengambil riwayat pesanan milik pembeli yang login',
      },
    }
  )
  .get(
    '/:id',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const isAdmin = authed.roles.includes('ADMIN');
      const data = await orderService.getBuyerOrderDetail(params.id, authed.id, isAdmin);
      return ok(data, 'Detail pesanan berhasil dimuat.');
    },
    {
      ...orderIdParamSchema,
      detail: {
        tags: ['Orders & COD'],
        summary: 'Mengambil detail lengkap pesanan',
      },
    }
  )
  .post(
    '/:id/cancel',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await orderService.cancelOrder(params.id, authed.id, body?.note);
      return ok(result, 'Pesanan berhasil dibatalkan.');
    },
    {
      ...cancelOrderSchema,
      detail: {
        tags: ['Orders & COD'],
        summary: 'Membatalkan pesanan (hanya jika masih pending konfirmasi)',
      },
    }
  )
  .post(
    '/:id/confirm-received',
    async ({ user, params }) => {
      const authed = requireAuth(user);
      const result = await orderService.confirmReceived(params.id, authed.id);
      return ok(result, 'Pesanan telah selesai dan lunas tunai.');
    },
    {
      ...orderIdParamSchema,
      detail: {
        tags: ['Orders & COD'],
        summary: 'Konfirmasi serah terima barang COD dan pelunasan pembayaran tunai',
      },
    }
  );
