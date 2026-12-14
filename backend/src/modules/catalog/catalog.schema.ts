import { t } from 'elysia';

export const catalogProductQuerySchema = {
  query: t.Object({
    q: t.Optional(t.String()),
    category_id: t.Optional(t.String()),
    store_id: t.Optional(t.String()),
    min_price: t.Optional(t.String()),
    max_price: t.Optional(t.String()),
    sort: t.Optional(t.String()),
    page: t.Optional(t.String()),
    limit: t.Optional(t.String()),
  }),
};

export const catalogStoreProductsSchema = {
  params: t.Object({
    id: t.String(),
  }),
  query: t.Object({
    q: t.Optional(t.String()),
    category_id: t.Optional(t.String()),
    min_price: t.Optional(t.String()),
    max_price: t.Optional(t.String()),
    sort: t.Optional(t.String()),
    page: t.Optional(t.String()),
    limit: t.Optional(t.String()),
  }),
};

export const catalogIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};
