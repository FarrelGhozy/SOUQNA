import { t } from 'elysia';

export const adminUserIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const adminSetUserStatusSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    is_active: t.Boolean(),
  }),
};

export const adminStoreListSchema = {
  query: t.Object({
    status: t.Optional(t.String()),
  }),
};

export const adminSetStoreStatusSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    status: t.Union([t.Literal('ACTIVE'), t.Literal('INACTIVE'), t.Literal('SUSPENDED')]),
    note: t.Optional(t.String()),
  }),
};

export const adminProductListSchema = {
  query: t.Object({
    status: t.Optional(t.String()),
    q: t.Optional(t.String()),
  }),
};

export const adminSetProductStatusSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    status: t.Union([t.Literal('PUBLISHED'), t.Literal('SUSPENDED'), t.Literal('HIDDEN')]),
  }),
};

export const adminOrderListSchema = {
  query: t.Object({
    status: t.Optional(t.String()),
  }),
};

export const adminCreateVoucherSchema = {
  body: t.Object({
    code: t.String({ minLength: 3 }),
    description: t.String(),
    discount_type: t.Union([t.Literal('PERCENTAGE'), t.Literal('FIXED_AMOUNT')]),
    discount_value: t.Number({ minimum: 1 }),
    minimum_subtotal: t.Optional(t.Number({ minimum: 0 })),
    maximum_discount: t.Optional(t.Number({ minimum: 0 })),
    starts_at: t.String(),
    ends_at: t.String(),
    usage_limit: t.Optional(t.Number({ minimum: 1 })),
  }),
};

export const adminUpdateVoucherSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    is_active: t.Optional(t.Boolean()),
    usage_limit: t.Optional(t.Number({ minimum: 0 })),
    description: t.Optional(t.String()),
  }),
};

export const adminCategoryIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const adminCreateCategorySchema = {
  body: t.Object({
    name: t.String({ minLength: 2, maxLength: 100 }),
    description: t.Optional(t.String({ maxLength: 500 })),
  }),
};

export const adminUpdateCategorySchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
    description: t.Optional(t.String({ maxLength: 500 })),
    is_active: t.Optional(t.Boolean()),
  }),
};
