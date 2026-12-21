import { prisma } from '../../config/db.js';

export const wishlistRepository = {
  findUserWishlist(userId: string) {
    return prisma.wishlistItem.findMany({
      where: { userId },
      include: {
        product: {
          include: {
            store: {
              select: { id: true, name: true, slug: true, logoUrl: true, pickupLocation: true },
            },
            category: {
              select: { id: true, name: true, slug: true },
            },
            images: {
              orderBy: { sortOrder: 'asc' },
              take: 1,
            },
            variants: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
            },
            reviews: {
              select: { rating: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  findProductWithStore(productId: string) {
    return prisma.product.findUnique({
      where: { id: productId },
      include: { store: true },
    });
  },

  upsertWishlistItem(userId: string, productId: string) {
    return prisma.wishlistItem.upsert({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      create: {
        userId,
        productId,
      },
      update: {},
    });
  },

  deleteWishlistItem(userId: string, productId: string) {
    return prisma.wishlistItem.deleteMany({
      where: {
        userId,
        productId,
      },
    });
  },
};
