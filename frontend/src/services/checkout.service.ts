import type {
  Checkout,
  CheckoutInput,
  CheckoutPreview,
  CheckoutResult,
  FulfillmentMethod,
  Order,
  OrderItem,
  StoreBreakdown,
} from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { AppApiError } from './http/api-error.js';
import { mapOrderFromBackend, mapOrderItemFromBackend } from './mappers/order.mapper.js';
import { currentSession } from '../mocks/adapter/mock-auth.js';
import { cartCheckoutMock, notifyCartChange } from '../mocks/adapter/cart-checkout.adapter.js';

type RawRec = Record<string, unknown>;
const asRec = (val: unknown): RawRec => (val && typeof val === 'object' ? (val as RawRec) : {});

export const checkoutService = {
  async validateCheckout(input: CheckoutInput): Promise<CheckoutPreview> {
    if (isMockActive()) return cartCheckoutMock.validateCheckout(input);

    const fulfillment_options: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {};
    for (const [sId, f] of Object.entries(input.fulfillment)) {
      fulfillment_options[sId] = f.method === 'merchant_delivery' ? 'MERCHANT_DELIVERY' : 'PICKUP';
    }

    const { data } = await http.post('/checkout/preview', {
      items: input.items.map((i) => ({ product_variant_id: i.variant_id, quantity: i.quantity })),
      fulfillment_options,
      voucher_code: input.voucher_code || undefined,
    });

    const d = asRec(data.data);
    const storesRaw = Array.isArray(d.stores)
      ? d.stores
      : Array.isArray(d.per_store)
        ? d.per_store
        : [];

    const perStore: StoreBreakdown[] = storesRaw.map((rawPs) => {
      const ps = asRec(rawPs);
      const storeRec = asRec(ps.store);
      const storeId = String(ps.store_id ?? storeRec.id ?? '');
      const storeName = String(ps.store_name ?? storeRec.name ?? 'Toko Merchant');
      const itemsRaw = Array.isArray(ps.items) ? ps.items : [];

      return {
        store_id: storeId,
        store_name: storeName,
        lines: itemsRaw.map((rawIt) => {
          const it = asRec(rawIt);
          const prodRec = asRec(it.product);
          const varRec = asRec(it.variant);
          return {
            id: String(it.id ?? it.variant_id ?? ''),
            variant_id: String(it.variant_id ?? it.product_variant_id ?? ''),
            quantity: Number(it.quantity ?? 1),
            product_id: String(it.product_id ?? prodRec.id ?? ''),
            product_name: String(it.product_name ?? prodRec.name ?? ''),
            store_id: storeId,
            store_name: storeName,
            variant_label: String(it.variant_label ?? varRec.name ?? 'Default'),
            unit_price: Number(it.price ?? it.unit_price ?? 0),
            line_total: Number(it.line_total ?? 0),
            stock_quantity: Number(it.stock_quantity ?? varRec.stock_quantity ?? 99),
            purchasable: true,
          };
        }),
        delivery_method: (String(ps.fulfillment_option ?? ps.delivery_method ?? '') ===
        'MERCHANT_DELIVERY'
          ? 'merchant_delivery'
          : 'pickup') as FulfillmentMethod,
        delivery_fee: Number(ps.delivery_fee ?? 0),
        subtotal: Number(ps.store_subtotal ?? ps.subtotal ?? 0),
        discount_amount: Number(ps.discount_amount ?? ps.discount ?? 0),
        grand_total: Number(ps.grand_total ?? ps.total ?? 0),
      };
    });

    const voucherRec = asRec(d.voucher);
    return {
      perStore,
      subtotal: Number(d.subtotal ?? 0),
      discount_total: Number(d.discount_total ?? 0),
      delivery_total: Number(d.delivery_fee_total ?? d.delivery_total ?? 0),
      grand_total: Number(d.grand_total ?? 0),
      voucher_code: voucherRec.code ? String(voucherRec.code) : undefined,
    };
  },

  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    if (isMockActive()) return cartCheckoutMock.checkout(input);

    const fulfillment_options: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {};
    const handover_locations: Record<string, string> = {};
    for (const [sId, f] of Object.entries(input.fulfillment)) {
      fulfillment_options[sId] = f.method === 'merchant_delivery' ? 'MERCHANT_DELIVERY' : 'PICKUP';
      handover_locations[sId] =
        f.location?.trim() ||
        (f.method === 'pickup' ? 'Ambil di Gerai Toko' : 'Area Kampus UNIDA Gontor');
    }

    const locs = Object.values(input.fulfillment)
      .map((f) => f.location?.trim())
      .filter(Boolean);
    const handoverLocation = locs.join(' · ') || 'Area Kampus UNIDA Gontor';

    const { data } = await http.post('/checkout', {
      items: input.items.map((i) => ({ product_variant_id: i.variant_id, quantity: i.quantity })),
      fulfillment_options,
      handover_location: handoverLocation,
      handover_locations,
      buyer_note: input.buyer_note || undefined,
      voucher_code: input.voucher_code || undefined,
    });

    const d = asRec(data.data);
    const coRec = asRec(d.checkout);
    const checkoutId = String(coRec.id ?? d.checkout_id ?? '');
    const checkoutCode = String(coRec.checkout_code ?? d.checkout_code ?? '');
    const me = currentSession();

    const checkout: Checkout = {
      id: checkoutId,
      buyer_id: String(coRec.buyer_id ?? me?.id ?? ''),
      checkout_code: checkoutCode,
      subtotal: Number(coRec.subtotal ?? d.grand_total ?? 0),
      discount_total: Number(coRec.discount_total ?? 0),
      grand_total: Number(coRec.grand_total ?? d.grand_total ?? 0),
      created_at: String(coRec.created_at ?? new Date().toISOString()),
    };

    const rawOrders = Array.isArray(d.orders) ? d.orders : [];
    const orders: Order[] = rawOrders.map((rawO) => {
      const o = asRec(rawO);
      if (o.id) return mapOrderFromBackend(o);
      return mapOrderFromBackend({
        id: o.order_id,
        checkout_id: checkoutId,
        store_id: o.store_id,
        buyer_id: checkout.buyer_id,
        status: o.status,
        grand_total: o.grand_total,
      });
    });

    const items: OrderItem[] = rawOrders.flatMap((rawO) => {
      const o = asRec(rawO);
      const oid = String(o.id ?? o.order_id ?? '');
      const list = Array.isArray(o.items) ? o.items : [];
      return list.map((it) => mapOrderItemFromBackend(it, oid));
    });

    notifyCartChange();
    return { checkout, orders, items };
  },

  async getCheckout(id: string): Promise<{ checkout: Checkout | null; orders: Order[] }> {
    if (isMockActive()) return cartCheckoutMock.getCheckout(id);
    try {
      const { data } = await http.get(`/checkouts/${id}`);
      const d = asRec(data.data);
      const coSource = d.checkout ? asRec(d.checkout) : d;
      const checkout: Checkout | null = coSource.id
        ? {
            id: String(coSource.id),
            buyer_id: String(coSource.buyer_id ?? currentSession()?.id ?? ''),
            checkout_code: String(coSource.checkout_code ?? ''),
            subtotal: Number(coSource.subtotal ?? 0),
            discount_total: Number(coSource.discount_total ?? 0),
            grand_total: Number(coSource.grand_total ?? 0),
            created_at: String(coSource.created_at ?? new Date().toISOString()),
          }
        : null;
      const orders = Array.isArray(d.orders) ? d.orders.map(mapOrderFromBackend) : [];
      return { checkout, orders };
    } catch (err) {
      if (err instanceof AppApiError && err.status === 403) {
        throw new Error('Akses ditolak: checkout ini bukan milik Anda.', { cause: err });
      }
      return { checkout: null, orders: [] };
    }
  },

  async getCheckouts(): Promise<Checkout[]> {
    return cartCheckoutMock.getCheckouts();
  },
};
