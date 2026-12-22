import type {
  CartDetailed,
  CartLine,
  Checkout,
  CheckoutInput,
  CheckoutPreview,
  CheckoutResult,
  Order,
  OrderItem,
  OrderStatusHistory,
  StoreBreakdown,
} from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { round100 } from '../../utils/pricing.js';
import { readJSON, writeJSON } from '../../utils/storage.js';
import { currentSession } from './mock-auth.js';
import {
  allStores,
  allVouchers,
  detailLine,
  extraCheckouts,
  extraHistory,
  extraOrderItems,
  extraOrders,
  KEYS,
  persistStock,
  persistVoucher,
  resolveVariant,
  saveExtraProducts,
  seedCart,
  seedCheckouts,
  seedOrders,
} from './mock-db.js';

export function notifyCartChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('souqna:cart-changed'));
  }
}

function cartKey(): string {
  const me = currentSession();
  return me ? `souqna:cart:${me.id}` : 'souqna:cart:guest';
}

function loadCart(): CartLine[] {
  const key = cartKey();
  const raw = readJSON<CartLine[] | null>(key, null);
  if (raw !== null) return raw;
  const legacy = readJSON<CartLine[] | null>('souqna:cart', null);
  const me = currentSession();
  const initial = me && me.id === 'user-buyer-1' ? (legacy ?? seedCart) : [];
  writeJSON(key, initial);
  return [...initial];
}

function saveCart(cart: CartLine[]): void {
  writeJSON(cartKey(), cart);
  notifyCartChange();
}

export function voucherAmount(
  code: string,
  subtotal: number
): { ok: true; amount: number } | { ok: false; reason: string } {
  const v = allVouchers().find((x) => x.code === code.toUpperCase() && x.is_active);
  if (!v) return { ok: false, reason: 'Voucher tidak ditemukan / nonaktif' };
  const t = Date.now();
  if (new Date(v.starts_at).getTime() > t || new Date(v.ends_at).getTime() < t) {
    return { ok: false, reason: 'Voucher kedaluwarsa' };
  }
  if (v.usage_limit != null && (v.used_count ?? 0) >= v.usage_limit) {
    return { ok: false, reason: 'Kuota penggunaan voucher telah habis' };
  }
  if (subtotal < v.minimum_subtotal) {
    return { ok: false, reason: `Min. belanja ${v.minimum_subtotal}` };
  }
  const raw =
    v.discount_type === 'fixed_amount'
      ? v.discount_value
      : Math.min((subtotal * v.discount_value) / 100, v.maximum_discount ?? Infinity);
  return { ok: true, amount: Math.min(subtotal, round100(raw)) };
}

export function previewCheckout(input: CheckoutInput): CheckoutPreview {
  const errors: string[] = [];
  const lines: CartDetailed[] = input.items.map((it, i) =>
    detailLine({ id: `in-${i}`, variant_id: it.variant_id, quantity: it.quantity })
  );

  for (const l of lines) {
    if (!l.product_id) {
      errors.push(`Varian ${l.variant_id} tidak ditemukan.`);
      continue;
    }
    if (l.block_reason) errors.push(`${l.product_name} (${l.variant_label}): ${l.block_reason}`);
    else if (l.quantity < 1) errors.push(`${l.product_name}: qty minimal 1.`);
    else if (l.quantity > l.stock_quantity) {
      errors.push(`${l.product_name} (${l.variant_label}): sisa ${l.stock_quantity}.`);
    }
  }

  const byStore = new Map<string, CartDetailed[]>();
  for (const l of lines) {
    if (!l.store_id) continue;
    const arr = byStore.get(l.store_id) ?? [];
    arr.push(l);
    byStore.set(l.store_id, arr);
  }
  if (byStore.size === 0 && errors.length === 0) errors.push('Keranjang kosong.');

  for (const [sid] of byStore) {
    const f = input.fulfillment[sid];
    const st = allStores().find((x) => x.id === sid);
    if (!f) {
      errors.push(`Pilih pickup/diantar untuk toko ${st?.name ?? sid}.`);
      continue;
    }
    if (f.method === 'merchant_delivery') {
      if (!st?.delivery_available) errors.push(`${st?.name ?? sid} tidak melayani pengantaran.`);
      else if (!f.location?.trim()) errors.push(`Isi lokasi serah terima untuk ${st?.name ?? sid}.`);
    }
  }

  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  let discountTotal = 0;
  const code = input.voucher_code?.trim();
  if (code) {
    const r = voucherAmount(code, subtotal);
    if (!r.ok) errors.push(`Voucher: ${r.reason}`);
    else discountTotal = Math.min(r.amount, subtotal);
  }

  if (errors.length > 0) throw new Error(errors.join(' '));

  const sids = [...byStore.keys()];
  let allocatedDiscountSum = 0;

  const perStore: StoreBreakdown[] = sids.map((sid, idx) => {
    const ls = byStore.get(sid)!;
    const st = allStores().find((x) => x.id === sid)!;
    const f = input.fulfillment[sid];
    const sub = ls.reduce((s, l) => s + l.line_total, 0);

    let disc = 0;
    if (idx < sids.length - 1) {
      disc = subtotal > 0 ? round100((discountTotal * sub) / subtotal) : 0;
      allocatedDiscountSum += disc;
    } else {
      disc = Math.max(0, discountTotal - allocatedDiscountSum);
    }

    const fee = f.method === 'pickup' ? 0 : st.delivery_fee;
    return {
      store_id: sid,
      store_name: st.name,
      subtotal: sub,
      discount_amount: disc,
      delivery_fee: fee,
      delivery_method: f.method,
      grand_total: sub - disc + fee,
      lines: ls,
    };
  });

  return {
    perStore,
    subtotal,
    discount_total: discountTotal,
    delivery_total: perStore.reduce((s, x) => s + x.delivery_fee, 0),
    grand_total: perStore.reduce((s, x) => s + x.grand_total, 0),
    voucher_code: code?.toUpperCase(),
  };
}

function pushHistory(orderId: string, from: string, to: Order['status'], note?: string): void {
  const me = currentSession();
  const h: OrderStatusHistory = {
    id: `h-${Date.now()}`,
    order_id: orderId,
    from_status: from,
    to_status: to,
    changed_by: me?.id ?? 'system',
    note,
    created_at: new Date().toISOString(),
  };
  writeJSON(KEYS.HIST, [...extraHistory(), h]);
}

export const cartCheckoutMock = {
  async getCart(): Promise<CartLine[]> {
    await delay();
    return loadCart();
  },

  async getCartDetailed(): Promise<CartDetailed[]> {
    await delay();
    return loadCart().map(detailLine);
  },

  async addToCart(variantId: string, quantity = 1): Promise<CartLine[]> {
    await delay(30);
    const r = resolveVariant(variantId);
    if (!r) throw new Error('Varian tidak ditemukan.');
    if (!r.variant.is_active) throw new Error('Varian produk ini sedang dinonaktifkan.');
    if (r.product.status !== 'published') throw new Error('Produk disembunyikan.');
    if (!r.store || r.store.status !== 'active') throw new Error('Toko nonaktif — tidak bisa checkout.');
    if (r.variant.stock_quantity <= 0) throw new Error('Stok habis.');
    if (quantity < 1) throw new Error('Qty minimal 1.');

    const cart = loadCart();
    const existing = cart.find((c) => c.variant_id === variantId);
    const want = (existing?.quantity ?? 0) + quantity;
    if (want > r.variant.stock_quantity) throw new Error(`Sisa stok ${r.variant.stock_quantity}.`);

    if (existing) existing.quantity = want;
    else cart.push({ id: `cart-${Date.now()}`, variant_id: variantId, quantity });
    saveCart(cart);
    return cart;
  },

  async updateCartItemQty(id: string, quantity: number): Promise<CartLine[]> {
    await delay(30);
    const cart = loadCart();
    const it = cart.find((c) => c.id === id);
    if (!it) throw new Error('Item tidak ada di keranjang.');
    if (quantity <= 0) {
      const next = cart.filter((c) => c.id !== id);
      saveCart(next);
      return next;
    }
    const r = resolveVariant(it.variant_id);
    if (r && quantity > r.variant.stock_quantity) {
      throw new Error(`Sisa stok ${r.variant.stock_quantity}.`);
    }
    it.quantity = quantity;
    saveCart(cart);
    return cart;
  },

  async removeCartItem(id: string): Promise<CartLine[]> {
    await delay(30);
    const next = loadCart().filter((c) => c.id !== id);
    saveCart(next);
    return next;
  },

  async clearCart(): Promise<CartLine[]> {
    await delay(20);
    saveCart([]);
    return [];
  },

  async validateCheckout(input: CheckoutInput): Promise<CheckoutPreview> {
    await delay(50);
    return previewCheckout(input);
  },

  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    await delay(80);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk checkout.');

    const prev = previewCheckout(input);

    for (const ps of prev.perStore) {
      for (const l of ps.lines) {
        const r = resolveVariant(l.variant_id);
        if (r) r.variant.stock_quantity -= l.quantity;
      }
    }
    persistStock();
    saveExtraProducts();

    if (input.voucher_code) {
      const v = allVouchers().find((x) => x.code === input.voucher_code!.toUpperCase());
      if (v) {
        v.used_count = (v.used_count ?? 0) + 1;
        persistVoucher(v);
      }
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    let checkoutCode = '';
    const allCo = [...extraCheckouts(), ...seedCheckouts];
    for (let attempt = 0; attempt < 10; attempt++) {
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      const cand = `SQN-${dateStr}-${rand}`;
      if (!allCo.some((c) => c.checkout_code === cand)) {
        checkoutCode = cand;
        break;
      }
    }
    if (!checkoutCode) checkoutCode = `SQN-${dateStr}-${Date.now().toString(36).toUpperCase()}`;

    const checkout: Checkout = {
      id: `co-${Date.now()}`,
      buyer_id: me.id,
      checkout_code: checkoutCode,
      subtotal: prev.subtotal,
      discount_total: prev.discount_total,
      grand_total: prev.grand_total,
      created_at: new Date().toISOString(),
    };
    const orders: Order[] = prev.perStore.map((ps, i) => ({
      id: `ord-${Date.now()}-${i}`,
      checkout_id: checkout.id,
      store_id: ps.store_id,
      buyer_id: me.id,
      buyer_name_snapshot: me.full_name,
      buyer_phone_snapshot: me.phone || undefined,
      handover_location_snapshot: input.fulfillment[ps.store_id]?.location || undefined,
      status: 'pending_merchant_confirmation',
      payment_method: 'cod',
      payment_status: 'unpaid',
      delivery_method: ps.delivery_method,
      delivery_fee: ps.delivery_fee,
      subtotal: ps.subtotal,
      discount_amount: ps.discount_amount,
      grand_total: ps.grand_total,
      buyer_note:
        input.fulfillment[ps.store_id].method === 'merchant_delivery'
          ? [input.fulfillment[ps.store_id].location, input.buyer_note].filter(Boolean).join(' · ')
          : input.buyer_note,
      created_at: new Date().toISOString(),
    }));
    const items: OrderItem[] = prev.perStore.flatMap((ps, i) =>
      ps.lines.map((l, j) => ({
        id: `oi-${Date.now()}-${i}-${j}`,
        order_id: orders[i].id,
        product_id: l.product_id,
        product_variant_id: l.variant_id,
        product_name_snapshot: l.product_name,
        variant_options_snapshot: l.variant_label,
        unit_price_snapshot: l.unit_price,
        quantity: l.quantity,
        line_total: l.line_total,
      }))
    );

    writeJSON(KEYS.CO, [...extraCheckouts(), checkout]);
    writeJSON(KEYS.ORD, [...extraOrders(), ...orders]);
    writeJSON(KEYS.OI, [...extraOrderItems(), ...items]);
    saveCart([]);
    for (const o of orders) {
      pushHistory(o.id, 'created', 'pending_merchant_confirmation', 'Checkout dibuat.');
    }

    return { checkout, orders, items };
  },

  async getCheckout(id: string): Promise<{ checkout: Checkout | null; orders: Order[] }> {
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk melihat informasi checkout.');
    const all = [...seedCheckouts, ...extraCheckouts()];
    const co = all.find((c) => c.id === id) ?? null;
    if (!co) return { checkout: null, orders: [] };
    if (me.role !== 'admin' && co.buyer_id !== me.id) {
      throw new Error('Akses ditolak: checkout ini bukan milik Anda.');
    }
    const allO = [...seedOrders, ...extraOrders()];
    return { checkout: co, orders: allO.filter((o) => o.checkout_id === id) };
  },

  async getCheckouts(): Promise<Checkout[]> {
    await delay();
    return [...extraCheckouts(), ...seedCheckouts];
  },
};
