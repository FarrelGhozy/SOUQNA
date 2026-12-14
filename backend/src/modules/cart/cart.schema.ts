import { t } from 'elysia';

export const addCartItemSchema = {
  body: t.Object({
    product_variant_id: t.String(),
    quantity: t.Number({ minimum: 1 }),
  }),
};

export const updateCartItemSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    quantity: t.Number({ minimum: 0 }),
  }),
};

export const removeCartItemSchema = {
  params: t.Object({
    id: t.String(),
  }),
};
