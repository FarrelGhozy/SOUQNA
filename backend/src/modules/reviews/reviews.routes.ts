import { Elysia } from 'elysia';
import { authContext, requireAuth } from '../../middlewares/auth.middleware.js';
import { ok } from '../../utils/response.js';
import { createReviewSchema } from './reviews.schema.js';
import { reviewsService } from './reviews.service.js';

export const reviewsRoutes = new Elysia()
  .use(authContext)
  .post(
    '/order-items/:id/review',
    async ({ user, params, body }) => {
      const authed = requireAuth(user);
      const result = await reviewsService.createReview(
        authed.id,
        params.id,
        body.rating,
        body.review_text
      );
      return ok(result, 'Ulasan berhasil disimpan. Terima kasih atas masukan Anda.');
    },
    {
      ...createReviewSchema,
      detail: {
        tags: ['Wishlist, Reviews & Chat'],
        summary: 'Memberikan rating & ulasan untuk item pesanan selesai',
      },
    }
  );
