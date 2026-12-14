import type {
  AdminAuditLog,
  AdminStats,
  AdminStoreItem,
  Category,
  MockUser,
  Order,
  Product,
  Voucher,
} from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { readJSON, safeStorage, writeJSON } from '../../utils/storage.js';
import { currentSession } from './mock-auth.js';
import { voucherAmount } from './cart-checkout.adapter.js';
import {
  allCategories,
  allConversations,
  allOrders,
  allProducts,
  allReviews,
  allStores,
  allUsers,
  allVouchers,
  extraAuditLogs,
  extraCategories,
  extraVouchers,
  KEYS,
  logAdmin,
  persistCategory,
  persistProduct,
  persistStore,
  persistVoucher,
  requireAdminMock,
  saveCategories,
  saveVouchers,
  slugify,
} from './mock-db.js';

export const adminMock = {
  async getVouchers(): Promise<Voucher[]> {
    await delay();
    return allVouchers();
  },

  async validateVoucher(
    code: string,
    subtotal: number
  ): Promise<{ ok: true; amount: number } | { ok: false; reason: string }> {
    await delay(40);
    return voucherAmount(code, subtotal);
  },

  async getUsers(): Promise<MockUser[]> {
    await delay();
    return allUsers();
  },

  async getAdminStats(): Promise<AdminStats> {
    requireAdminMock();
    await delay(40);
    const orders = allOrders();
    const byStatus: Record<string, number> = {};
    for (const o of orders) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    const prods = allProducts();
    return {
      users: allUsers().length,
      stores: allStores().length,
      activeStores: allStores().filter((s) => s.status === 'active').length,
      products: prods.length,
      publishedProducts: prods.filter((p) => p.status === 'published').length,
      orders: orders.length,
      ordersByStatus: byStatus,
      revenue: orders
        .filter((o) => o.status === 'completed' && o.payment_status === 'paid')
        .reduce((s, o) => s + o.grand_total, 0),
      activeVouchers: allVouchers().filter((v) => v.is_active).length,
      reviews: allReviews().length,
      conversations: allConversations().length,
    };
  },

  async getAdminUsers(): Promise<MockUser[]> {
    requireAdminMock();
    await delay(30);
    return allUsers();
  },

  async sendPasswordRecovery(userId: string): Promise<{ ok: true; message: string }> {
    requireAdminMock();
    await delay(50);
    const u = allUsers().find((x) => x.id === userId);
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    logAdmin('send_password_recovery', 'user', userId, { email: u.email });
    return { ok: true, message: `Tautan pemulihan berhasil dikirimkan ke ${u.email}.` };
  },

  async deleteAdminUser(userId: string): Promise<{ ok: true; message: string }> {
    requireAdminMock();
    await delay(60);
    const u = allUsers().find((x) => x.id === userId);
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    if (u.role === 'admin') throw new Error('Akun admin tidak dapat dihapus.');

    const activeOrders = allOrders().filter(
      (o) =>
        (o.buyer_id === userId || (u.store_id && o.store_id === u.store_id)) &&
        !['completed', 'cancelled', 'rejected'].includes(o.status)
    );
    if (activeOrders.length > 0) {
      throw new Error(
        `Gagal: Pengguna memiliki ${activeOrders.length} pesanan COD aktif yang belum selesai.`
      );
    }

    const ov = readJSON<Record<string, Partial<MockUser>>>(KEYS.PROFILE_OV, {});
    ov[userId] = {
      ...ov[userId],
      full_name: 'Pengguna Dinonaktifkan (Anonim)',
      email: `anonymized-${userId}@souqna.id`,
      phone: undefined,
      default_location: undefined,
    };
    writeJSON(KEYS.PROFILE_OV, ov);

    if (u.store_id) {
      const st = allStores().find((s) => s.id === u.store_id);
      if (st) st.status = 'suspended';
    }
    safeStorage.removeItem(`souqna:cart:${userId}`);
    if (currentSession()?.id === userId) {
      safeStorage.removeItem('souqna:session');
    }

    logAdmin('delete_user', 'user', userId, { anonymized: true, previous_email: u.email });
    return {
      ok: true,
      message: `Akun ${u.email} berhasil dinonaktifkan dan dianonimisasi.`,
    };
  },

  async getAdminStores(q?: string): Promise<AdminStoreItem[]> {
    requireAdminMock();
    await delay(30);
    const users = allUsers();
    const prods = allProducts();
    const ords = allOrders();
    const query = (q ?? '').toLowerCase().trim();

    const userMap = new Map(users.map((u) => [u.id, u]));
    const prodCountMap = new Map<string, number>();
    for (const p of prods) {
      prodCountMap.set(p.store_id, (prodCountMap.get(p.store_id) ?? 0) + 1);
    }
    const orderCountMap = new Map<string, number>();
    for (const o of ords) {
      orderCountMap.set(o.store_id, (orderCountMap.get(o.store_id) ?? 0) + 1);
    }

    return allStores()
      .map((s) => {
        const owner = userMap.get(s.owner_id);
        return {
          ...s,
          owner_name: owner?.full_name ?? 'Civitas UNIDA',
          owner_email: owner?.email ?? '-',
          products_count: prodCountMap.get(s.id) ?? 0,
          orders_count: orderCountMap.get(s.id) ?? 0,
        };
      })
      .filter(
        (s) =>
          !query ||
          `${s.name} ${s.slug} ${s.pickup_location} ${s.owner_name} ${s.owner_email}`
            .toLowerCase()
            .includes(query)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async setStoreStatusAdmin(
    storeId: string,
    status: 'active' | 'inactive' | 'suspended'
  ) {
    requireAdminMock();
    await delay(50);
    const s = allStores().find((x) => x.id === storeId);
    if (!s) throw new Error('Toko tidak ditemukan.');
    s.status = status;
    persistStore(s);
    logAdmin('moderate_store', 'store', storeId, { status, store_name: s.name });
    return { ...s };
  },

  async getAdminCategories(): Promise<Category[]> {
    requireAdminMock();
    await delay(30);
    return allCategories();
  },

  async createCategory(input: { name: string; description?: string }): Promise<Category> {
    requireAdminMock();
    await delay(50);
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama kategori minimal 3 karakter.');
    const slugBase = slugify(name);
    const taken = new Set(allCategories().map((c) => c.slug));
    let slug = slugBase;
    let i = 2;
    while (taken.has(slug)) slug = `${slugBase}-${i++}`;
    const c: Category = {
      id: `cat-${Date.now()}`,
      name,
      slug,
      description: input.description?.trim(),
      is_active: true,
    };
    extraCategories().push(c);
    saveCategories();
    logAdmin('create_category', 'category', c.id, { name });
    return c;
  },

  async updateCategory(
    id: string,
    patch: { name?: string; description?: string; is_active?: boolean }
  ): Promise<Category> {
    requireAdminMock();
    await delay(50);
    const c = allCategories().find((x) => x.id === id);
    if (!c) throw new Error('Kategori tidak ditemukan.');
    if (patch.name !== undefined) {
      if (patch.name.trim().length < 3) throw new Error('Nama kategori minimal 3 karakter.');
      c.name = patch.name.trim();
    }
    if (patch.description !== undefined) c.description = patch.description.trim();
    if (patch.is_active !== undefined) c.is_active = patch.is_active;
    persistCategory(c);
    logAdmin('update_category', 'category', id, { ...patch });
    return { ...c };
  },

  async deleteCategory(id: string): Promise<void> {
    requireAdminMock();
    await delay(50);
    const c = allCategories().find((x) => x.id === id);
    if (!c) throw new Error('Kategori tidak ditemukan.');
    c.is_active = false;
    persistCategory(c);
    logAdmin('delete_category', 'category', id, { name: c.name });
  },

  async getAdminProducts(q?: string): Promise<Product[]> {
    requireAdminMock();
    await delay(40);
    const query = (q ?? '').toLowerCase();
    return allProducts()
      .filter((p) => !query || `${p.name} ${p.slug}`.toLowerCase().includes(query))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async setProductStatusAdmin(
    productId: string,
    status: 'published' | 'hidden' | 'suspended'
  ): Promise<Product> {
    requireAdminMock();
    await delay(50);
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    p.status = status;
    persistProduct(p);
    logAdmin('moderate_product', 'product', productId, { status });
    return { ...p };
  },

  async getAdminOrders(): Promise<Order[]> {
    requireAdminMock();
    await delay(40);
    return allOrders();
  },

  async getAdminVouchers(): Promise<Voucher[]> {
    requireAdminMock();
    await delay(30);
    return allVouchers().sort((a, b) => a.code.localeCompare(b.code));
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
    requireAdminMock();
    await delay(50);
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Error('Kode 3–20 char alfanumerik.');
    if (allVouchers().some((v) => v.code === code)) throw new Error('Kode voucher sudah dipakai.');
    if (!['percentage', 'fixed_amount'].includes(input.discount_type)) {
      throw new Error('Tipe diskon tidak valid.');
    }
    const value = Number(input.discount_value);
    if (!Number.isFinite(value) || value <= 0) throw new Error('Nilai diskon tidak valid.');
    if (input.discount_type === 'percentage' && value > 100) throw new Error('Persen maksimal 100.');
    const min = Number(input.minimum_subtotal);
    if (!Number.isFinite(min) || min < 0) throw new Error('Min. subtotal tidak valid.');
    const start = new Date(input.starts_at);
    const end = new Date(input.ends_at);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      throw new Error('Rentang tanggal tidak valid.');
    }
    const v: Voucher = {
      id: `v-${Date.now()}`,
      code,
      description: input.description?.trim() || code,
      discount_type: input.discount_type,
      discount_value: value,
      minimum_subtotal: Math.floor(min),
      ...(input.maximum_discount != null
        ? { maximum_discount: Math.floor(Number(input.maximum_discount)) }
        : {}),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      is_active: input.is_active ?? true,
    };
    extraVouchers().push(v);
    saveVouchers();
    logAdmin('create_voucher', 'voucher', v.id, { code });
    return v;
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
    requireAdminMock();
    await delay(50);
    const v = allVouchers().find((x) => x.id === id);
    if (!v) throw new Error('Voucher tidak ditemukan.');
    if (patch.description !== undefined) v.description = patch.description.trim();
    if (patch.discount_value !== undefined) {
      const value = Number(patch.discount_value);
      if (!Number.isFinite(value) || value <= 0) throw new Error('Nilai diskon tidak valid.');
      if (v.discount_type === 'percentage' && value > 100) throw new Error('Persen maksimal 100.');
      v.discount_value = value;
    }
    if (patch.minimum_subtotal !== undefined) {
      const min = Number(patch.minimum_subtotal);
      if (!Number.isFinite(min) || min < 0) throw new Error('Min. subtotal tidak valid.');
      v.minimum_subtotal = Math.floor(min);
    }
    if (patch.maximum_discount !== undefined) {
      v.maximum_discount = Math.floor(Number(patch.maximum_discount));
    }
    if (patch.starts_at !== undefined) {
      const d = new Date(patch.starts_at);
      if (Number.isNaN(d.getTime())) throw new Error('Tanggal mulai tidak valid.');
      v.starts_at = d.toISOString();
    }
    if (patch.ends_at !== undefined) {
      const d = new Date(patch.ends_at);
      if (Number.isNaN(d.getTime())) throw new Error('Tanggal berakhir tidak valid.');
      v.ends_at = d.toISOString();
    }
    if (new Date(v.starts_at) >= new Date(v.ends_at)) throw new Error('Rentang tanggal tidak valid.');
    if (patch.is_active !== undefined) v.is_active = patch.is_active;
    persistVoucher(v);
    logAdmin('update_voucher', 'voucher', id, { ...patch });
    return { ...v };
  },

  async getAuditLogs(): Promise<AdminAuditLog[]> {
    requireAdminMock();
    await delay(30);
    return extraAuditLogs();
  },
};
