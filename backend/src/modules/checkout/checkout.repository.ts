import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const checkoutRepository = {
  findUserCartVariantLinks(userId: string) {
    return prisma.cartItem.findMany({
      where: { userId },
      select: {
        productVariantId: true,
        quantity: true,
      },
    });
  },

  findVariantsWithStore(variantIds: string[]) {
    return prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true },
      include: {
        product: {
          include: {
            store: true,
          },
        },
      },
    });
  },

  findVoucherByCode(code: string) {
    return prisma.voucher.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
  },

  findBuyerWithProfile(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
  },

  findCheckoutDetail(checkoutId: string) {
    return prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: {
        buyer: {
          select: {
            id: true,
            email: true,
            profile: true,
          },
        },
        orders: {
          include: {
            store: true,
            items: true,
            statusHistory: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        redemption: {
          include: {
            voucher: true,
          },
        },
      },
    });
  },

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(fn);
  },
};
