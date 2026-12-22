import type {
  FulfillmentMethod,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusHistory,
} from '../../types/index.js';

type RawRecord = Record<string, unknown>;

function asRec(val: unknown): RawRecord {
  return val && typeof val === 'object' ? (val as RawRecord) : {};
}

export function normalizeOrderStatus(rawStatus: unknown): OrderStatus {
  const st = String(rawStatus ?? '').toLowerCase();
  if (st.includes('pending')) return 'pending_merchant_confirmation';
  if (st.includes('accept')) return 'accepted';
  if (st.includes('ready')) return 'ready_for_pickup';
  if (st.includes('out_for_delivery') || st.includes('deliver')) return 'out_for_delivery';
  if (st.includes('received')) return 'received_by_buyer';
  if (st.includes('complete')) return 'completed';
  if (st.includes('cancel')) return 'cancelled';
  if (st.includes('reject')) return 'rejected';
  return 'pending_merchant_confirmation';
}

function normalizePhoneSnapshot(raw: unknown): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '-' || !/\d/.test(trimmed)) return undefined;
  return trimmed;
}

export function mapOrderFromBackend(raw: unknown): Order {
  const o = asRec(raw);
  const storeRec = asRec(o.store);
  const dm = String(o.delivery_method ?? o.deliveryMethod ?? '').toLowerCase();
  const delivery_method: FulfillmentMethod = dm.includes('delivery')
    ? 'merchant_delivery'
    : 'pickup';
  const payStatus = String(o.payment_status ?? o.paymentStatus ?? 'unpaid').toLowerCase();

  return {
    id: String(o.id ?? o.order_id ?? ''),
    checkout_id: String(o.checkout_id ?? o.checkoutId ?? ''),
    store_id: String(o.store_id ?? o.storeId ?? storeRec.id ?? ''),
    buyer_id: String(o.buyer_id ?? o.buyerId ?? ''),
    buyer_name_snapshot: String(
      o.buyer_name_snapshot ?? o.buyerNameSnapshot ?? o.buyer_name ?? 'Pembeli SOUQNA'
    ),
    buyer_phone_snapshot: normalizePhoneSnapshot(
      o.buyer_phone_snapshot ?? o.buyerPhoneSnapshot ?? o.buyer_phone
    ),
    handover_location_snapshot:
      o.handover_location_snapshot ?? o.handoverLocationSnapshot ?? o.handover_location
        ? String(o.handover_location_snapshot ?? o.handoverLocationSnapshot ?? o.handover_location)
        : undefined,
    status: normalizeOrderStatus(o.status),
    payment_method: 'cod',
    payment_status: payStatus === 'paid' ? 'paid' : 'unpaid',
    delivery_method,
    delivery_fee: Number(o.delivery_fee ?? o.deliveryFee ?? 0),
    subtotal: Number(o.subtotal ?? 0),
    discount_amount: Number(o.discount_amount ?? o.discountAmount ?? 0),
    grand_total: Number(o.grand_total ?? o.grandTotal ?? 0),
    buyer_note: o.buyer_note ?? o.buyerNote ? String(o.buyer_note ?? o.buyerNote) : undefined,
    created_at: String(o.created_at ?? o.createdAt ?? new Date().toISOString()),
  };
}

export function mapOrderItemFromBackend(raw: unknown, fallbackOrderId = ''): OrderItem {
  const i = asRec(raw);
  return {
    id: String(i.id ?? ''),
    order_id: String(i.order_id ?? i.orderId ?? fallbackOrderId),
    product_id: String(i.product_id ?? i.productId ?? ''),
    product_variant_id: String(i.product_variant_id ?? i.productVariantId ?? ''),
    product_name_snapshot: String(
      i.product_name_snapshot ?? i.productNameSnapshot ?? i.product_name ?? ''
    ),
    variant_options_snapshot: String(
      i.variant_options_snapshot ?? i.variantOptionsSnapshot ?? i.variant_label ?? ''
    ),
    unit_price_snapshot: Number(
      i.unit_price_snapshot ?? i.unitPriceSnapshot ?? i.unit_price ?? 0
    ),
    quantity: Number(i.quantity ?? 1),
    line_total: Number(i.line_total ?? i.lineTotal ?? 0),
  };
}

export function mapOrderHistoryFromBackend(raw: unknown, orderId: string): OrderStatusHistory {
  const h = asRec(raw);
  return {
    id: String(h.id ?? `h-${orderId}-${h.created_at ?? h.createdAt ?? ''}`),
    order_id: String(h.order_id ?? h.orderId ?? orderId),
    from_status: String(h.from_status ?? h.fromStatus ?? '').toLowerCase(),
    to_status: normalizeOrderStatus(h.to_status ?? h.toStatus),
    changed_by: String(h.changed_by ?? h.changedBy ?? 'system'),
    note: h.note ? String(h.note) : undefined,
    created_at: String(h.created_at ?? h.createdAt ?? new Date().toISOString()),
  };
}
