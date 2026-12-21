import { t } from 'elysia';

export const createMerchantStoreSchema = {
  body: t.Object({
    name: t.String({ minLength: 2 }),
    description: t.String(),
    pickup_location: t.String({ minLength: 2 }),
    delivery_available: t.Optional(t.Boolean()),
    delivery_fee: t.Optional(t.Number({ minimum: 0 })),
    logo_url: t.Optional(t.String()),
  }),
};

export const updateMerchantStoreSchema = {
  body: t.Object({
    name: t.Optional(t.String()),
    description: t.Optional(t.String()),
    pickup_location: t.Optional(t.String()),
    delivery_available: t.Optional(t.Boolean()),
    delivery_fee: t.Optional(t.Number({ minimum: 0 })),
    logo_url: t.Optional(t.String()),
  }),
};

const productStatusSchema = t.Union([
  t.Literal('DRAFT'),
  t.Literal('PUBLISHED'),
  t.Literal('HIDDEN'),
]);

export const createMerchantProductSchema = {
  body: t.Object({
    category_id: t.String(),
    name: t.String({ minLength: 2 }),
    description: t.String(),
    status: t.Optional(productStatusSchema),
    variants: t.Array(
      t.Object({
        label: t.String(),
        price: t.Number({ minimum: 0 }),
        stock_quantity: t.Number({ minimum: 0 }),
        sku: t.Optional(t.String()),
      })
    ),
    images: t.Optional(
      t.Array(
        t.Object({
          image_url: t.String(),
          sort_order: t.Optional(t.Number()),
        })
      )
    ),
  }),
};

export const updateMerchantProductSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    category_id: t.Optional(t.String()),
    name: t.Optional(t.String()),
    description: t.Optional(t.String()),
    status: t.Optional(productStatusSchema),
    image_url: t.Optional(t.String()),
    images: t.Optional(
      t.Array(
        t.Object({
          image_url: t.String(),
          sort_order: t.Optional(t.Number()),
        })
      )
    ),
  }),
};

export const merchantProductIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const addVariantSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    label: t.String(),
    price: t.Number({ minimum: 0 }),
    stock_quantity: t.Number({ minimum: 0 }),
    sku: t.Optional(t.String()),
  }),
};

export const updateVariantSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    label: t.Optional(t.String()),
    price: t.Optional(t.Number({ minimum: 0 })),
    stock_quantity: t.Optional(t.Number({ minimum: 0 })),
    sku: t.Optional(t.String()),
    is_active: t.Optional(t.Boolean()),
  }),
};

export const merchantOrderListSchema = {
  query: t.Object({
    status: t.Optional(t.String()),
  }),
};

export const merchantOrderIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const rejectMerchantOrderSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Optional(
    t.Object({
      reason: t.Optional(t.String()),
    })
  ),
};
