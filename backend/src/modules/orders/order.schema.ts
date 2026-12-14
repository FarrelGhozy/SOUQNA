import { t } from 'elysia';

export const orderListQuerySchema = {
  query: t.Object({
    status: t.Optional(t.String()),
  }),
};

export const orderIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

export const cancelOrderSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Optional(
    t.Object({
      note: t.Optional(t.String()),
    })
  ),
};
