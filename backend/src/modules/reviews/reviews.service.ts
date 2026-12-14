import { OrderStatus } from '@prisma/client';
import { Errors } from '../../lib/errors.js';
import { reviewsRepository } from './reviews.repository.js';

export class ReviewsService {
  async createReview(
    userId: string,
    orderItemId: string,
    rating: number,
    reviewText?: string
  ) {
    if (rating < 1 || rating > 5) {
      throw Errors.validation('Rating harus bernilai 1 hingga 5 bintang.');
    }

    const orderItem = await reviewsRepository.findOrderItemForReview(orderItemId);
    if (!orderItem) {
      throw Errors.notFound('Item pesanan tidak ditemukan.');
    }

    if (orderItem.order.buyerId !== userId) {
      throw Errors.forbidden('Hanya pembeli pemesan yang dapat mengulas item ini.');
    }

    if (orderItem.order.status !== OrderStatus.COMPLETED) {
      throw Errors.badRequest(
        'Ulasan hanya dapat diberikan setelah pesanan berstatus Selesai (COMPLETED).'
      );
    }

    if (orderItem.review) {
      throw Errors.badRequest('Item pesanan ini sudah pernah diulas sebelumnya.');
    }

    const displayName =
      orderItem.order.buyer?.profile?.fullName ||
      orderItem.order.buyer?.name ||
      'Civitas UNIDA';

    const review = await reviewsRepository.createReview({
      orderItemId,
      productId: orderItem.productId || null,
      buyerId: userId,
      rating,
      reviewText: reviewText?.trim() || null,
      displayNameSnapshot: displayName,
    });

    return {
      id: review.id,
      rating: review.rating,
      review_text: review.reviewText,
      display_name: review.displayNameSnapshot,
    };
  }
}

export const reviewsService = new ReviewsService();
