import { t } from 'elysia';

export const wishlistProductParamSchema = {
  params: t.Object({
    productId: t.String(),
  }),
};
