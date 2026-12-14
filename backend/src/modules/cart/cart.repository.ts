import { prisma } from '../../config/db.js';

export const cartRepository = {
  findUserCartItems(userId: string) {
    return prisma.cartItem.findMany({
      where: { userId },
      include: {
        variant: {
          include: {
            product: {
              include: {
                store: true,
                images: {
                  orderBy: { sortOrder: 'asc' },
                  take: 1,
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findVariantForCart(variantId: string) {
    return prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { include: { store: true } } },
    });
  },

  findExistingCartItem(userId: string, variantId: string) {
    return prisma.cartItem.findUnique({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId: variantId,
        },
      },
    });
  },

  upsertCartItem(userId: string, variantId: string, createQuantity: number, updateQuantity: number) {
    return prisma.cartItem.upsert({
      where: {
        userId_productVariantId: {
          userId,
          productVariantId: variantId,
        },
      },
      create: {
        userId,
        productVariantId: variantId,
        quantity: createQuantity,
      },
      update: {
        quantity: updateQuantity,
      },
    });
  },

  findCartItemWithVariant(cartItemId: string) {
    return prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { variant: true },
    });
  },

  findCartItemById(cartItemId: string) {
    return prisma.cartItem.findUnique({
      where: { id: cartItemId },
    });
  },

  updateCartItemQuantity(cartItemId: string, quantity: number) {
    return prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });
  },

  deleteCartItem(cartItemId: string) {
    return prisma.cartItem.delete({
      where: { id: cartItemId },
    });
  },
};
