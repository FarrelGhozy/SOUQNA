import { prisma } from '../../config/db.js';

export const reviewsRepository = {
  findOrderItemForReview(orderItemId: string) {
    return prisma.orderItem.findUnique({
      where: { id: orderItemId },
      include: {
        order: {
          include: {
            buyer: {
              include: { profile: true },
            },
          },
        },
        review: true,
      },
    });
  },

  createReview(data: {
    orderItemId: string;
    productId: string | null;
    buyerId: string;
    rating: number;
    reviewText: string | null;
    displayNameSnapshot: string;
  }) {
    return prisma.review.create({ data });
  },
};
