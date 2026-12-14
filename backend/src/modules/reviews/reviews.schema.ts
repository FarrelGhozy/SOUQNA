import { t } from 'elysia';

export const createReviewSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    rating: t.Number({ minimum: 1, maximum: 5 }),
    review_text: t.Optional(t.String()),
  }),
};
