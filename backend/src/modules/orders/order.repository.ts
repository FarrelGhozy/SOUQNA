import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const orderRepository = {
  findBuyerOrders(where: Prisma.OrderWhereInput) {
    return prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            pickupLocation: true,
          },
        },
        items: {
          include: {
            review: {
              select: { id: true, rating: true },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  },

  findOrderDetailById(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
      include: {
        store: true,
        items: {
          include: {
            review: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  },

  findOrderWithItems(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
  },

  findOrderById(orderId: string) {
    return prisma.order.findUnique({
      where: { id: orderId },
    });
  },

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },
};
