import { OrderStatus, type Prisma, ProductStatus, StoreStatus } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { adminRepository } from './admin.repository.js';

export function parseStoreStatusFilter(raw?: string): StoreStatus | undefined {
  if (!raw || raw === 'all') return undefined;
  const upper = raw.toUpperCase();
  if ((Object.values(StoreStatus) as string[]).includes(upper)) {
    return upper as StoreStatus;
  }
  throw Errors.validation(`Filter status toko tidak valid: ${raw}`);
}

export function parseProductStatusFilter(raw?: string): ProductStatus | undefined {
  if (!raw || raw === 'all') return undefined;
  const upper = raw.toUpperCase();
  if ((Object.values(ProductStatus) as string[]).includes(upper)) {
    return upper as ProductStatus;
  }
  throw Errors.validation(`Filter status produk tidak valid: ${raw}`);
}

export function parseOrderStatusFilter(raw?: string): OrderStatus | undefined {
  if (!raw || raw === 'all') return undefined;
  const upper = raw.toUpperCase();
  if ((Object.values(OrderStatus) as string[]).includes(upper)) {
    return upper as OrderStatus;
  }
  throw Errors.validation(`Filter status pesanan tidak valid: ${raw}`);
}

export class AdminModerationService {
  async getUsers() {
    const users = await adminRepository.findAllUsers();

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.profile?.fullName || u.name || '-',
      phone: u.profile?.phone || '-',
      default_location: u.profile?.defaultLocation || '-',
      roles: u.roles.map((r) => r.role),
      is_active: u.isActive,
      created_at: u.createdAt.toISOString(),
      store: u.store
        ? {
            id: u.store.id,
            name: u.store.name,
            status: u.store.status,
          }
        : null,
    }));
  }

  async setUserStatus(adminUserId: string, targetUserId: string, isActive: boolean) {
    if (adminUserId === targetUserId) {
      throw Errors.badRequest('Administrator tidak dapat menonaktifkan akun sendiri.');
    }

    const updated = await adminRepository.runTransaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive },
      });

      if (!isActive) {
        await tx.session.deleteMany({
          where: { userId: targetUserId },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: isActive ? 'activate_user' : 'deactivate_user',
          targetType: 'user',
          targetId: targetUserId,
          metadata: JSON.stringify({ is_active: isActive }),
        },
      });

      return u;
    });

    return { id: updated.id, is_active: updated.isActive };
  }

  async deleteUser(adminUserId: string, targetUserId: string) {
    if (adminUserId === targetUserId) {
      throw Errors.badRequest('Administrator tidak dapat menghapus akun sendiri.');
    }

    const targetUser = await adminRepository.findUserForDeletion(targetUserId);
    if (!targetUser) {
      throw Errors.notFound('Pengguna tidak ditemukan.');
    }

    if (targetUser.roles.some((r) => r.role === 'ADMIN')) {
      throw Errors.badRequest('Akun admin tidak dapat dihapus.');
    }

    const activeOrders = await adminRepository.findActiveOrdersForUserOrStore(
      targetUserId,
      targetUser.store?.id
    );

    if (activeOrders.length > 0) {
      throw Errors.badRequest(
        `Gagal: Pengguna memiliki ${activeOrders.length} pesanan COD aktif yang belum selesai.`
      );
    }

    await adminRepository.runTransaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          isActive: false,
          name: 'Pengguna Dinonaktifkan (Anonim)',
          image: null,
        },
      });

      await tx.profile.upsert({
        where: { userId: targetUserId },
        create: {
          userId: targetUserId,
          fullName: 'Pengguna Dinonaktifkan (Anonim)',
        },
        update: {
          fullName: 'Pengguna Dinonaktifkan (Anonim)',
          phone: null,
          defaultLocation: null,
          avatarUrl: null,
        },
      });

      if (targetUser.store) {
        await tx.store.update({
          where: { id: targetUser.store.id },
          data: { status: StoreStatus.SUSPENDED },
        });
      }

      await tx.session.deleteMany({
        where: { userId: targetUserId },
      });
      await tx.account.deleteMany({
        where: { userId: targetUserId },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'delete_user',
          targetType: 'user',
          targetId: targetUserId,
          metadata: JSON.stringify({ anonymized: true, previous_email: targetUser.email }),
        },
      });
    });

    return {
      ok: true,
      message: `Akun ${targetUser.email} berhasil dinonaktifkan dan dianonimisasi.`,
    };
  }

  async getStores(statusFilter?: StoreStatus) {
    const where: Prisma.StoreWhereInput = statusFilter ? { status: statusFilter } : {};
    const stores = await adminRepository.findStores(where);

    return stores.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      status: s.status,
      owner_name: s.owner.profile?.fullName || s.owner.name || s.owner.email,
      owner_email: s.owner.email,
      pickup_location: s.pickupLocation,
      delivery_available: s.deliveryAvailable,
      delivery_fee: Number(s.deliveryFee),
      total_products: s._count.products,
      total_orders: s._count.orders,
      created_at: s.createdAt.toISOString(),
    }));
  }

  async setStoreStatus(
    adminUserId: string,
    storeId: string,
    status: StoreStatus,
    note?: string
  ) {
    const updated = await adminRepository.runTransaction(async (tx) => {
      const s = await tx.store.update({
        where: { id: storeId },
        data: { status },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'moderate_store',
          targetType: 'store',
          targetId: storeId,
          metadata: JSON.stringify({ status, note }),
        },
      });

      return s;
    });

    return { id: updated.id, status: updated.status };
  }

  async getProducts(statusFilter?: ProductStatus, search?: string) {
    const where: Prisma.ProductWhereInput = {};
    if (statusFilter) where.status = statusFilter;
    if (search?.trim()) {
      const q = search.trim();
      where.OR = [{ name: { contains: q } }, { store: { name: { contains: q } } }];
    }

    const products = await adminRepository.findProducts(where);

    return products.map((p) => {
      const minPrice =
        p.variants.length > 0 ? Math.min(...p.variants.map((v) => Number(v.price))) : 0;
      const totalStock = p.variants.reduce((sum, v) => sum + v.stockQuantity, 0);

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        status: p.status,
        store_name: p.store.name,
        category_name: p.category.name,
        min_price: minPrice,
        total_stock: totalStock,
        created_at: p.createdAt.toISOString(),
      };
    });
  }

  async setProductStatus(adminUserId: string, productId: string, status: ProductStatus) {
    const updated = await adminRepository.runTransaction(async (tx) => {
      const p = await tx.product.update({
        where: { id: productId },
        data: { status },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'moderate_product',
          targetType: 'product',
          targetId: productId,
          metadata: JSON.stringify({ status }),
        },
      });

      return p;
    });

    return { id: updated.id, status: updated.status };
  }

  async getOrders(statusFilter?: OrderStatus) {
    const where: Prisma.OrderWhereInput = statusFilter ? { status: statusFilter } : {};
    const orders = await adminRepository.findOrders(where);

    return orders.map((o) => ({
      id: o.id,
      checkout_id: o.checkoutId,
      store_id: o.storeId,
      buyer_id: o.buyerId,
      store_name: o.store.name,
      buyer_name: o.buyerNameSnapshot,
      buyer_phone: o.buyerPhoneSnapshot,
      handover_location: o.handoverLocationSnapshot,
      delivery_method: o.deliveryMethod,
      status: o.status,
      payment_status: o.paymentStatus,
      grand_total: Number(o.grandTotal),
      created_at: o.createdAt.toISOString(),
      item_count: o.items.reduce((sum, it) => sum + it.quantity, 0),
    }));
  }
}

export const adminModerationService = new AdminModerationService();
