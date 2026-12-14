import { t } from 'elysia';

const checkoutItemSchema = t.Object({
  product_variant_id: t.String(),
  quantity: t.Number({ minimum: 1 }),
});

const fulfillmentOptionsSchema = t.Record(
  t.String(),
  t.Union([t.Literal('PICKUP'), t.Literal('MERCHANT_DELIVERY')])
);

export const checkoutPreviewSchema = {
  body: t.Object({
    items: t.Optional(t.Array(checkoutItemSchema)),
    fulfillment_options: fulfillmentOptionsSchema,
    voucher_code: t.Optional(t.String()),
  }),
};

export const checkoutExecuteSchema = {
  body: t.Object({
    items: t.Optional(t.Array(checkoutItemSchema)),
    fulfillment_options: fulfillmentOptionsSchema,
    handover_location: t.String({ minLength: 1 }),
    handover_locations: t.Optional(t.Record(t.String(), t.String())),
    buyer_note: t.Optional(t.String()),
    voucher_code: t.Optional(t.String()),
  }),
};

export const checkoutIdParamSchema = {
  params: t.Object({
    id: t.String(),
  }),
};
