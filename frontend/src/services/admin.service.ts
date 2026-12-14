import type {
  AdminAuditLog,
  AdminStats,
  AdminStoreItem,
  Category,
  MockUser,
  Order,
  Product,
  Voucher,
} from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { AppApiError } from './http/api-error.js';
import { mapUserFromBackend } from './mappers/auth.mapper.js';
import {
  mapCategoryFromBackend,
  mapProductFromBackend,
  mapStoreFromBackend,
} from './mappers/catalog.mapper.js';
import { mapOrderFromBackend } from './mappers/order.mapper.js';
import {
  mapAdminStoreFromBackend,
  mapAuditLogFromBackend,
  mapVoucherFromBackend,
} from './mappers/admin.mapper.js';
import { adminMock } from '../mocks/adapter/admin.adapter.js';

type RawRec = Record<string, unknown>;
const asRec = (val: unknown): RawRec => (val && typeof val === 'object' ? (val as RawRec) : {});

export const adminService = {
  async getVouchers(): Promise<Voucher[]> {
    if (isMockActive()) return adminMock.getVouchers();
    try {
      const { data } = await http.get('/admin/vouchers');
      const rows = Array.isArray(data.data) ? data.data : [];
      return rows.map(mapVoucherFromBackend);
    } catch {
      return adminMock.getVouchers();
    }
  },

  async validateVoucher(code: string, subtotal: number) {
    return adminMock.validateVoucher(code, subtotal);
  },

  async getUsers(): Promise<MockUser[]> {
    if (isMockActive()) return adminMock.getUsers();
    const { data } = await http.get('/admin/users');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map((u: unknown) => mapUserFromBackend(u));
  },

  async getAdminStats(): Promise<AdminStats> {
    if (isMockActive()) return adminMock.getAdminStats();
    const { data } = await http.get('/admin/dashboard');
    const d = asRec(data.data);
    const ordersRes = await http.get('/admin/orders').catch(() => ({ data: { data: [] } }));
    const ordersList = Array.isArray(ordersRes.data?.data) ? ordersRes.data.data : [];
    const byStatus: Record<string, number> = {};
    for (const rawO of ordersList) {
      const o = asRec(rawO);
      const st = String(o.status ?? '').toLowerCase();
      if (st) byStatus[st] = (byStatus[st] ?? 0) + 1;
    }

    return {
      users: Number(d.active_users ?? 0),
      stores: Number(d.active_stores ?? 0),
      activeStores: Number(d.active_stores ?? 0),
      products: Number(d.total_products ?? 0),
      publishedProducts: Number(d.total_products ?? 0),
      orders: Number(d.total_orders ?? ordersList.length),
      ordersByStatus: byStatus,
      revenue: Number(d.total_revenue_cod ?? 0),
      activeVouchers: Number(d.active_vouchers ?? 0),
      reviews: Number(d.total_reviews ?? 0),
      conversations: Number(d.total_conversations ?? 0),
    };
  },

  async getAdminUsers(): Promise<MockUser[]> {
    if (isMockActive()) return adminMock.getAdminUsers();
    const { data } = await http.get('/admin/users');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map((u: unknown) => mapUserFromBackend(u));
  },

  async setUserStatus(userId: string, isActive: boolean): Promise<{ id: string; is_active: boolean }> {
    if (isMockActive()) {
      return { id: userId, is_active: isActive };
    }
    const { data } = await http.patch(`/admin/users/${userId}/status`, { is_active: isActive });
    return data.data as { id: string; is_active: boolean };
  },

  async sendPasswordRecovery(userId: string): Promise<{ ok: true; message: string }> {
    return adminMock.sendPasswordRecovery(userId);
  },

  async deleteAdminUser(userId: string): Promise<{ ok: true; message: string }> {
    if (isMockActive()) return adminMock.deleteAdminUser(userId);
    const { data } = await http.delete(`/admin/users/${userId}`);
    return { ok: true, message: String(data.message ?? 'Pengguna berhasil dihapus.') };
  },

  async getAdminStores(q?: string): Promise<AdminStoreItem[]> {
    if (isMockActive()) return adminMock.getAdminStores(q);
    const { data } = await http.get('/admin/stores');
    const rows = Array.isArray(data.data) ? data.data : [];
    const mapped = rows.map(mapAdminStoreFromBackend);
    const query = (q ?? '').toLowerCase().trim();
    if (!query) return mapped;
    return mapped.filter((s: AdminStoreItem) =>
      `${s.name} ${s.slug} ${s.pickup_location} ${s.owner_name} ${s.owner_email}`
        .toLowerCase()
        .includes(query)
    );
  },

  async setStoreStatusAdmin(
    storeId: string,
    status: 'active' | 'inactive' | 'suspended'
  ) {
    if (isMockActive()) return adminMock.setStoreStatusAdmin(storeId, status);
    const statusMap: Record<string, string> = {
      active: 'ACTIVE',
      inactive: 'INACTIVE',
      suspended: 'SUSPENDED',
    };
    const { data } = await http.patch(`/admin/stores/${storeId}/status`, {
      status: statusMap[status] || 'ACTIVE',
    });
    return mapStoreFromBackend(data.data);
  },

  async getAdminCategories(): Promise<Category[]> {
    if (isMockActive()) return adminMock.getAdminCategories();
    try {
      const { data } = await http.get('/categories');
      const rows = Array.isArray(data.data) ? data.data : [];
      return rows.map(mapCategoryFromBackend);
    } catch {
      return [];
    }
  },

  async createCategory(input: { name: string; description?: string }): Promise<Category> {
    if (isMockActive()) return adminMock.createCategory(input);
    try {
      const { data } = await http.post('/admin/categories', input);
      return mapCategoryFromBackend(data.data);
    } catch (err) {
      if (err instanceof AppApiError && err.status === 404) {
        throw new Error('Endpoint manajemen kategori admin belum tersedia di backend aktif.', {
          cause: err,
        });
      }
      throw err;
    }
  },

  async updateCategory(
    id: string,
    patch: { name?: string; description?: string; is_active?: boolean }
  ): Promise<Category> {
    if (isMockActive()) return adminMock.updateCategory(id, patch);
    try {
      const { data } = await http.patch(`/admin/categories/${id}`, patch);
      return mapCategoryFromBackend(data.data);
    } catch (err) {
      if (err instanceof AppApiError && err.status === 404) {
        throw new Error('Endpoint manajemen kategori admin belum tersedia di backend aktif.', {
          cause: err,
        });
      }
      throw err;
    }
  },

  async deleteCategory(id: string): Promise<void> {
    if (isMockActive()) return adminMock.deleteCategory(id);
    try {
      await http.delete(`/admin/categories/${id}`);
    } catch (err) {
      if (err instanceof AppApiError && err.status === 404) {
        throw new Error('Endpoint manajemen kategori admin belum tersedia di backend aktif.', {
          cause: err,
        });
      }
      throw err;
    }
  },

  async getAdminProducts(q?: string): Promise<Product[]> {
    if (isMockActive()) return adminMock.getAdminProducts(q);
    const { data } = await http.get('/admin/products', { params: q ? { q } : undefined });
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapProductFromBackend);
  },

  async setProductStatusAdmin(
    productId: string,
    status: 'published' | 'hidden' | 'suspended'
  ): Promise<Product> {
    if (isMockActive()) return adminMock.setProductStatusAdmin(productId, status);
    const statusMap: Record<string, string> = {
      published: 'PUBLISHED',
      hidden: 'HIDDEN',
      suspended: 'SUSPENDED',
    };
    const { data } = await http.patch(`/admin/products/${productId}/status`, {
      status: statusMap[status] || 'PUBLISHED',
    });
    return mapProductFromBackend(data.data);
  },

  async getAdminOrders(): Promise<Order[]> {
    if (isMockActive()) return adminMock.getAdminOrders();
    const { data } = await http.get('/admin/orders');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapOrderFromBackend);
  },

  async getAdminVouchers(): Promise<Voucher[]> {
    if (isMockActive()) return adminMock.getAdminVouchers();
    const { data } = await http.get('/admin/vouchers');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapVoucherFromBackend);
  },

  async createVoucher(input: {
    code: string;
    description?: string;
    discount_type: 'percentage' | 'fixed_amount';
    discount_value: number;
    minimum_subtotal: number;
    maximum_discount?: number;
    starts_at: string;
    ends_at: string;
    is_active?: boolean;
  }): Promise<Voucher> {
    if (isMockActive()) return adminMock.createVoucher(input);
    const { data } = await http.post('/admin/vouchers', {
      code: input.code,
      description: input.description ?? input.code,
      discount_type: input.discount_type === 'percentage' ? 'PERCENTAGE' : 'FIXED_AMOUNT',
      discount_value: input.discount_value,
      minimum_subtotal: input.minimum_subtotal,
      maximum_discount: input.maximum_discount,
      starts_at: input.starts_at,
      ends_at: input.ends_at,
    });
    return mapVoucherFromBackend(data.data);
  },

  async updateVoucher(
    id: string,
    patch: {
      description?: string;
      discount_value?: number;
      minimum_subtotal?: number;
      maximum_discount?: number;
      starts_at?: string;
      ends_at?: string;
      is_active?: boolean;
    }
  ): Promise<Voucher> {
    if (isMockActive()) return adminMock.updateVoucher(id, patch);
    const { data } = await http.patch(`/admin/vouchers/${id}`, patch);
    return mapVoucherFromBackend(data.data);
  },

  async getAuditLogs(): Promise<AdminAuditLog[]> {
    if (isMockActive()) return adminMock.getAuditLogs();
    const { data } = await http.get('/admin/audit-logs');
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map(mapAuditLogFromBackend);
  },
};
