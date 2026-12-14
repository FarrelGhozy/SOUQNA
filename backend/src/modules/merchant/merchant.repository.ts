import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const merchantRepository = {
  findStoreByOwnerId(userId: string) {
    return prisma.store.findUnique({
      where: { ownerId: userId },
    });
  },

  findStoreOverviewByOwnerId(userId: string) {
    return prisma.store.findUnique({
      where: { ownerId: userId },
      include: {
        _count: {
          select: {
            products: true,
            orders: true,
          },
        },
      },
    });
  },

  findStoreBySlug(slug: string) {
    return prisma.store.findUnique({
      where: { slug },
    });
  },

  createStore(data: Prisma.StoreUncheckedCreateInput) {
    return prisma.store.create({ data });
  },

  updateStoreById(storeId: string, data: Prisma.StoreUpdateInput) {
    return prisma.store.update({
      where: { id: storeId },
      data,
    });
  },

  findProductsByStoreId(storeId: string) {
    return prisma.product.findMany({
      where: { storeId },
      include: {
        category: true,
        variants: {
          orderBy: { price: 'asc' },
        },
        images: {
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findProductBySlug(slug: string) {
    return prisma.product.findUnique({
      where: { slug },
    });
  },

  findProductById(productId: string) {
    return prisma.product.findUnique({
      where: { id: productId },
    });
  },

  findProductWithOrderItems(productId: string) {
    return prisma.product.findUnique({
      where: { id: productId },
      include: {
        orderItems: { take: 1 },
      },
    });
  },

  updateProductById(productId: string, data: Prisma.ProductUncheckedUpdateInput) {
    return prisma.product.update({
      where: { id: productId },
      data,
    });
  },

  deleteProductById(productId: string) {
    return prisma.product.delete({
      where: { id: productId },
    });
  },

  createVariant(data: Prisma.ProductVariantUncheckedCreateInput) {
    return prisma.productVariant.create({ data });
  },

  findVariantWithProduct(variantId: string) {
    return prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
  },

  updateVariantById(variantId: string, data: Prisma.ProductVariantUpdateInput) {
    return prisma.productVariant.update({
      where: { id: variantId },
      data,
    });
  },

  findMerchantOrders(where: Prisma.OrderWhereInput) {
    return prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  },

  findOrderById(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
    });
  },

  findOrderWithItemsById(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
  },

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },
};
