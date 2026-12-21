import { Elysia } from 'elysia';
import { authContext, requireAdmin } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { adminCategoryService } from './admin-category.service.js';
import { adminDashboardService } from './admin-dashboard.service.js';
import {
  adminModerationService,
  parseOrderStatusFilter,
  parseProductStatusFilter,
  parseStoreStatusFilter,
} from './admin-moderation.service.js';
import { adminVoucherService } from './admin-voucher.service.js';
import {
  adminCategoryIdParamSchema,
  adminCreateCategorySchema,
  adminCreateVoucherSchema,
  adminOrderListSchema,
  adminProductListSchema,
  adminSetProductStatusSchema,
  adminSetStoreStatusSchema,
  adminSetUserStatusSchema,
  adminStoreListSchema,
  adminUpdateCategorySchema,
  adminUpdateVoucherSchema,
  adminUserIdParamSchema,
} from './admin.schema.js';

export const adminRoutes = new Elysia({ prefix: '/admin' })
  .use(authContext)
  .get(
    '/dashboard',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminDashboardService.getDashboardMetrics();
      return ok(data, 'Metrik dashboard admin berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Statistik ringkas sistem: omset COD, total pesanan, pengguna, dan toko',
      },
    }
  )
  .get(
    '/users',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminModerationService.getUsers();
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
      const result = await adminModerationService.setUserStatus(
        authed.id,
        params.id,
        body.is_active
      );
      return ok(result, 'Status pengguna berhasil diperbarui.');
    },
    {
      ...adminSetUserStatusSchema,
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
      const result = await adminModerationService.deleteUser(authed.id, params.id);
      return ok(result, result.message);
    },
    {
      ...adminUserIdParamSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Menghapus, menonaktifkan dan menganonimisasi akun pengguna civitas',
      },
    }
  )
  .get(
    '/stores',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminModerationService.getStores(parseStoreStatusFilter(query.status));
      return ok(data, 'Daftar toko berhasil dimuat.');
    },
    {
      ...adminStoreListSchema,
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
      const result = await adminModerationService.setStoreStatus(
        authed.id,
        params.id,
        body.status,
        body.note
      );
      return ok(result, 'Status gerai toko berhasil diperbarui.');
    },
    {
      ...adminSetStoreStatusSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Memoderasi status gerai toko disertai audit log',
      },
    }
  )
  .get(
    '/products',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminModerationService.getProducts(
        parseProductStatusFilter(query.status),
        query.q
      );
      return ok(data, 'Daftar produk berhasil dimuat.');
    },
    {
      ...adminProductListSchema,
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
      const result = await adminModerationService.setProductStatus(
        authed.id,
        params.id,
        body.status
      );
      return ok(result, 'Status produk berhasil diperbarui.');
    },
    {
      ...adminSetProductStatusSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Memoderasi status produk pasar kampus',
      },
    }
  )
  .get(
    '/orders',
    async ({ user, query }) => {
      requireAdmin(user);
      const data = await adminModerationService.getOrders(parseOrderStatusFilter(query.status));
      return ok(data, 'Daftar transaksi pesanan berhasil dimuat.');
    },
    {
      ...adminOrderListSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Audit transaksi COD kampus secara menyeluruh',
      },
    }
  )
  .get(
    '/vouchers',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminVoucherService.getVouchers();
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
      const result = await adminVoucherService.createVoucher(authed.id, {
        code: body.code,
        description: body.description,
        discountType: body.discount_type,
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
      ...adminCreateVoucherSchema,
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
      const result = await adminVoucherService.updateVoucher(authed.id, params.id, {
        isActive: body.is_active,
        usageLimit: body.usage_limit,
        description: body.description,
      });
      return ok(result, 'Kupon voucher berhasil diperbarui.');
    },
    {
      ...adminUpdateVoucherSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Mengubah status atau kuota pemakaian voucher',
      },
    }
  )
  .get(
    '/categories',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminCategoryService.getCategories();
      return ok(data, 'Daftar kategori berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Daftar seluruh kategori produk (termasuk nonaktif)',
      },
    }
  )
  .post(
    '/categories',
    async ({ user, body }) => {
      const authed = requireAdmin(user);
      const result = await adminCategoryService.createCategory(authed.id, {
        name: body.name,
        description: body.description,
      });
      return ok(result, 'Kategori baru berhasil ditambahkan.');
    },
    {
      ...adminCreateCategorySchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Menambah kategori produk baru',
      },
    }
  )
  .patch(
    '/categories/:id',
    async ({ user, params, body }) => {
      const authed = requireAdmin(user);
      const result = await adminCategoryService.updateCategory(authed.id, params.id, {
        name: body.name,
        description: body.description,
        isActive: body.is_active,
      });
      return ok(result, 'Kategori berhasil diperbarui.');
    },
    {
      ...adminUpdateCategorySchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Memperbarui nama, deskripsi, atau status aktif kategori',
      },
    }
  )
  .delete(
    '/categories/:id',
    async ({ user, params }) => {
      const authed = requireAdmin(user);
      const result = await adminCategoryService.deleteCategory(authed.id, params.id);
      return ok(result, 'Kategori berhasil dinonaktifkan.');
    },
    {
      ...adminCategoryIdParamSchema,
      detail: {
        tags: ['Admin Panel'],
        summary: 'Menonaktifkan kategori produk (soft delete)',
      },
    }
  )
  .get(
    '/audit-logs',
    async ({ user }) => {
      requireAdmin(user);
      const data = await adminDashboardService.getAuditLogs();
      return ok(data, 'Riwayat audit log berhasil dimuat.');
    },
    {
      detail: {
        tags: ['Admin Panel'],
        summary: 'Melihat riwayat rekaman audit aktivitas admin',
      },
    }
  );
