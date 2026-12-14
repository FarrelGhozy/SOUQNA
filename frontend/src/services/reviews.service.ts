import type { Review } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { mapReviewFromBackend } from './mappers/catalog.mapper.js';
import { socialMock } from '../mocks/adapter/social.adapter.js';

export const reviewsService = {
  async getReviews(productId: string): Promise<Review[]> {
    if (isMockActive()) return socialMock.getReviews(productId);
    const { data } = await http.get(`/products/${productId}/reviews`);
    const rows = Array.isArray(data.data) ? data.data : [];
    return rows.map((r: unknown) => mapReviewFromBackend(r, productId));
  },

  async getReviewForItem(orderItemId: string): Promise<Review | null> {
    return socialMock.getReviewForItem(orderItemId);
  },

  async createReview(
    orderItemId: string,
    rating: number,
    reviewText?: string
  ): Promise<Review> {
    if (isMockActive()) return socialMock.createReview(orderItemId, rating, reviewText);
    const { data } = await http.post(`/order-items/${orderItemId}/review`, {
      rating,
      review_text: reviewText,
    });
    return mapReviewFromBackend(data.data);
  },
};
