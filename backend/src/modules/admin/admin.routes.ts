import { Elysia, t } from 'elysia';
import { authContext, requireAdmin } from '../../middlewares/auth.middleware.js';
import { adminService } from './admin.service.js';
import { ok } from '../../utils/response.js';

export const adminRoutes = new Elysia({ prefix: '/admin' })
  .use(authContext)

  // 1. Dashboard
  .get(
    '/dashboard',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminService.getDashboardMetrics();
      return ok(data, 'Metrik dashboard admin berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Statistik ringkas sistem: omset COD, total pesanan, pengguna, dan toko',
      },
    }
  )

  // 2. Users Moderation
  .get(
    '/users',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminService.getUsers();
      return ok(data, 'Daftar pengguna berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Daftar seluruh pengguna civitas kampus',
      },
    }
  )
  .patch(
    '/users/:id/status',
    async ({ user, params, body }) => {
      const authed = requireAdmin(user);
      const result = await adminService.setUserStatus(authed.id, params.id, body.is_active);
      return ok(result, 'Status pengguna berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        is_active: t.Boolean(),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Mengaktifkan atau menonaktifkan akun pengguna',
      },
    }
  )
  .delete(
    '/users/:id',
    async ({ user, params }) => {
      const authed = requireAdmin(user);
      const result = await adminService.deleteUser(authed.id, params.id);
      return ok(result, result.message);
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Menghapus, menonaktifkan dan menganonimisasi akun pengguna civitas',
      },
    }
  )

  // 3. Stores Moderation
  .get(
    '/stores',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminService.getStores(query.status as any);
      return ok(data, 'Daftar toko berhasil dimuat.');
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Daftar seluruh gerai toko civitas dengan filter status',
      },
    }
  )
  .patch(
    '/stores/:id/status',
    async ({ user, params, body }) => {
      const authed = requireAdmin(user);
      const result = await adminService.setStoreStatus(
        authed.id,
        params.id,
        body.status as any,
        body.note
      );
      return ok(result, 'Status gerai toko berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        status: t.Union([t.Literal('ACTIVE'), t.Literal('INACTIVE'), t.Literal('SUSPENDED')]),
        note: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Memoderasi status gerai toko disertai audit log',
      },
    }
  )

  // 4. Products Moderation
  .get(
    '/products',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminService.getProducts(query.status as any, query.q);
      return ok(data, 'Daftar produk berhasil dimuat.');
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
        q: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Daftar seluruh produk dengan filter pencarian dan moderasi',
      },
    }
  )
  .patch(
    '/products/:id/status',
    async ({ user, params, body }) => {
      const authed = requireAdmin(user);
      const result = await adminService.setProductStatus(authed.id, params.id, body.status as any);
      return ok(result, 'Status produk berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        status: t.Union([t.Literal('PUBLISHED'), t.Literal('SUSPENDED'), t.Literal('HIDDEN')]),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Memoderasi status produk pasar kampus',
      },
    }
  )

  // 5. Orders Audit
  .get(
    '/orders',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminService.getOrders(query.status as any);
      return ok(data, 'Daftar transaksi pesanan berhasil dimuat.');
    },
    {
      query: t.Object({
        status: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Audit transaksi COD kampus secara menyeluruh',
      },
    }
  )

  // 6. Vouchers
  .get(
    '/vouchers',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminService.getVouchers();
      return ok(data, 'Daftar voucher berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Daftar kupon voucher promo kampus',
      },
    }
  )
  .post(
    '/vouchers',
    async ({ user, body }) => {
      const authed = requireAdmin(user);
      const result = await adminService.createVoucher(authed.id, {
        code: body.code,
        description: body.description,
        discountType: body.discount_type as any,
        discountValue: body.discount_value,
        minimumSubtotal: body.minimum_subtotal,
        maximumDiscount: body.maximum_discount,
        startsAt: body.starts_at,
        endsAt: body.ends_at,
        usageLimit: body.usage_limit,
      });
      return ok(result, 'Kupon voucher baru berhasil dibuat.');
    },
    {
      body: t.Object({
        code: t.String({ minLength: 3 }),
        description: t.String(),
        discount_type: t.Union([t.Literal('PERCENTAGE'), t.Literal('FIXED_AMOUNT')]),
        discount_value: t.Number({ minimum: 1 }),
        minimum_subtotal: t.Optional(t.Number({ minimum: 0 })),
        maximum_discount: t.Optional(t.Number({ minimum: 0 })),
        starts_at: t.String(),
        ends_at: t.String(),
        usage_limit: t.Optional(t.Number({ minimum: 1 })),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Membuat kupon voucher diskon baru',
      },
    }
  )
  .patch(
    '/vouchers/:id',
    async ({ user, params, body }) => {
      const authed = requireAdmin(user);
      const result = await adminService.updateVoucher(authed.id, params.id, {
        isActive: body.is_active,
        usageLimit: body.usage_limit,
        description: body.description,
      });
      return ok(result, 'Kupon voucher berhasil diperbarui.');
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        is_active: t.Optional(t.Boolean()),
        usage_limit: t.Optional(t.Number({ minimum: 0 })),
        description: t.Optional(t.String()),
      }),
      detail: {
        tags: ['Admin Panel'],
        summary: 'Mengubah status atau kuota pemakaian voucher',
      },
    }
  )

  // 7. Audit Logs
  .get(
    '/audit-logs',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminService.getAuditLogs();
      return ok(data, 'Riwayat audit log berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Melihat riwayat rekaman audit aktivitas admin',
      },
    }
  );
