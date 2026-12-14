import categoriesJson from '../categories.json';
import storesJson from '../stores.json';
import productsJson from '../products.json';
import usersJson from '../users.json';
import vouchersJson from '../vouchers.json';
import extrasJson from '../extras.json';
import type {
  AdminAuditLog,
  CartDetailed,
  CartLine,
  Category,
  Checkout,
  Conversation,
  Message,
  MockUser,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusHistory,
  Product,
  Review,
  Store,
  Voucher,
  WishlistItem,
} from '../../types/index.js';
import { readJSON, writeJSON } from '../../utils/storage.js';
import { currentSession } from './mock-auth.js';

const nowMs = Date.now();
const resolveDate = (row: { created_at?: string; relative_minutes?: number }): string =>
  row.created_at ?? new Date(nowMs + (row.relative_minutes ?? 0) * 60_000).toISOString();

export const seedCategories = categoriesJson as Category[];
export const seedStores = storesJson as Store[];
export const seedProducts = structuredClone(productsJson) as unknown as Product[];
export const seedUsers = usersJson as MockUser[];
export const seedVouchers = structuredClone(vouchersJson) as unknown as Voucher[];

export const seedCheckouts: Checkout[] = extrasJson.checkouts.map((c) => ({
  id: c.id,
  buyer_id: c.buyer_id,
  checkout_code: c.checkout_code,
  subtotal: c.subtotal,
  discount_total: c.discount_total,
  grand_total: c.grand_total,
  created_at: resolveDate(c),
}));

export const seedOrders: Order[] = extrasJson.orders.map((o) => ({
  id: o.id,
  checkout_id: o.checkout_id,
  store_id: o.store_id,
  buyer_id: o.buyer_id,
  status: o.status as OrderStatus,
  payment_method: o.payment_method as 'cod',
  payment_status: o.payment_status as 'unpaid' | 'paid',
  delivery_method: o.delivery_method as 'pickup' | 'merchant_delivery',
  delivery_fee: o.delivery_fee,
  subtotal: o.subtotal,
  discount_amount: o.discount_amount,
  grand_total: o.grand_total,
  ...(o.buyer_note ? { buyer_note: o.buyer_note } : {}),
  created_at: resolveDate(o),
}));

export const seedOrderItems: OrderItem[] = extrasJson.order_items as OrderItem[];
export const seedWishlist: WishlistItem[] = extrasJson.wishlist.map((w) => ({
  id: w.id,
  user_id: w.user_id,
  product_id: w.product_id,
  created_at: resolveDate(w),
}));
export const seedConversations: Conversation[] = extrasJson.conversations.map((c) => ({
  id: c.id,
  buyer_id: c.buyer_id,
  store_id: c.store_id,
  created_at: resolveDate(c),
}));
export const seedMessages: Message[] = extrasJson.messages.map((m) => ({
  id: m.id,
  conversation_id: m.conversation_id,
  sender_id: m.sender_id,
  body: m.body,
  created_at: resolveDate(m),
}));
export const seedReviews: Review[] = extrasJson.reviews.map((r) => ({
  id: r.id,
  order_item_id: r.order_item_id,
  product_id: r.product_id,
  buyer_id: r.buyer_id,
  rating: r.rating,
  review_text: r.review_text,
  created_at: resolveDate(r),
}));
export const seedCart: CartLine[] = extrasJson.initial_cart.map((c) => ({
  id: c.id,
  variant_id: c.product_variant_id,
  quantity: c.quantity,
}));

const dayAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
export const seedHistory: OrderStatusHistory[] = [
  { id: 'h-01a', order_id: 'ord-01', from_status: 'created', to_status: 'pending_merchant_confirmation', changed_by: 'user-buyer-1', note: 'Checkout dibuat.', created_at: dayAgo(2) },
  { id: 'h-01b', order_id: 'ord-01', from_status: 'pending_merchant_confirmation', to_status: 'accepted', changed_by: 'user-merchant-1', note: 'Pesanan diterima.', created_at: dayAgo(2) },
  { id: 'h-01c', order_id: 'ord-01', from_status: 'accepted', to_status: 'out_for_delivery', changed_by: 'user-merchant-1', note: 'Kurir toko jalan.', created_at: dayAgo(1) },
  { id: 'h-02a', order_id: 'ord-02', from_status: 'created', to_status: 'pending_merchant_confirmation', changed_by: 'user-buyer-1', note: 'Checkout dibuat.', created_at: dayAgo(2) },
  { id: 'h-02b', order_id: 'ord-02', from_status: 'pending_merchant_confirmation', to_status: 'accepted', changed_by: 'user-merchant-1', note: 'Pesanan diterima.', created_at: dayAgo(1) },
  { id: 'h-03a', order_id: 'ord-03', from_status: 'created', to_status: 'pending_merchant_confirmation', changed_by: 'user-buyer-1', note: 'Checkout dibuat.', created_at: dayAgo(5) },
  { id: 'h-03b', order_id: 'ord-03', from_status: 'pending_merchant_confirmation', to_status: 'accepted', changed_by: 'user-merchant-1', created_at: dayAgo(4) },
  { id: 'h-03c', order_id: 'ord-03', from_status: 'accepted', to_status: 'ready_for_pickup', changed_by: 'user-merchant-1', created_at: dayAgo(4) },
  { id: 'h-03d', order_id: 'ord-03', from_status: 'ready_for_pickup', to_status: 'completed', changed_by: 'user-buyer-1', note: 'Diterima + lunas.', created_at: dayAgo(3) },
];

export const KEYS = {
  MSTORE: 'souqna:extra-stores',
  STORE_OV: 'souqna:store-overrides',
  MPROD: 'souqna:extra-products',
  PROD_OV: 'souqna:product-overrides',
  STOCK: 'souqna:stock-overrides',
  WL: 'souqna:wishlist',
  WL_DEL: 'souqna:wishlist-deleted',
  CONV: 'souqna:extra-conversations',
  MSG: 'souqna:extra-messages',
  REV: 'souqna:extra-reviews',
  CAT: 'souqna:extra-categories',
  CAT_OV: 'souqna:category-overrides',
  VCH: 'souqna:extra-vouchers',
  VCH_OV: 'souqna:voucher-overrides',
  AUD: 'souqna:extra-audit-logs',
  EXTRA_USERS: 'souqna:extra-users',
  PROFILE_OV: 'souqna:profile-overrides',
  CO: 'souqna:extra-checkouts',
  ORD: 'souqna:extra-orders',
  OI: 'souqna:extra-order-items',
  ORD_OV: 'souqna:order-overrides',
  HIST: 'souqna:extra-history',
  RETURNED: 'souqna:stock-returned',
} as const;

let extraStoreCache: Store[] | null = null;
let extraProductCache: Product[] | null = null;
let extraWishlistCache: WishlistItem[] | null = null;
let extraConvCache: Conversation[] | null = null;
let extraMsgCache: Message[] | null = null;
let extraRevCache: Review[] | null = null;
let extraCatCache: Category[] | null = null;
let extraVchCache: Voucher[] | null = null;

function applyInitialOverrides(): void {
  const storeOv = readJSON<Record<string, Partial<Store>>>(KEYS.STORE_OV, {});
  for (const s of seedStores) {
    if (storeOv[s.id]) Object.assign(s, storeOv[s.id]);
  }

  const stockOv = readJSON<Record<string, number>>(KEYS.STOCK, {});
  if (Object.keys(stockOv).length > 0) {
    for (const p of seedProducts) {
      for (const v of p.variants) {
        if (typeof stockOv[v.id] === 'number') v.stock_quantity = stockOv[v.id];
      }
    }
  }

  const prodOv = readJSON<Record<string, Product>>(KEYS.PROD_OV, {});
  for (const p of seedProducts) {
    const snap = prodOv[p.id];
    if (!snap || !Array.isArray(snap.variants)) continue;
    const stocks = new Map(p.variants.map((v) => [v.id, v.stock_quantity]));
    Object.assign(p, { ...snap, id: p.id, store_id: p.store_id });
    for (const v of p.variants) {
      if (stocks.has(v.id)) v.stock_quantity = stocks.get(v.id)!;
    }
  }
}
applyInitialOverrides();

export const slugify = (name: string): string =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') ||
  `toko-${Date.now()}`;

export function extraStores(): Store[] {
  if (!extraStoreCache) extraStoreCache = readJSON<Store[]>(KEYS.MSTORE, []);
  return extraStoreCache;
}
export function saveExtraStores(): void {
  writeJSON(KEYS.MSTORE, extraStores());
}
export function allStores(): Store[] {
  return [...seedStores, ...extraStores()];
}
export function activeStoreIds(): Set<string> {
  return new Set(allStores().filter((s) => s.status === 'active').map((s) => s.id));
}
export function persistStore(s: Store): void {
  if (seedStores.some((x) => x.id === s.id)) {
    const ov = readJSON<Record<string, Partial<Store>>>(KEYS.STORE_OV, {});
    ov[s.id] = { ...s };
    writeJSON(KEYS.STORE_OV, ov);
  } else {
    saveExtraStores();
  }
}
export function uniqueStoreSlug(base: string): string {
  const taken = new Set(allStores().map((s) => s.slug));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}
export function myStore(): Store | null {
  const me = currentSession();
  if (!me) return null;
  return allStores().find((s) => s.owner_id === me.id) ?? null;
}

export function extraProducts(): Product[] {
  if (!extraProductCache) {
    extraProductCache = readJSON<Product[]>(KEYS.MPROD, []);
    const ov = readJSON<Record<string, number>>(KEYS.STOCK, {});
    for (const p of extraProductCache) {
      for (const v of p.variants) {
        if (typeof ov[v.id] === 'number') v.stock_quantity = ov[v.id];
      }
    }
  }
  return extraProductCache;
}
export function saveExtraProducts(): void {
  writeJSON(KEYS.MPROD, extraProducts());
}
export function allProducts(): Product[] {
  return [...seedProducts, ...extraProducts()];
}
export function persistProduct(p: Product): void {
  if (seedProducts.some((x) => x.id === p.id)) {
    const ov = readJSON<Record<string, Product>>(KEYS.PROD_OV, {});
    ov[p.id] = JSON.parse(JSON.stringify(p)) as Product;
    writeJSON(KEYS.PROD_OV, ov);
  } else {
    saveExtraProducts();
  }
}
export function persistStock(): void {
  const ov: Record<string, number> = {};
  for (const p of seedProducts) {
    for (const v of p.variants) ov[v.id] = v.stock_quantity;
  }
  writeJSON(KEYS.STOCK, ov);
}

export function extraCategories(): Category[] {
  if (!extraCatCache) extraCatCache = readJSON<Category[]>(KEYS.CAT, []);
  return extraCatCache;
}
export function saveCategories(): void {
  writeJSON(KEYS.CAT, extraCategories());
}
export function allCategories(): Category[] {
  const ov = readJSON<Record<string, Category>>(KEYS.CAT_OV, {});
  return [...seedCategories, ...extraCategories()].map((c) =>
    ov[c.id] ? { ...c, ...ov[c.id], id: c.id } : c
  );
}
export function persistCategory(c: Category): void {
  if (seedCategories.some((x) => x.id === c.id)) {
    const ov = readJSON<Record<string, Category>>(KEYS.CAT_OV, {});
    ov[c.id] = { ...c };
    writeJSON(KEYS.CAT_OV, ov);
  } else {
    saveCategories();
  }
}

export function extraVouchers(): Voucher[] {
  if (!extraVchCache) extraVchCache = readJSON<Voucher[]>(KEYS.VCH, []);
  return extraVchCache;
}
export function saveVouchers(): void {
  writeJSON(KEYS.VCH, extraVouchers());
}
export function allVouchers(): Voucher[] {
  const ov = readJSON<Record<string, Voucher>>(KEYS.VCH_OV, {});
  return [
    ...seedVouchers.map((v) => (ov[v.id] ? { ...v, ...ov[v.id], id: v.id } : v)),
    ...extraVouchers(),
  ];
}
export function persistVoucher(v: Voucher): void {
  if (seedVouchers.some((x) => x.id === v.id)) {
    const ov = readJSON<Record<string, Voucher>>(KEYS.VCH_OV, {});
    ov[v.id] = { ...v };
    writeJSON(KEYS.VCH_OV, ov);
  } else {
    saveVouchers();
  }
}

export function extraWishlist(): WishlistItem[] {
  if (!extraWishlistCache) extraWishlistCache = readJSON<WishlistItem[]>(KEYS.WL, []);
  return extraWishlistCache;
}
export function saveWishlist(): void {
  writeJSON(KEYS.WL, extraWishlist());
}
export function allWishlist(): WishlistItem[] {
  const tomb = new Set(readJSON<string[]>(KEYS.WL_DEL, []));
  return [...seedWishlist.filter((w) => !tomb.has(w.id)), ...extraWishlist()];
}

export function extraConversations(): Conversation[] {
  if (!extraConvCache) extraConvCache = readJSON<Conversation[]>(KEYS.CONV, []);
  return extraConvCache;
}
export function saveConversations(): void {
  writeJSON(KEYS.CONV, extraConversations());
}
export function allConversations(): Conversation[] {
  return [...seedConversations, ...extraConversations()];
}

export function extraMessages(): Message[] {
  if (!extraMsgCache) extraMsgCache = readJSON<Message[]>(KEYS.MSG, []);
  return extraMsgCache;
}
export function saveMessages(): void {
  writeJSON(KEYS.MSG, extraMessages());
}
export function allMessages(): Message[] {
  return [...seedMessages, ...extraMessages()];
}

export function extraReviews(): Review[] {
  if (!extraRevCache) extraRevCache = readJSON<Review[]>(KEYS.REV, []);
  return extraRevCache;
}
export function saveReviews(): void {
  writeJSON(KEYS.REV, extraReviews());
}
export function allReviews(): Review[] {
  return [...seedReviews, ...extraReviews()];
}

export function extraAuditLogs(): AdminAuditLog[] {
  return readJSON<AdminAuditLog[]>(KEYS.AUD, []);
}
export function logAdmin(
  action: string,
  target_type: string,
  target_id: string,
  metadata?: Record<string, unknown>
): void {
  const me = currentSession();
  const logs = extraAuditLogs();
  logs.unshift({
    id: `log-${Date.now()}`,
    admin_user_id: me?.id ?? 'unknown',
    action,
    target_type,
    target_id,
    ...(metadata ? { metadata } : {}),
    created_at: new Date().toISOString(),
  });
  writeJSON(KEYS.AUD, logs.slice(0, 200));
}

export function requireAdminMock(): MockUser {
  const me = currentSession();
  if (!me || me.role !== 'admin') throw new Error('Hanya admin.');
  return me;
}

export function allUsers(): MockUser[] {
  const extras = readJSON<MockUser[]>(KEYS.EXTRA_USERS, []);
  const ov = readJSON<Record<string, Partial<MockUser>>>(KEYS.PROFILE_OV, {});
  const apply = (u: MockUser) => (ov[u.id] ? { ...u, ...ov[u.id] } : u);
  const seen = new Set<string>();
  const out: MockUser[] = [];
  for (const u of [...seedUsers, ...extras]) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    out.push(apply(u));
  }
  return out;
}

export const extraCheckouts = (): Checkout[] => readJSON<Checkout[]>(KEYS.CO, []);
export const extraOrders = (): Order[] => readJSON<Order[]>(KEYS.ORD, []);
export const extraOrderItems = (): OrderItem[] => readJSON<OrderItem[]>(KEYS.OI, []);
export const extraHistory = (): OrderStatusHistory[] =>
  readJSON<OrderStatusHistory[]>(KEYS.HIST, []);
export const returnedSet = (): Set<string> => new Set(readJSON<string[]>(KEYS.RETURNED, []));

export function allOrders(): Order[] {
  const ov = readJSON<Record<string, Partial<Pick<Order, 'status' | 'payment_status'>>>>(
    KEYS.ORD_OV,
    {}
  );
  const apply = (o: Order): Order => (ov[o.id] ? { ...o, ...ov[o.id] } : o);
  return [...extraOrders().map(apply), ...seedOrders.map(apply)].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function resolveVariant(variantId: string) {
  for (const p of allProducts()) {
    const v = p.variants.find((x) => x.id === variantId);
    if (v) {
      const s = allStores().find((x) => x.id === p.store_id) ?? null;
      return { product: p, variant: v, store: s };
    }
  }
  return null;
}

export function detailLine(c: CartLine): CartDetailed {
  const r = resolveVariant(c.variant_id);
  if (!r) {
    return {
      ...c,
      product_id: '',
      product_name: '(varian dihapus)',
      store_id: '',
      store_name: '-',
      variant_label: c.variant_id,
      unit_price: 0,
      line_total: 0,
      stock_quantity: 0,
      purchasable: false,
      block_reason: 'Varian tidak ditemukan.',
    };
  }
  const blocked = !r.variant.is_active
    ? 'Varian nonaktif.'
    : r.product.status !== 'published'
      ? 'Produk disembunyikan.'
      : !r.store || r.store.status !== 'active'
        ? 'Toko nonaktif.'
        : r.variant.stock_quantity <= 0
          ? 'Stok habis.'
          : undefined;

  return {
    ...c,
    product_id: r.product.id,
    product_name: r.product.name,
    store_id: r.product.store_id,
    store_name: r.store?.name ?? '-',
    variant_label: r.variant.label,
    unit_price: r.variant.price,
    line_total: r.variant.price * c.quantity,
    stock_quantity: r.variant.stock_quantity,
    purchasable: !blocked,
    block_reason: blocked,
    image_url: r.product.image_url || undefined,
    delivery_available: r.store?.delivery_available ?? true,
  };
}
