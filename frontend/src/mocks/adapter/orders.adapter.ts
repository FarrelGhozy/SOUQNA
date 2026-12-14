import type { Order, OrderAction, OrderItem, OrderStatusHistory } from '../../types/index.js';
import { delay } from '../../utils/format.js';
import { readJSON, writeJSON } from '../../utils/storage.js';
import { currentSession } from './mock-auth.js';
import {
  allOrders,
  allProducts,
  allStores,
  extraHistory,
  extraOrderItems,
  extraOrders,
  KEYS,
  persistStock,
  returnedSet,
  saveExtraProducts,
  seedHistory,
  seedOrderItems,
} from './mock-db.js';

const TERMINAL: Order['status'][] = ['completed', 'rejected', 'cancelled'];

function persistOrder(o: Order): void {
  const ov = readJSON<Record<string, Partial<Pick<Order, 'status' | 'payment_status'>>>>(
    KEYS.ORD_OV,
    {}
  );
  ov[o.id] = { status: o.status, payment_status: o.payment_status };
  writeJSON(KEYS.ORD_OV, ov);

  const extras = extraOrders();
  const idx = extras.findIndex((x) => x.id === o.id);
  if (idx >= 0) {
    extras[idx] = { ...o };
    writeJSON(KEYS.ORD, extras);
  }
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

function returnStockOnce(o: Order): void {
  const done = returnedSet();
  if (done.has(o.id)) return;
  const items = [...seedOrderItems, ...extraOrderItems()].filter((i) => i.order_id === o.id);
  for (const it of items) {
    for (const p of allProducts()) {
      const v = p.variants.find((x) => x.id === it.product_variant_id);
      if (v) v.stock_quantity += it.quantity;
    }
  }
  persistStock();
  saveExtraProducts();
  done.add(o.id);
  writeJSON(KEYS.RETURNED, [...done]);
}

function applyTransition(orderId: string, action: OrderAction): Order {
  const me = currentSession();
  if (!me) throw new Error('Wajib login.');
  const o = allOrders().find((ord) => ord.id === orderId);
  if (!o) throw new Error('Pesanan tidak ditemukan.');
  const store = allStores().find((s) => s.id === o.store_id);
  const isBuyer = o.buyer_id === me.id;
  const isMerchant = store?.owner_id === me.id;
  const from = o.status;

  const needBuyer = () => {
    if (!isBuyer) throw new Error('Hanya pembeli pemilik pesanan.');
  };
  const needMerchant = () => {
    if (!isMerchant) throw new Error('Hanya merchant pemilik toko.');
  };

  switch (action) {
    case 'cancel':
      needBuyer();
      if (from !== 'pending_merchant_confirmation') {
        throw new Error('Batal hanya saat menunggu konfirmasi merchant.');
      }
      o.status = 'cancelled';
      returnStockOnce(o);
      break;
    case 'accept':
      needMerchant();
      if (from !== 'pending_merchant_confirmation') {
        throw new Error('Terima hanya saat menunggu konfirmasi.');
      }
      o.status = 'accepted';
      break;
    case 'reject':
      needMerchant();
      if (from !== 'pending_merchant_confirmation') {
        throw new Error('Tolak hanya saat menunggu konfirmasi.');
      }
      o.status = 'rejected';
      returnStockOnce(o);
      break;
    case 'ready-for-pickup':
      needMerchant();
      if (from !== 'accepted') throw new Error('Siap-ambil hanya dari status accepted.');
      if (o.delivery_method !== 'pickup') throw new Error('Pesanan antar pakai out-for-delivery.');
      o.status = 'ready_for_pickup';
      break;
    case 'out-for-delivery':
      needMerchant();
      if (from !== 'accepted') throw new Error('Antar hanya dari status accepted.');
      if (o.delivery_method !== 'merchant_delivery') {
        throw new Error('Pesanan ambil-sendiri pakai ready-for-pickup.');
      }
      o.status = 'out_for_delivery';
      break;
    case 'confirm-received':
      needBuyer();
      if (from !== 'ready_for_pickup' && from !== 'out_for_delivery') {
        throw new Error('Konfirmasi terima hanya setelah barang siap/diantar.');
      }
      o.status = o.payment_status === 'paid' ? 'completed' : 'received_by_buyer';
      break;
    case 'mark-paid':
      needMerchant();
      if (o.payment_status === 'paid') throw new Error('Sudah lunas.');
      if (TERMINAL.includes(from)) throw new Error('Pesanan sudah final.');
      o.payment_status = 'paid';
      if (from === 'received_by_buyer') o.status = 'completed';
      break;
  }

  persistOrder(o);
  pushHistory(
    orderId,
    from,
    o.status,
    action === 'mark-paid' ? 'Tunai diterima merchant.' : undefined
  );
  return o;
}

export const ordersMock = {
  async getOrders(): Promise<Order[]> {
    await delay();
    const me = currentSession();
    if (!me) return [];
    if (me.role === 'admin') return allOrders();
    return allOrders().filter((o) => o.buyer_id === me.id);
  },

  async getOrder(id: string): Promise<{ order: Order | null; items: OrderItem[] }> {
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk melihat rincian pesanan.');
    const ord = allOrders().find((o) => o.id === id) ?? null;
    if (!ord) return { order: null, items: [] };
    if (me.role !== 'admin') {
      const isBuyer = ord.buyer_id === me.id;
      const isStoreOwner = allStores().some((s) => s.id === ord.store_id && s.owner_id === me.id);
      if (!isBuyer && !isStoreOwner) {
        throw new Error('Akses ditolak: pesanan ini bukan milik Anda.');
      }
    }
    const allI = [...seedOrderItems, ...extraOrderItems()];
    return { order: ord, items: allI.filter((i) => i.order_id === id) };
  },

  async getOrderHistory(orderId: string): Promise<OrderStatusHistory[]> {
    await delay(30);
    return [...seedHistory, ...extraHistory()]
      .filter((h) => h.order_id === orderId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  },

  async transitionOrder(orderId: string, action: OrderAction): Promise<Order> {
    await delay(50);
    return applyTransition(orderId, action);
  },
};
