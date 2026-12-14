import { DiscountType, OrderStatus, PaymentStatus, Prisma, ProductStatus, StoreStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { AppError } from '../../utils/response.js';

export class AdminService {
  async getDashboardMetrics() {
    const [completedOrders, totalOrders, activeUsers, activeStores, totalProducts, activeVouchers, totalReviews, totalConversations] =
      await Promise.all([
        prisma.order.findMany({
          where: { status: OrderStatus.COMPLETED, paymentStatus: PaymentStatus.PAID },
          select: { grandTotal: true },
        }),
        prisma.order.count(),
        prisma.user.count({ where: { isActive: true } }),
        prisma.store.count({ where: { status: StoreStatus.ACTIVE } }),
        prisma.product.count(),
        prisma.voucher.count({ where: { isActive: true } }),
        prisma.review.count(),
        prisma.conversation.count(),
      ]);

    const totalRevenue = completedOrders.reduce(
      (sum, o) => sum + Number(o.grandTotal),
      0
    );

    const recentOrders = await prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        store: { select: { name: true } },
      },
    });

    return {
      total_revenue_cod: totalRevenue,
      total_orders: totalOrders,
      active_users: activeUsers,
      active_stores: activeStores,
      total_products: totalProducts,
      active_vouchers: activeVouchers,
      total_reviews: totalReviews,
      total_conversations: totalConversations,
      recent_orders: recentOrders.map((o) => ({
        id: o.id,
        store_name: o.store.name,
        buyer_name: o.buyerNameSnapshot,
        grand_total: Number(o.grandTotal),
        status: o.status,
        created_at: o.createdAt.toISOString(),
      })),
    };
  }

  async getUsers() {
    const users = await prisma.user.findMany({
      include: {
        profile: true,
        roles: true,
        store: {
          select: { id: true, name: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.profile?.fullName || '-',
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
      throw new AppError(400, 'BAD_REQUEST', 'Administrator tidak dapat menonaktifkan akun sendiri.');
    }

    const updated = await prisma.$transaction(async (tx) => {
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
      throw new AppError(400, 'BAD_REQUEST', 'Administrator tidak dapat menghapus akun sendiri.');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        roles: true,
        store: true,
      },
    });

    if (!targetUser) {
      throw new AppError(404, 'NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (targetUser.roles.some((r) => r.role === 'ADMIN')) {
      throw new AppError(400, 'BAD_REQUEST', 'Akun admin tidak dapat dihapus.');
    }

    // Cek apakah user memiliki pesanan aktif yang belum selesai
    const activeOrders = await prisma.order.findMany({
      where: {
        OR: [
          { buyerId: targetUserId },
          ...(targetUser.store ? [{ storeId: targetUser.store.id }] : []),
        ],
        status: {
          notIn: [OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.REJECTED],
        },
      },
    });

    if (activeOrders.length > 0) {
      throw new AppError(
        400,
        'BAD_REQUEST',
        `Gagal: Pengguna memiliki ${activeOrders.length} pesanan COD aktif yang belum selesai.`
      );
    }

    await prisma.$transaction(async (tx) => {
      // 1. Nonaktifkan akun user dan anonimkan nama/avatar inti
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          isActive: false,
          name: 'Pengguna Dinonaktifkan (Anonim)',
          image: null,
        },
      });

      // 2. Anonimisasi profil pengguna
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

      // 3. Jika memiliki toko, tangguhkan toko
      if (targetUser.store) {
        await tx.store.update({
          where: { id: targetUser.store.id },
          data: { status: StoreStatus.SUSPENDED },
        });
      }

      // 4. Hapus seluruh sesi aktif dan kredensial login Better Auth
      await tx.session.deleteMany({
        where: { userId: targetUserId },
      });
      await tx.account.deleteMany({
        where: { userId: targetUserId },
      });

      // 5. Catat audit log penghapusan & anonimisasi akun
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
    const where: any = {};
    if (statusFilter) {
      where.status = statusFilter;
    }

    const stores = await prisma.store.findMany({
      where,
      include: {
        owner: {
          include: { profile: true },
        },
        _count: {
          select: { products: true, orders: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return stores.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      status: s.status,
      owner_name: s.owner.profile?.fullName || s.owner.email,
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
    const updated = await prisma.$transaction(async (tx) => {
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
    const where: any = {};
    if (statusFilter) where.status = statusFilter;
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim() } },
        { store: { name: { contains: search.trim() } } },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        store: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return products.map((p) => {
      const minPrice = p.variants.length > 0 ? Math.min(...p.variants.map((v) => Number(v.price))) : 0;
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
    const updated = await prisma.$transaction(async (tx) => {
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
    const where: any = {};
    if (statusFilter) where.status = statusFilter;

    const orders = await prisma.order.findMany({
      where,
      include: {
        store: { select: { id: true, name: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map((o) => ({
      id: o.id,
      checkout_id: o.checkoutId,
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

  async getVouchers() {
    const vouchers = await prisma.voucher.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return vouchers.map((v) => ({
      id: v.id,
      code: v.code,
      description: v.description,
      discount_type: v.discountType,
      discount_value: Number(v.discountValue),
      minimum_subtotal: Number(v.minimumSubtotal),
      maximum_discount: v.maximumDiscount ? Number(v.maximumDiscount) : null,
      starts_at: v.startsAt.toISOString(),
      ends_at: v.endsAt.toISOString(),
      usage_limit: v.usageLimit,
      used_count: v.usedCount,
      is_active: v.isActive,
    }));
  }

  async createVoucher(
    adminUserId: string,
    input: {
      code: string;
      description: string;
      discountType: DiscountType;
      discountValue: number;
      minimumSubtotal?: number;
      maximumDiscount?: number;
      startsAt: string;
      endsAt: string;
      usageLimit?: number;
    }
  ) {
    const code = input.code.trim().toUpperCase();
    const existing = await prisma.voucher.findUnique({ where: { code } });
    if (existing) {
      throw new AppError(400, 'BAD_REQUEST', `Kode voucher ${code} sudah ada.`);
    }

    const voucher = await prisma.$transaction(async (tx) => {
      const v = await tx.voucher.create({
        data: {
          code,
          description: input.description.trim(),
          discountType: input.discountType,
          discountValue: new Prisma.Decimal(input.discountValue),
          minimumSubtotal: new Prisma.Decimal(input.minimumSubtotal || 0),
          maximumDiscount: input.maximumDiscount ? new Prisma.Decimal(input.maximumDiscount) : null,
          startsAt: new Date(input.startsAt),
          endsAt: new Date(input.endsAt),
          usageLimit: input.usageLimit || null,
          createdBy: adminUserId,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'create_voucher',
          targetType: 'voucher',
          targetId: v.id,
          metadata: JSON.stringify({ code: v.code }),
        },
      });

      return v;
    });

    return {
      id: voucher.id,
      code: voucher.code,
      discount_value: Number(voucher.discountValue),
    };
  }

  async updateVoucher(
    adminUserId: string,
    voucherId: string,
    input: {
      isActive?: boolean;
      usageLimit?: number;
      description?: string;
    }
  ) {
    const updateData: any = {};
    if (input.isActive !== undefined) updateData.isActive = input.isActive;
    if (input.usageLimit !== undefined) updateData.usageLimit = input.usageLimit;
    if (input.description !== undefined) updateData.description = input.description.trim();

    const voucher = await prisma.$transaction(async (tx) => {
      const v = await tx.voucher.update({
        where: { id: voucherId },
        data: updateData,
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          action: 'update_voucher',
          targetType: 'voucher',
          targetId: v.id,
          metadata: JSON.stringify(updateData),
        },
      });

      return v;
    });

    return { id: voucher.id, is_active: voucher.isActive };
  }

  async getAuditLogs() {
    const logs = await prisma.adminAuditLog.findMany({
      include: {
        adminUser: {
          include: { profile: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return logs.map((l) => ({
      id: l.id,
      admin_name: l.adminUser.profile?.fullName || l.adminUser.email,
      action: l.action,
      target_type: l.targetType,
      target_id: l.targetId,
      metadata: l.metadata ? JSON.parse(l.metadata) : null,
      created_at: l.createdAt.toISOString(),
    }));
  }
}

export const adminService = new AdminService();
