import { OrderStatus, PaymentStatus, type Prisma, StoreStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const adminRepository = {
  async getDashboardAggregates() {
    const [
      completedOrders,
      totalOrders,
      activeUsers,
      activeStores,
      totalProducts,
      activeVouchers,
      totalReviews,
      totalConversations,
      recentOrders,
    ] = await Promise.all([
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
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          store: { select: { name: true } },
        },
      }),
    ]);

    return {
      completedOrders,
      totalOrders,
      activeUsers,
      activeStores,
      totalProducts,
      activeVouchers,
      totalReviews,
      totalConversations,
      recentOrders,
    };
  },

  findAllUsers() {
    return prisma.user.findMany({
      include: {
        profile: true,
        roles: true,
        store: {
          select: { id: true, name: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findUserForDeletion(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: true,
        store: true,
      },
    });
  },

  findActiveOrdersForUserOrStore(userId: string, storeId?: string) {
    return prisma.order.findMany({
      where: {
        OR: [{ buyerId: userId }, ...(storeId ? [{ storeId }] : [])],
        status: {
          notIn: [OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.REJECTED],
        },
      },
    });
  },

  findStores(where: Prisma.StoreWhereInput) {
    return prisma.store.findMany({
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
  },

  findProducts(where: Prisma.ProductWhereInput) {
    return prisma.product.findMany({
      where,
      include: {
        store: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findOrders(where: Prisma.OrderWhereInput) {
    return prisma.order.findMany({
      where,
      include: {
        store: { select: { id: true, name: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findCategories() {
    return prisma.category.findMany({
      include: {
        _count: { select: { products: true } },
      },
      orderBy: { name: 'asc' },
    });
  },

  findCategoryById(id: string) {
    return prisma.category.findUnique({
      where: { id },
      include: {
        _count: { select: { products: true } },
      },
    });
  },

  findCategoryBySlug(slug: string) {
    return prisma.category.findUnique({
      where: { slug },
    });
  },

  findVouchers() {
    return prisma.voucher.findMany({
      orderBy: { createdAt: 'desc' },
    });
  },

  findVoucherByCode(code: string) {
    return prisma.voucher.findUnique({
      where: { code },
    });
  },

  findAuditLogs(take = 100) {
    return prisma.adminAuditLog.findMany({
      include: {
        adminUser: {
          include: { profile: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });
  },

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },
};
