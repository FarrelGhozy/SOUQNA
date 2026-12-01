// Mock-first API client — bentuk mirror docs/api-contract.md.
// Terintegrasi Axios real ke /api/v1 saat VITE_USE_MOCK=false, tanpa ubah komponen UI.
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import categoriesJson from '../mocks/categories.json';
import storesJson from '../mocks/stores.json';
import productsJson from '../mocks/products.json';
import usersJson from '../mocks/users.json';
import vouchersJson from '../mocks/vouchers.json';
import extrasJson from '../mocks/extras.json';
import type { Checkout, AdminAuditLog, AdminStoreItem, Category, Conversation, Message, MockUser, Order, OrderItem, OrderStatus, OrderStatusHistory, Product, ProductVariant, Review, Store, Voucher, WishlistItem } from '../types/index.js';

const nowMs = Date.now();
const resolveDate = (row: { created_at?: string; relative_minutes?: number }): string =>
  row.created_at ?? new Date(nowMs + (row.relative_minutes ?? 0) * 60_000).toISOString();

const categories = categoriesJson as Category[];
const stores = storesJson as Store[];
const products = structuredClone(productsJson) as unknown as Product[];
const users = usersJson as MockUser[];
const vouchers = structuredClone(vouchersJson) as unknown as Voucher[];
const seedCheckouts: Checkout[] = extrasJson.checkouts.map((c) => ({
  id: c.id,
  buyer_id: c.buyer_id,
  checkout_code: c.checkout_code,
  subtotal: c.subtotal,
  discount_total: c.discount_total,
  grand_total: c.grand_total,
  created_at: resolveDate(c),
}));
const seedOrders: Order[] = extrasJson.orders.map((o) => ({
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
const seedOrderItems: OrderItem[] = extrasJson.order_items as OrderItem[];
const wishlist: WishlistItem[] = extrasJson.wishlist.map((w) => ({
  id: w.id,
  user_id: w.user_id,
  product_id: w.product_id,
  created_at: resolveDate(w),
}));
const conversations: Conversation[] = extrasJson.conversations.map((c) => ({
  id: c.id,
  buyer_id: c.buyer_id,
  store_id: c.store_id,
  created_at: resolveDate(c),
}));
const messages: Message[] = extrasJson.messages.map((m) => ({
  id: m.id,
  conversation_id: m.conversation_id,
  sender_id: m.sender_id,
  body: m.body,
  created_at: resolveDate(m),
}));
const reviews: Review[] = extrasJson.reviews.map((r) => ({
  id: r.id,
  order_item_id: r.order_item_id,
  product_id: r.product_id,
  buyer_id: r.buyer_id,
  rating: r.rating,
  review_text: r.review_text,
  created_at: resolveDate(r),
}));
import { delay } from './format.js';
import {
  attachStore, currentSession, storage, updateProfile,
  getAccessToken, getRefreshToken, saveTokens, clearTokens, setSessionUser,
  loginWithEmail, register as registerUser, mockForgotPassword, mockResetPassword,
} from './mock-auth.js';

function getEnv(key: string, fallback: string): string {
  if (typeof process !== 'undefined' && process.env && process.env[key] !== undefined) {
    return process.env[key]!;
  }
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key] !== undefined) {
      // @ts-ignore
      return String(import.meta.env[key]);
    }
  } catch {
    // abaikan
  }
  return fallback;
}

let mockModeOverride: boolean | null = null;
export function setUseMock(useMock: boolean | null) {
  mockModeOverride = useMock;
}
export function isMockActive(): boolean {
  if (mockModeOverride !== null) return mockModeOverride;
  const envVal = getEnv('VITE_USE_MOCK', 'true');
  return envVal !== 'false';
}

export const API_BASE_URL = getEnv('VITE_API_BASE_URL', 'http://localhost:3000/api/v1');

export const http: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: any) => void;
  reject: (error: any) => void;
  config: AxiosRequestConfig;
}> = [];

function processQueue(error: any, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      if (token && prom.config.headers) {
        prom.config.headers.Authorization = `Bearer ${token}`;
      }
      prom.resolve(http(prom.config));
    }
  });
  failedQueue = [];
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject, config: originalRequest });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        isRefreshing = false;
        clearTokens();
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        const newAccess = data.data.access_token;
        const newRefresh = data.data.refresh_token;
        saveTokens(newAccess, newRefresh);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        }
        processQueue(null, newAccess);
        return http(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        clearTokens();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('souqna:auth-changed'));
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function mapUserFromBackend(b: any): MockUser {
  const roles: string[] = Array.isArray(b.roles) ? b.roles : (b.user?.roles ?? []);
  let role: MockUser['role'] = 'buyer';
  if (roles.includes('ADMIN') || roles.includes('admin')) role = 'admin';
  else if (roles.includes('MERCHANT') || roles.includes('merchant') || b.has_store || b.hasStore) role = 'merchant';

  const prof = b.profile ?? b;
  return {
    id: b.id ?? b.user?.id,
    full_name: prof.full_name ?? prof.fullName ?? b.name ?? 'Civitas SOUQNA',
    email: b.email ?? b.user?.email ?? '',
    role,
    hasStore: Boolean(b.has_store ?? b.hasStore ?? (b.store && b.store.status === 'ACTIVE')),
    store_id: b.store_id ?? b.storeId ?? b.store?.id ?? undefined,
    phone: prof.phone ?? undefined,
    default_location: prof.default_location ?? prof.defaultLocation ?? undefined,
    avatar_url: prof.avatar_url ?? prof.avatarUrl ?? undefined,
  };
}

export function mapCategoryFromBackend(c: any): Category {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? undefined,
    is_active: c.is_active ?? c.isActive ?? true,
  };
}

export function mapStoreFromBackend(s: any): Store {
  return {
    id: s.id,
    owner_id: s.owner_id ?? s.ownerId ?? '',
    name: s.name,
    slug: s.slug,
    description: s.description ?? '',
    logo_url: s.logo_url ?? s.logoUrl ?? undefined,
    pickup_location: s.pickup_location ?? s.pickupLocation ?? '',
    delivery_available: Boolean(s.delivery_available ?? s.deliveryAvailable),
    delivery_fee: Number(s.delivery_fee ?? s.deliveryFee ?? 0),
    status: (s.status?.toLowerCase() ?? 'active') as 'active' | 'inactive' | 'suspended',
  };
}

export function mapVariantFromBackend(v: any, productId = ''): ProductVariant {
  const label = v.name ?? v.label ?? 'Standar';
  return {
    id: v.id,
    product_id: v.product_id ?? v.productId ?? productId,
    label,
    options: v.options ?? { varian: label },
    price: Number(v.price),
    stock_quantity: Number(v.stock_quantity ?? v.stockQuantity ?? 0),
    is_active: v.is_active ?? v.isActive ?? true,
  };
}

export function mapProductFromBackend(p: any): Product {
  const prodId = p.id;
  const imgUrl = p.image_url ?? p.imageUrl ?? (Array.isArray(p.images) && p.images.length > 0 ? (p.images[0].image_url ?? p.images[0].imageUrl ?? '') : '');
  return {
    id: p.id,
    store_id: p.store_id ?? p.storeId ?? '',
    category_id: p.category_id ?? p.categoryId ?? '',
    name: p.name,
    slug: p.slug,
    description: p.description ?? '',
    status: (p.status?.toLowerCase() ?? 'published') as 'published' | 'hidden' | 'suspended',
    image_url: imgUrl || '/placeholder.svg',
    created_at: p.created_at ?? p.createdAt ?? new Date().toISOString(),
    variants: Array.isArray(p.variants) ? p.variants.map((v: any) => mapVariantFromBackend(v, prodId)) : [],
  };
}

export function mapOrderFromBackend(o: any): Order {
  const st = (o.status ?? '').toLowerCase();
  let status: OrderStatus = 'pending_merchant_confirmation';
  if (st.includes('pending')) status = 'pending_merchant_confirmation';
  else if (st.includes('accept')) status = 'accepted';
  else if (st.includes('ready')) status = 'ready_for_pickup';
  else if (st.includes('out_for_delivery') || st.includes('deliver')) status = 'out_for_delivery';
  else if (st.includes('received')) status = 'received_by_buyer';
  else if (st.includes('complete')) status = 'completed';
  else if (st.includes('cancel')) status = 'cancelled';
  else if (st.includes('reject')) status = 'rejected';

  const dm = (o.delivery_method ?? o.deliveryMethod ?? '').toLowerCase();
  const delivery_method: FulfillmentMethod = dm.includes('delivery') ? 'merchant_delivery' : 'pickup';

  return {
    id: o.id,
    checkout_id: o.checkout_id ?? o.checkoutId ?? '',
    store_id: o.store_id ?? o.storeId ?? '',
    buyer_id: o.buyer_id ?? o.buyerId ?? '',
    buyer_name_snapshot: o.buyer_name_snapshot ?? o.buyerNameSnapshot ?? 'Pembeli SOUQNA',
    handover_location_snapshot: o.handover_location_snapshot ?? o.handoverLocationSnapshot ?? undefined,
    status,
    payment_method: 'cod',
    payment_status: (o.payment_status ?? o.paymentStatus ?? 'unpaid').toLowerCase() as any,
    delivery_method,
    delivery_fee: Number(o.delivery_fee ?? o.deliveryFee ?? 0),
    subtotal: Number(o.subtotal ?? 0),
    discount_amount: Number(o.discount_amount ?? o.discountAmount ?? 0),
    grand_total: Number(o.grand_total ?? o.grandTotal ?? 0),
    buyer_note: o.buyer_note ?? o.buyerNote ?? undefined,
    created_at: o.created_at ?? o.createdAt ?? new Date().toISOString(),
  };
}

export function mapOrderItemFromBackend(i: any): OrderItem {
  return {
    id: i.id,
    order_id: i.order_id ?? i.orderId ?? '',
    product_id: i.product_id ?? i.productId ?? '',
    product_variant_id: i.product_variant_id ?? i.productVariantId ?? '',
    product_name_snapshot: i.product_name_snapshot ?? i.productNameSnapshot ?? '',
    variant_options_snapshot: i.variant_options_snapshot ?? i.variantOptionsSnapshot ?? '',
    unit_price_snapshot: Number(i.unit_price_snapshot ?? i.unitPriceSnapshot ?? 0),
    quantity: Number(i.quantity ?? 1),
    line_total: Number(i.line_total ?? i.lineTotal ?? 0),
  };
}

export interface AdminStats {
  users: number;
  stores: number;
  activeStores: number;
  products: number;
  publishedProducts: number;
  orders: number;
  ordersByStatus: Record<string, number>;
  revenue: number;
  activeVouchers: number;
  reviews: number;
  conversations: number;
}

export type ProductSort = 'terbaru' | 'termurah' | 'termahal' | 'nama';
export interface ProductQuery {
  q?: string; categoryId?: string; storeId?: string;
  minPrice?: number; maxPrice?: number; sort?: ProductSort;
  page?: number; limit?: number;
}
export interface Paged<T> { data: T[]; total: number; page: number; limit: number }

// Helper simulasi server: harga dihitung dari varian, bukan input komponen.
export const productMinPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));
export const isProductOutOfStock = (p: Product) => p.variants.every((v) => v.stock_quantity === 0);
const activeStoreIds = () => new Set(allStores().filter((s) => s.status === 'active').map((s) => s.id));

const readJSON = <T>(key: string, fallback: T): T => {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
};
const writeJSON = (key: string, v: unknown) => {
  try { storage.setItem(key, JSON.stringify(v)); } catch { /* abaikan */ }
};

// --- Toko merchant dummy: base + extra (localStorage) + override profil ---
const MSTORE_KEY = 'souqna:extra-stores';
const STORE_OV_KEY = 'souqna:store-overrides';
let extraStoreCache: Store[] | null = null;
function extraStores(): Store[] {
  if (!extraStoreCache) extraStoreCache = readJSON<Store[]>(MSTORE_KEY, []);
  return extraStoreCache;
}
function saveExtraStores() { writeJSON(MSTORE_KEY, extraStores()); }
function applyStoreOverrides() {
  const ov = readJSON<Record<string, Partial<Store>>>(STORE_OV_KEY, {});
  for (const s of stores) {
    const o = ov[s.id];
    if (o) Object.assign(s, o);
  }
}
applyStoreOverrides();
function saveStoreOv(s: Store) {
  const ov = readJSON<Record<string, Partial<Store>>>(STORE_OV_KEY, {});
  ov[s.id] = { ...s };
  writeJSON(STORE_OV_KEY, ov);
}
function allStores(): Store[] { return [...stores, ...extraStores()]; }
function persistStore(s: Store) {
  if (stores.some((x) => x.id === s.id)) saveStoreOv(s);
  else saveExtraStores();
}
const slugify = (name: string) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `toko-${Date.now()}`;
function uniqueSlug(base: string): string {
  const taken = new Set(allStores().map((s) => s.slug));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}
function myStore(): Store | null {
  const me = currentSession();
  if (!me) return null;
  return allStores().find((s) => s.owner_id === me.id) ?? null;
}

// --- Produk merchant dummy: base (+override persist) + extra (localStorage) ---
const MPROD_KEY = 'souqna:extra-products';
const PROD_OV_KEY = 'souqna:product-overrides';
let extraProductCache: Product[] | null = null;
function extraProducts(): Product[] {
  if (!extraProductCache) {
    extraProductCache = readJSON<Product[]>(MPROD_KEY, []);
    const ov = readJSON<Record<string, number>>(STOCK_KEY, {});
    for (const p of extraProductCache) {
      for (const v of p.variants) {
        if (typeof ov[v.id] === 'number') v.stock_quantity = ov[v.id];
      }
    }
  }
  return extraProductCache;
}
function saveExtraProducts() { writeJSON(MPROD_KEY, extraProducts()); }
function applyProductOverrides() {
  const ov = readJSON<Record<string, Product>>(PROD_OV_KEY, {});
  for (const p of products) {
    const snap = ov[p.id];
    if (!snap || !Array.isArray(snap.variants)) continue;
    const stocks = new Map(p.variants.map((v) => [v.id, v.stock_quantity]));
    Object.assign(p, { ...snap, id: p.id, store_id: p.store_id });
    for (const v of p.variants) {
      if (stocks.has(v.id)) v.stock_quantity = stocks.get(v.id)!;
    }
  }
}
function saveProdOv(p: Product) {
  const ov = readJSON<Record<string, Product>>(PROD_OV_KEY, {});
  ov[p.id] = JSON.parse(JSON.stringify(p)) as Product;
  writeJSON(PROD_OV_KEY, ov);
}
function allProducts(): Product[] { return [...products, ...extraProducts()]; }
function persistProduct(p: Product) {
  if (products.some((x) => x.id === p.id)) saveProdOv(p);
  else saveExtraProducts();
}
applyProductOverrides();

// --- Wishlist/chat/review dummy: seed + extra (localStorage) ---
const WL_KEY = 'souqna:wishlist';
const WL_DEL_KEY = 'souqna:wishlist-deleted';
const CONV_KEY = 'souqna:extra-conversations';
const MSG_KEY = 'souqna:extra-messages';
const REV_KEY = 'souqna:extra-reviews';

let extraWishlistCache: WishlistItem[] | null = null;
let extraConvCache: Conversation[] | null = null;
let extraMsgCache: Message[] | null = null;
let extraRevCache: Review[] | null = null;
function extraWishlist(): WishlistItem[] {
  if (!extraWishlistCache) extraWishlistCache = readJSON<WishlistItem[]>(WL_KEY, []);
  return extraWishlistCache;
}
function saveWishlist() { writeJSON(WL_KEY, extraWishlist()); }
function allWishlist(): WishlistItem[] {
  const tomb = new Set(readJSON<string[]>(WL_DEL_KEY, []));
  return [...wishlist.filter((w) => !tomb.has(w.id)), ...extraWishlist()];
}
function extraConversations(): Conversation[] {
  if (!extraConvCache) extraConvCache = readJSON<Conversation[]>(CONV_KEY, []);
  return extraConvCache;
}
function saveConversations() { writeJSON(CONV_KEY, extraConversations()); }
function allConversations(): Conversation[] {
  return [...conversations, ...extraConversations()];
}
function extraMessages(): Message[] {
  if (!extraMsgCache) extraMsgCache = readJSON<Message[]>(MSG_KEY, []);
  return extraMsgCache;
}
function saveMessages() { writeJSON(MSG_KEY, extraMessages()); }
function allMessages(): Message[] {
  return [...messages, ...extraMessages()];
}
function extraReviews(): Review[] {
  if (!extraRevCache) extraRevCache = readJSON<Review[]>(REV_KEY, []);
  return extraRevCache;
}
function saveReviews() { writeJSON(REV_KEY, extraReviews()); }
function allReviews(): Review[] {
  return [...reviews, ...extraReviews()];
}
function isParticipant(conv: Conversation, userId: string): boolean {
  if (conv.buyer_id === userId) return true;
  const st = allStores().find((s) => s.id === conv.store_id);
  return !!st && st.owner_id === userId;
}

// --- Admin dummy: users/kategori/moderasi/voucher/audit (web prioritas) ---
const CAT_KEY = 'souqna:extra-categories';
const CAT_OV_KEY = 'souqna:category-overrides';
const VCH_KEY = 'souqna:extra-vouchers';
const VCH_OV_KEY = 'souqna:voucher-overrides';
const AUD_KEY = 'souqna:extra-audit-logs';
const EXTRA_USERS_KEY = 'souqna:extra-users';
const PROFILE_OV_KEY = 'souqna:profile-overrides';

function requireAdmin(): MockUser {
  const me = currentSession();
  if (!me || me.role !== 'admin') throw new Error('Hanya admin.');
  return me;
}
let extraCatCache: Category[] | null = null;
let extraVchCache: Voucher[] | null = null;
function extraCategories(): Category[] {
  if (!extraCatCache) extraCatCache = readJSON<Category[]>(CAT_KEY, []);
  return extraCatCache;
}
function saveCategories() { writeJSON(CAT_KEY, extraCategories()); }
function applyCategoryOverrides(list: Category[]): Category[] {
  const ov = readJSON<Record<string, Category>>(CAT_OV_KEY, {});
  return list.map((c) => (ov[c.id] ? { ...c, ...ov[c.id], id: c.id } : c));
}
function allCategories(): Category[] {
  return applyCategoryOverrides([...categories, ...extraCategories()]);
}
function saveCategoryOv(c: Category) {
  const ov = readJSON<Record<string, Category>>(CAT_OV_KEY, {});
  ov[c.id] = { ...c };
  writeJSON(CAT_OV_KEY, ov);
}
function persistCategory(c: Category) {
  if (categories.some((x) => x.id === c.id)) saveCategoryOv(c);
  else saveCategories();
}
function extraVouchers(): Voucher[] {
  if (!extraVchCache) extraVchCache = readJSON<Voucher[]>(VCH_KEY, []);
  return extraVchCache;
}
function saveVouchers() { writeJSON(VCH_KEY, extraVouchers()); }
function allVouchers(): Voucher[] {
  const ov = readJSON<Record<string, Voucher>>(VCH_OV_KEY, {});
  return [
    ...vouchers.map((v) => (ov[v.id] ? { ...v, ...ov[v.id], id: v.id } : v)),
    ...extraVouchers(),
  ];
}
function persistVoucher(v: Voucher) {
  if (vouchers.some((x) => x.id === v.id)) {
    const ov = readJSON<Record<string, Voucher>>(VCH_OV_KEY, {});
    ov[v.id] = { ...v };
    writeJSON(VCH_OV_KEY, ov);
  } else saveVouchers();
}
function extraAuditLogs(): AdminAuditLog[] {
  return readJSON<AdminAuditLog[]>(AUD_KEY, []);
}
function logAdmin(action: string, target_type: string, target_id: string, metadata?: Record<string, unknown>) {
  const me = currentSession();
  const logs = extraAuditLogs();
  logs.unshift({
    id: `log-${Date.now()}`, admin_user_id: me?.id ?? 'unknown',
    action, target_type, target_id, ...(metadata ? { metadata } : {}),
    created_at: new Date().toISOString(),
  });
  writeJSON(AUD_KEY, logs.slice(0, 200));
}
function allUsers(): MockUser[] {
  const extras = readJSON<MockUser[]>(EXTRA_USERS_KEY, []);
  const ov = readJSON<Record<string, Partial<MockUser>>>(PROFILE_OV_KEY, {});
  const apply = (u: MockUser) => (ov[u.id] ? { ...u, ...ov[u.id] } : u);
  const seen = new Set<string>();
  const out: MockUser[] = [];
  for (const u of [...users, ...extras]) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    out.push(apply(u));
  }
  return out;
}

// --- Stok dummy: override persist agar pengurangan stok selamat reload ---
const STOCK_KEY = 'souqna:stock-overrides';
function applyStockOverrides() {
  const ov = readJSON<Record<string, number>>(STOCK_KEY, {});
  if (Object.keys(ov).length === 0) return;
  for (const p of products) {
    for (const v of p.variants) {
      if (typeof ov[v.id] === 'number') v.stock_quantity = ov[v.id];
    }
  }
}
applyStockOverrides();
function persistStock() {
  const ov: Record<string, number> = {};
  for (const p of products) for (const v of p.variants) ov[v.id] = v.stock_quantity;
  writeJSON(STOCK_KEY, ov);
}

// --- Order/checkout dummy buatan checkout: persist antar reload ---
const CO_KEY = 'souqna:extra-checkouts';
const ORD_KEY = 'souqna:extra-orders';
const OI_KEY = 'souqna:extra-order-items';
const extraCheckouts = (): Checkout[] => readJSON<Checkout[]>(CO_KEY, []);
const extraOrders = (): Order[] => readJSON<Order[]>(ORD_KEY, []);
const extraOrderItems = (): OrderItem[] => readJSON<OrderItem[]>(OI_KEY, []);

// --- Cart ---
export interface CartLine { id: string; variant_id: string; quantity: number }
const seedCart: CartLine[] = extrasJson.initial_cart.map((c) => ({
  id: c.id,
  variant_id: c.product_variant_id,
  quantity: c.quantity,
}));
export function notifyCartChange() {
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
  const initial = (me && me.id === 'user-buyer-1') ? (legacy ?? seedCart) : [];
  writeJSON(key, initial);
  return [...initial];
}
function saveCart(c: CartLine[]) {
  writeJSON(cartKey(), c);
  notifyCartChange();
}

function resolveVariant(variantId: string) {
  for (const p of allProducts()) {
    const v = p.variants.find((x) => x.id === variantId);
    if (v) {
      const s = allStores().find((x) => x.id === p.store_id) ?? null;
      return { product: p, variant: v, store: s };
    }
  }
  return null;
}

export interface CartDetailed extends CartLine {
  product_id: string; product_name: string; store_id: string; store_name: string;
  variant_label: string; unit_price: number; line_total: number;
  stock_quantity: number; purchasable: boolean; block_reason?: string;
  image_url?: string;
  delivery_available?: boolean;
}
function detailLine(c: CartLine): CartDetailed {
  const r = resolveVariant(c.variant_id);
  if (!r) {
    return {
      ...c, product_id: '', product_name: '(varian dihapus)', store_id: '', store_name: '-',
      variant_label: c.variant_id, unit_price: 0, line_total: 0,
      stock_quantity: 0, purchasable: false, block_reason: 'Varian tidak ditemukan.',
    };
  }
  const blocked =
    !r.variant.is_active ? 'Varian nonaktif.' :
    r.product.status !== 'published' ? 'Produk disembunyikan.' :
    !r.store || r.store.status !== 'active' ? 'Toko nonaktif.' :
    r.variant.stock_quantity <= 0 ? 'Stok habis.' : undefined;
  return {
    ...c, product_id: r.product.id, product_name: r.product.name,
    store_id: r.product.store_id, store_name: r.store?.name ?? '-',
    variant_label: r.variant.label, unit_price: r.variant.price,
    line_total: r.variant.price * c.quantity,
    stock_quantity: r.variant.stock_quantity,
    purchasable: !blocked, block_reason: blocked,
    image_url: r.product.image_url || undefined,
    delivery_available: r.store?.delivery_available ?? true,
  };
}

// --- Checkout (simulasi server: hitung ulang, atomik) ---
export type FulfillmentMethod = 'pickup' | 'merchant_delivery';
export interface FulfillmentInput { method: FulfillmentMethod; location?: string }
export interface CheckoutInput {
  items: { variant_id: string; quantity: number }[];
  fulfillment: Record<string, FulfillmentInput>;
  voucher_code?: string;
  buyer_note?: string;
}
export interface StoreBreakdown {
  store_id: string; store_name: string; subtotal: number;
  discount_amount: number; delivery_fee: number; delivery_method: FulfillmentMethod;
  grand_total: number; lines: CartDetailed[];
}
export interface CheckoutPreview {
  perStore: StoreBreakdown[]; subtotal: number; discount_total: number;
  delivery_total: number; grand_total: number; voucher_code?: string;
}
export interface CheckoutResult { checkout: Checkout; orders: Order[]; items: OrderItem[] }

const round100 = (val: number) => Math.round(val / 100) * 100;

function voucherAmount(code: string, subtotal: number): { ok: true; amount: number } | { ok: false; reason: string } {
  const v = allVouchers().find((x) => x.code === code.toUpperCase() && x.is_active);
  if (!v) return { ok: false, reason: 'Voucher tidak ditemukan / nonaktif' };
  const t = Date.now();
  if (new Date(v.starts_at).getTime() > t || new Date(v.ends_at).getTime() < t)
    return { ok: false, reason: 'Voucher kedaluwarsa' };
  if (v.usage_limit != null && (v.used_count ?? 0) >= v.usage_limit)
    return { ok: false, reason: 'Kuota penggunaan voucher telah habis' };
  if (subtotal < v.minimum_subtotal) return { ok: false, reason: `Min. belanja ${v.minimum_subtotal}` };
  const raw = v.discount_type === 'fixed_amount'
    ? v.discount_value
    : Math.min((subtotal * v.discount_value) / 100, v.maximum_discount ?? Infinity);
  return { ok: true, amount: Math.min(subtotal, round100(raw)) };
}

/** Validasi + hitung preview. Murni (tanpa mutasi) — dipakai UI sebelum submit. */
export function previewCheckout(input: CheckoutInput): CheckoutPreview {
  const errors: string[] = [];
  const lines: CartDetailed[] = input.items.map((it, i) =>
    detailLine({ id: `in-${i}`, variant_id: it.variant_id, quantity: it.quantity }));

  for (const l of lines) {
    if (!l.product_id) { errors.push(`Varian ${l.variant_id} tidak ditemukan.`); continue; }
    if (l.block_reason) errors.push(`${l.product_name} (${l.variant_label}): ${l.block_reason}`);
    else if (l.quantity < 1) errors.push(`${l.product_name}: qty minimal 1.`);
    else if (l.quantity > l.stock_quantity) errors.push(`${l.product_name} (${l.variant_label}): sisa ${l.stock_quantity}.`);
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
    if (!f) { errors.push(`Pilih pickup/diantar untuk toko ${(st?.name ?? sid)}.`); continue; }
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

  // Alokasi diskon proporsional per toko (pembulatan pecahan tunai COD ke ratusan rupiah terdekat).
  const sids = [...byStore.keys()];
  const round100 = (val: number) => Math.round(val / 100) * 100;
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
      // Toko terakhir menyerap sisa alokasi agar total tepat sama dengan discountTotal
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

// --- Order + transisi COD (simulasi server: hanya transisi legal) ---
export type OrderAction =
  | 'cancel' | 'accept' | 'reject' | 'ready-for-pickup'
  | 'out-for-delivery' | 'confirm-received' | 'mark-paid';

const ORD_OV_KEY = 'souqna:order-overrides';
const HIST_KEY = 'souqna:extra-history';
const RETURNED_KEY = 'souqna:stock-returned';
const dayAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

const seedHistory: OrderStatusHistory[] = [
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

function orderOverrides(): Record<string, Partial<Pick<Order, 'status' | 'payment_status'>>> {
  return readJSON<Record<string, Partial<Pick<Order, 'status' | 'payment_status'>>>>(ORD_OV_KEY, {});
}
function extraHistory(): OrderStatusHistory[] {
  return readJSON<OrderStatusHistory[]>(HIST_KEY, []);
}
function returnedSet(): Set<string> {
  return new Set(readJSON<string[]>(RETURNED_KEY, []));
}

function allOrders(): Order[] {
  const ov = orderOverrides();
  const apply = (o: Order): Order => (ov[o.id] ? { ...o, ...ov[o.id] } : o);
  return [...extraOrders().map(apply), ...seedOrders.map(apply)]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

function findOrder(id: string): Order | null {
  return allOrders().find((o) => o.id === id) ?? null;
}

function persistOrder(o: Order) {
  const ov = orderOverrides();
  ov[o.id] = { status: o.status, payment_status: o.payment_status };
  writeJSON(ORD_OV_KEY, ov);
  const extras = extraOrders();
  const i = extras.findIndex((x) => x.id === o.id);
  if (i >= 0) {
    extras[i] = { ...o };
    writeJSON(ORD_KEY, extras);
  }
}

function pushHistory(orderId: string, from: string, to: Order['status'], note?: string) {
  const me = currentSession();
  const h: OrderStatusHistory = {
    id: `h-${Date.now()}`, order_id: orderId, from_status: from, to_status: to,
    changed_by: me?.id ?? 'system', note, created_at: new Date().toISOString(),
  };
  writeJSON(HIST_KEY, [...extraHistory(), h]);
}

/** Kembalikan stok tepat sekali (idempotent) saat cancel/reject. */
function returnStockOnce(o: Order) {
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
  writeJSON(RETURNED_KEY, [...done]);
}

const TERMINAL: Order['status'][] = ['completed', 'rejected', 'cancelled'];

/** Terapkan transisi legal; lempar Error jelas bila ilegal. */
function applyTransition(orderId: string, action: OrderAction): Order {
  const me = currentSession();
  if (!me) throw new Error('Wajib login.');
  const o = findOrder(orderId);
  if (!o) throw new Error('Pesanan tidak ditemukan.');
  const store = allStores().find((s) => s.id === o.store_id);
  const isBuyer = o.buyer_id === me.id;
  const isMerchant = store?.owner_id === me.id;
  const from = o.status;

  const needBuyer = () => { if (!isBuyer) throw new Error('Hanya pembeli pemilik pesanan.'); };
  const needMerchant = () => { if (!isMerchant) throw new Error('Hanya merchant pemilik toko.'); };

  switch (action) {
    case 'cancel': {
      needBuyer();
      if (from !== 'pending_merchant_confirmation') throw new Error('Batal hanya saat menunggu konfirmasi merchant.');
      o.status = 'cancelled';
      returnStockOnce(o);
      break;
    }
    case 'accept': {
      needMerchant();
      if (from !== 'pending_merchant_confirmation') throw new Error('Terima hanya saat menunggu konfirmasi.');
      o.status = 'accepted';
      break;
    }
    case 'reject': {
      needMerchant();
      if (from !== 'pending_merchant_confirmation') throw new Error('Tolak hanya saat menunggu konfirmasi.');
      o.status = 'rejected';
      returnStockOnce(o);
      break;
    }
    case 'ready-for-pickup': {
      needMerchant();
      if (from !== 'accepted') throw new Error('Siap-ambil hanya dari status accepted.');
      if (o.delivery_method !== 'pickup') throw new Error('Pesanan antar pakai out-for-delivery.');
      o.status = 'ready_for_pickup';
      break;
    }
    case 'out-for-delivery': {
      needMerchant();
      if (from !== 'accepted') throw new Error('Antar hanya dari status accepted.');
      if (o.delivery_method !== 'merchant_delivery') throw new Error('Pesanan ambil-sendiri pakai ready-for-pickup.');
      o.status = 'out_for_delivery';
      break;
    }
    case 'confirm-received': {
      needBuyer();
      if (from !== 'ready_for_pickup' && from !== 'out_for_delivery')
        throw new Error('Konfirmasi terima hanya setelah barang siap/diantar.');
      o.status = o.payment_status === 'paid' ? 'completed' : 'received_by_buyer';
      break;
    }
    case 'mark-paid': {
      needMerchant();
      if (o.payment_status === 'paid') throw new Error('Sudah lunas.');
      if (TERMINAL.includes(from)) throw new Error('Pesanan sudah final.');
      o.payment_status = 'paid';
      if (from === 'received_by_buyer') o.status = 'completed';
      break;
    }
  }

  persistOrder(o);
  pushHistory(orderId, from, o.status,
    action === 'mark-paid' ? 'Tunai diterima merchant.' : undefined);
  return o;
}

export const api = {
  async login(email: string, password = 'password123'): Promise<MockUser> {
    if (!isMockActive()) {
      const { data } = await http.post('/auth/login', { email, password });
      const user = mapUserFromBackend(data.data.user);
      setSessionUser(user, {
        accessToken: data.data.access_token,
        refreshToken: data.data.refresh_token,
      });
      return user;
    }
    return loginWithEmail(email, password);
  },

  async register(name: string, email: string, password = 'password123'): Promise<MockUser> {
    if (!isMockActive()) {
      const { data } = await http.post('/auth/register', { full_name: name, email, password });
      const user = mapUserFromBackend(data.data.user);
      setSessionUser(user, {
        accessToken: data.data.access_token,
        refreshToken: data.data.refresh_token,
      });
      return user;
    }
    return registerUser(name, email, password);
  },

  async loginWithGoogle(idToken: string): Promise<MockUser> {
    if (!isMockActive()) {
      const { data } = await http.post('/auth/google', { id_token: idToken });
      const user = mapUserFromBackend(data.data.user);
      setSessionUser(user, {
        accessToken: data.data.access_token,
        refreshToken: data.data.refresh_token,
      });
      return user;
    }
    await delay(40);
    return loginWithEmail('google.civitas@kampus.ac.id', 'password123');
  },

  async forgotPassword(email: string): Promise<{ ok: boolean; message: string; debug_token?: string }> {
    if (!isMockActive()) {
      const { data } = await http.post('/auth/forgot-password', { email });
      return { ok: true, message: data.message || 'Tautan pemulihan kata sandi telah dikirimkan.' };
    }
    await delay(40);
    return mockForgotPassword(email);
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    if (!isMockActive()) {
      const { data } = await http.post('/auth/reset-password', { token, new_password: newPassword });
      return { ok: true, message: data.message || 'Kata sandi berhasil diatur ulang.' };
    }
    await delay(40);
    return mockResetPassword(token, newPassword);
  },

  async getCategories(): Promise<Category[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/categories');
      return (data.data || []).map(mapCategoryFromBackend);
    }
    await delay();
    return allCategories().filter((c) => c.is_active);
  },

  async getStores(): Promise<Store[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/stores');
      return (data.data || []).map(mapStoreFromBackend);
    }
    await delay();
    return allStores().filter((s) => s.status === 'active');
  },

  async getProducts(params: ProductQuery = {}): Promise<Paged<Product>> {
    if (!isMockActive()) {
      let sortParam = 'created_desc';
      if (params.sort === 'termurah') sortParam = 'price_asc';
      else if (params.sort === 'termahal') sortParam = 'price_desc';
      else if (params.sort === 'nama') sortParam = 'name_asc';
      else if (params.sort === 'terbaru') sortParam = 'created_desc';

      const qs: Record<string, any> = {
        sort: sortParam,
        page: params.page ?? 1,
        limit: params.limit ?? 12,
      };
      if (params.q) qs.q = params.q;
      if (params.categoryId) qs.category_id = params.categoryId;
      if (params.storeId) qs.store_id = params.storeId;
      if (params.minPrice != null) qs.min_price = params.minPrice;
      if (params.maxPrice != null) qs.max_price = params.maxPrice;

      const { data } = await http.get('/products', { params: qs });
      const items = (data.data || []).map(mapProductFromBackend);
      const meta = data.meta || {};
      return {
        data: items,
        total: meta.total_items ?? items.length,
        page: meta.page ?? 1,
        limit: meta.limit ?? 12,
      };
    }
    await delay();
    const active = activeStoreIds();
    let list = allProducts().filter((p) => {
      if (p.status !== 'published') return false;
      if (!active.has(p.store_id)) return false; // toko nonaktif tidak tampil di katalog
      if (params.categoryId && p.category_id !== params.categoryId) return false;
      if (params.storeId && p.store_id !== params.storeId) return false;
      if (params.q) {
        const q = params.q.toLowerCase();
        const hay = `${p.name} ${p.description} ${p.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const minP = params.minPrice != null ? Math.max(0, params.minPrice) : null;
      const maxP = params.maxPrice != null ? Math.max(0, params.maxPrice) : null;
      if (minP != null || maxP != null) {
        const matches = p.variants.some((v) => {
          if (!v.is_active) return false;
          if (minP != null && v.price < minP) return false;
          if (maxP != null && v.price > maxP) return false;
          return true;
        });
        if (!matches) return false;
      }
      return true;
    });

    const sort = params.sort ?? 'terbaru';
    list = [...list].sort((a, b) => {
      if (sort === 'termurah') return productMinPrice(a) - productMinPrice(b);
      if (sort === 'termahal') return productMinPrice(b) - productMinPrice(a);
      if (sort === 'nama') return a.name.localeCompare(b.name, 'id');
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const limit = Math.min(Math.max(params.limit ?? 12, 1), 50);
    const page = Math.max(params.page ?? 1, 1);
    const total = list.length;
    const data = list.slice((page - 1) * limit, page * limit);
    return { data, total, page, limit };
  },

  async getProduct(id: string) {
    if (!isMockActive()) {
      try {
        const { data } = await http.get(`/products/${id}`);
        return data.data ? mapProductFromBackend(data.data) : null;
      } catch {
        return null;
      }
    }
    await delay();
    const p = allProducts().find((item) => item.id === id);
    if (!p) return null;
    const store = allStores().find((s) => s.id === p.store_id);
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === store?.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && (p.status !== 'published' || !store || store.status !== 'active')) {
      return null;
    }
    return p;
  },

  async getStore(id: string) {
    if (!isMockActive()) {
      try {
        const { data } = await http.get(`/stores/${id}`);
        return data.data ? mapStoreFromBackend(data.data) : null;
      } catch {
        return null;
      }
    }
    await delay();
    const s = allStores().find((item) => item.id === id);
    if (!s) return null;
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === s.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && s.status !== 'active') {
      return null;
    }
    return s;
  },

  async getStoreProducts(storeId: string) {
    if (!isMockActive()) {
      const { data } = await http.get(`/stores/${storeId}/products`);
      return (data.data || []).map(mapProductFromBackend);
    }
    await delay();
    const store = allStores().find((s) => s.id === storeId);
    const me = currentSession();
    const isOwnerOrAdmin = me?.id === store?.owner_id || me?.role === 'admin';
    if (!isOwnerOrAdmin && (!store || store.status !== 'active')) {
      return [];
    }
    return allProducts().filter((p) => p.store_id === storeId && (isOwnerOrAdmin || p.status === 'published'));
  },

  async getMe() {
    if (!isMockActive()) {
      try {
        const { data } = await http.get('/me');
        if (data.data) {
          const user = mapUserFromBackend(data.data);
          setSessionUser(user);
          return user;
        }
        return null;
      } catch {
        return null;
      }
    }
    await delay(30);
    return currentSession();
  },

  async updateMe(patch: { full_name?: string; phone?: string; default_location?: string; avatar_url?: string }) {
    if (!isMockActive()) {
      const { data } = await http.patch('/me', patch);
      const user = mapUserFromBackend(data.data);
      setSessionUser(user);
      return user;
    }
    await delay(40);
    return updateProfile(patch);
  },

  // --- Cart (multi-toko, persist) ---
  async getCart(): Promise<CartLine[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/cart');
      const lines: CartLine[] = [];
      for (const s of data.data?.stores || []) {
        for (const it of s.items || []) {
          lines.push({
            id: it.id,
            variant_id: it.variant_id || it.product_variant_id,
            quantity: Number(it.quantity),
          });
        }
      }
      return lines;
    }
    await delay();
    return loadCart();
  },

  async getCartDetailed(): Promise<CartDetailed[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/cart');
      const detailed: CartDetailed[] = [];
      for (const s of data.data?.stores || []) {
        const storeId = s.store?.id || s.store_id || '';
        const storeName = s.store?.name || s.store_name || '';
        const deliveryAvailable = s.store?.delivery_available ?? true;
        for (const it of s.items || []) {
          const unitPrice = Number(it.price ?? it.unit_price ?? 0);
          const quantity = Number(it.quantity);
          const stock = Number(it.stock_quantity ?? it.stockQuantity ?? 99);
          const purchasable = stock >= quantity && stock > 0;
          detailed.push({
            id: it.id,
            variant_id: it.variant_id || it.product_variant_id,
            quantity,
            product_id: it.product_id || it.product?.id || '',
            product_name: it.product_name || it.product?.name || '',
            store_id: storeId,
            store_name: storeName,
            variant_label: it.variant_label || it.variant?.name || 'Default',
            unit_price: unitPrice,
            line_total: Number(it.line_total ?? unitPrice * quantity),
            stock_quantity: stock,
            purchasable,
            block_reason: purchasable ? undefined : (stock <= 0 ? 'Stok habis' : `Sisa stok ${stock}`),
            delivery_available: deliveryAvailable,
          });
        }
      }
      return detailed;
    }
    await delay();
    return loadCart().map(detailLine);
  },

  async addToCart(variantId: string, quantity = 1) {
    if (!isMockActive()) {
      await http.post('/cart/items', {
        product_variant_id: variantId,
        quantity,
      });
      notifyCartChange();
      return this.getCart();
    }
    await delay(30);
    const r = resolveVariant(variantId);
    if (!r) throw new Error('Varian tidak ditemukan.');
    if (!r.variant.is_active) throw new Error('Varian produk ini sedang dinonaktifkan.');
    if (r.product.status !== 'published') throw new Error('Produk disembunyikan.');
    if (!r.store || r.store.status !== 'active') throw new Error('Toko nonaktif — tidak bisa checkout.');
    if (r.variant.stock_quantity <= 0) throw new Error('Stok habis.');
    if (quantity < 1) throw new Error('Qty minimal 1.');
    const cart = loadCart();
    const ex = cart.find((c) => c.variant_id === variantId);
    const want = (ex?.quantity ?? 0) + quantity;
    if (want > r.variant.stock_quantity) throw new Error(`Sisa stok ${r.variant.stock_quantity}.`);
    if (ex) ex.quantity = want;
    else cart.push({ id: `cart-${Date.now()}`, variant_id: variantId, quantity });
    saveCart(cart);
    return cart;
  },

  async updateCartItemQty(id: string, quantity: number) {
    if (!isMockActive()) {
      if (quantity <= 0) {
        await http.delete(`/cart/items/${id}`);
      } else {
        await http.patch(`/cart/items/${id}`, { quantity });
      }
      notifyCartChange();
      return this.getCart();
    }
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
    if (r && quantity > r.variant.stock_quantity) throw new Error(`Sisa stok ${r.variant.stock_quantity}.`);
    it.quantity = quantity;
    saveCart(cart);
    return cart;
  },

  async removeCartItem(id: string) {
    if (!isMockActive()) {
      await http.delete(`/cart/items/${id}`);
      notifyCartChange();
      return this.getCart();
    }
    await delay(30);
    const next = loadCart().filter((c) => c.id !== id);
    saveCart(next);
    return next;
  },

  async clearCart() {
    if (!isMockActive()) {
      const cart = await this.getCart();
      for (const it of cart) {
        await http.delete(`/cart/items/${it.id}`).catch(() => {});
      }
      notifyCartChange();
      return [];
    }
    await delay(20);
    saveCart([]);
    return [];
  },

  // --- Checkout ---
  async validateCheckout(input: CheckoutInput): Promise<CheckoutPreview> {
    if (!isMockActive()) {
      const fulfillment_options: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {};
      for (const [sId, f] of Object.entries(input.fulfillment)) {
        fulfillment_options[sId] = f.method === 'merchant_delivery' ? 'MERCHANT_DELIVERY' : 'PICKUP';
      }
      const { data } = await http.post('/checkout/preview', {
        fulfillment_options,
        voucher_code: input.voucher_code || undefined,
      });
      const d = data.data;
      const storesRaw = d.stores || d.per_store || [];
      const perStore: StoreBreakdown[] = storesRaw.map((ps: any) => ({
        store_id: ps.store_id || ps.store?.id || '',
        lines: (ps.items || []).map((it: any) => ({
          id: it.id || it.variant_id,
          variant_id: it.variant_id || it.product_variant_id,
          quantity: it.quantity,
          product_id: it.product_id || it.product?.id || '',
          product_name: it.product_name || it.product?.name || '',
          store_id: ps.store_id || ps.store?.id || '',
          store_name: ps.store_name || ps.store?.name || '',
          variant_label: it.variant_label || it.variant?.name || 'Default',
          unit_price: Number(it.price ?? it.unit_price ?? 0),
          line_total: Number(it.line_total ?? 0),
          stock_quantity: Number(it.stock_quantity ?? it.variant?.stock_quantity ?? 99),
          purchasable: true,
        })),
        delivery_method: (((ps.fulfillment_option || ps.delivery_method) === 'MERCHANT_DELIVERY') ? 'merchant_delivery' : 'pickup') as FulfillmentMethod,
        delivery_fee: Number(ps.delivery_fee ?? 0),
        subtotal: Number(ps.store_subtotal ?? ps.subtotal ?? 0),
        discount_amount: Number(ps.discount_amount ?? ps.discount ?? 0),
        grand_total: Number(ps.grand_total ?? ps.total ?? 0),
      }));

      return {
        perStore,
        subtotal: Number(d.subtotal ?? 0),
        discount_total: Number(d.discount_total ?? 0),
        delivery_total: Number(d.delivery_fee_total ?? d.delivery_total ?? 0),
        grand_total: Number(d.grand_total ?? 0),
        voucher_code: d.voucher?.code,
      };
    }
    await delay(50);
    return previewCheckout(input);
  },

  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    if (!isMockActive()) {
      const fulfillment_options: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {};
      const handover_locations: Record<string, string> = {};
      for (const [sId, f] of Object.entries(input.fulfillment)) {
        fulfillment_options[sId] = f.method === 'merchant_delivery' ? 'MERCHANT_DELIVERY' : 'PICKUP';
        handover_locations[sId] = f.location?.trim() || (f.method === 'pickup' ? 'Ambil di Gerai Toko' : 'Area Kampus UNIDA Gontor');
      }
      const locs = Object.values(input.fulfillment)
        .map((f) => f.location?.trim())
        .filter(Boolean);
      const handoverLocation = locs.join(' · ') || 'Area Kampus UNIDA Gontor';

      const { data } = await http.post('/checkout', {
        fulfillment_options,
        handover_location: handoverLocation,
        handover_locations,
        buyer_note: input.buyer_note || undefined,
        voucher_code: input.voucher_code || undefined,
      });

      const d = data.data;
      const checkoutId = d.checkout?.id || d.checkout_id;
      const checkoutCode = d.checkout?.checkout_code || d.checkout_code;
      const me = currentSession();

      const checkout: Checkout = {
        id: checkoutId,
        buyer_id: d.checkout?.buyer_id || me?.id || '',
        checkout_code: checkoutCode,
        subtotal: Number(d.checkout?.subtotal ?? d.grand_total ?? 0),
        discount_total: Number(d.checkout?.discount_total ?? 0),
        grand_total: Number(d.checkout?.grand_total ?? d.grand_total ?? 0),
        created_at: d.checkout?.created_at || new Date().toISOString(),
      };
      const orders: Order[] = (d.orders || []).map((o: any) => {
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
      const items: OrderItem[] = (d.orders || []).flatMap((o: any) =>
        (o.items || []).map(mapOrderItemFromBackend)
      );

      notifyCartChange();
      return { checkout, orders, items };
    }
    await delay(80);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk checkout.');
    // Hitung + validasi dulu (tanpa mutasi). Gagal → atomik, tanpa order/stok berubah.
    const prev = previewCheckout(input);

    // Mutasi: kurangi stok.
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
      id: `co-${Date.now()}`, buyer_id: me.id,
      checkout_code: checkoutCode,
      subtotal: prev.subtotal, discount_total: prev.discount_total,
      grand_total: prev.grand_total, created_at: new Date().toISOString(),
    };
    const orders: Order[] = prev.perStore.map((ps, i) => ({
      id: `ord-${Date.now()}-${i}`, checkout_id: checkout.id, store_id: ps.store_id, buyer_id: me.id,
      buyer_name_snapshot: me.full_name,
      handover_location_snapshot: input.fulfillment[ps.store_id]?.location || undefined,
      status: 'pending_merchant_confirmation', payment_method: 'cod', payment_status: 'unpaid',
      delivery_method: ps.delivery_method, delivery_fee: ps.delivery_fee,
      subtotal: ps.subtotal, discount_amount: ps.discount_amount, grand_total: ps.grand_total,
      buyer_note: input.fulfillment[ps.store_id].method === 'merchant_delivery'
        ? [input.fulfillment[ps.store_id].location, input.buyer_note].filter(Boolean).join(' · ')
        : input.buyer_note,
      created_at: new Date().toISOString(),
    }));
    const items: OrderItem[] = prev.perStore.flatMap((ps, i) =>
      ps.lines.map((l, j) => ({
        id: `oi-${Date.now()}-${i}-${j}`, order_id: orders[i].id,
        product_id: l.product_id, product_variant_id: l.variant_id,
        product_name_snapshot: l.product_name,
        variant_options_snapshot: l.variant_label,
        unit_price_snapshot: l.unit_price, quantity: l.quantity, line_total: l.line_total,
      })));

    writeJSON(CO_KEY, [...extraCheckouts(), checkout]);
    writeJSON(ORD_KEY, [...extraOrders(), ...orders]);
    writeJSON(OI_KEY, [...extraOrderItems(), ...items]);
    saveCart([]);
    for (const o of orders) pushHistory(o.id, 'created', 'pending_merchant_confirmation', 'Checkout dibuat.');

    return { checkout, orders, items };
  },
  async getCheckout(id: string) {
    if (!isMockActive()) {
      try {
        const { data } = await http.get(`/checkouts/${id}`);
        const d = data.data;
        return {
          checkout: d.checkout
            ? ({
                id: d.checkout.id,
                buyer_id: d.checkout.buyer_id,
                checkout_code: d.checkout.checkout_code,
                subtotal: Number(d.checkout.subtotal),
                discount_total: Number(d.checkout.discount_total),
                grand_total: Number(d.checkout.grand_total),
                created_at: d.checkout.created_at,
              } as Checkout)
            : null,
          orders: (d.orders || []).map(mapOrderFromBackend),
        };
      } catch (err: any) {
        if (err.response?.status === 403) {
          throw new Error('Akses ditolak: checkout ini bukan milik Anda.');
        }
        return { checkout: null, orders: [] };
      }
    }
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk melihat informasi checkout.');
    const all = [...seedCheckouts, ...extraCheckouts()];
    const co = all.find((c) => c.id === id) ?? null;
    if (!co) return { checkout: null, orders: [] as Order[] };
    if (me.role !== 'admin' && co.buyer_id !== me.id) {
      throw new Error('Akses ditolak: checkout ini bukan milik Anda.');
    }
    const allO = [...seedOrders, ...extraOrders()];
    return { checkout: co, orders: allO.filter((o) => o.checkout_id === id) };
  },

  async getOrders(): Promise<Order[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/orders');
      return (data.data || []).map(mapOrderFromBackend);
    }
    await delay();
    const me = currentSession();
    if (!me) return [];
    if (me.role === 'admin') return allOrders();
    return allOrders().filter((o) => o.buyer_id === me.id);
  },
  async getOrder(id: string): Promise<{ order: Order | null; items: OrderItem[] }> {
    if (!isMockActive()) {
      try {
        const { data } = await http.get(`/orders/${id}`);
        const ord = mapOrderFromBackend(data.data);
        const items = (data.data.items || []).map(mapOrderItemFromBackend);
        return { order: ord, items };
      } catch (err: any) {
        if (err.response?.status === 403) {
          throw new Error('Akses ditolak: pesanan ini bukan milik Anda.');
        }
        return { order: null, items: [] };
      }
    }
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk melihat rincian pesanan.');
    const ord = findOrder(id);
    if (!ord) return { order: null, items: [] as OrderItem[] };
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
  async getMerchantOrders(): Promise<Order[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/merchant/orders');
      return (data.data || []).map(mapOrderFromBackend);
    }
    await delay();
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const mine = allStores().filter((s) => s.owner_id === me.id).map((s) => s.id);
    return allOrders().filter((o) => mine.includes(o.store_id));
  },
  async getOrderHistory(orderId: string): Promise<OrderStatusHistory[]> {
    if (!isMockActive()) {
      const { data } = await http.get(`/orders/${orderId}`);
      return (data.data.statusHistory || []).map((h: any) => ({
        id: h.id,
        order_id: h.orderId ?? orderId,
        from_status: (h.fromStatus ?? '').toLowerCase(),
        to_status: (h.toStatus ?? '').toLowerCase(),
        note: h.note ?? undefined,
        created_at: h.createdAt ?? new Date().toISOString(),
      }));
    }
    await delay(30);
    return [...seedHistory, ...extraHistory()].filter((h) => h.order_id === orderId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  },
  async transitionOrder(orderId: string, action: OrderAction): Promise<Order> {
    if (!isMockActive()) {
      if (action === 'cancel') {
        await http.post(`/orders/${orderId}/cancel`);
      } else if (action === 'confirm-received') {
        await http.post(`/orders/${orderId}/confirm-received`);
      } else if (action === 'mark-paid') {
        await http.post(`/merchant/orders/${orderId}/mark-paid`);
      } else if (action === 'accept') {
        await http.post(`/merchant/orders/${orderId}/accept`);
      } else if (action === 'ready-for-pickup') {
        await http.post(`/merchant/orders/${orderId}/ready-for-pickup`);
      } else if (action === 'out-for-delivery') {
        await http.post(`/merchant/orders/${orderId}/out-for-delivery`);
      } else if (action === 'reject') {
        await http.post(`/merchant/orders/${orderId}/reject`);
      }
      const res = await this.getOrder(orderId);
      if (!res.order) throw new Error('Pesanan tidak ditemukan.');
      return res.order;
    }
    await delay(50);
    return applyTransition(orderId, action);
  },
  async getCheckouts() {
    await delay();
    return [...extraCheckouts(), ...seedCheckouts];
  },
  // --- Merchant dummy: toko + produk milik sendiri (simulasi server: ownership) ---
  async getMyStore(): Promise<Store | null> {
    if (!isMockActive()) {
      try {
        const { data } = await http.get('/merchant/store');
        return data.data ? mapStoreFromBackend(data.data) : null;
      } catch {
        return null;
      }
    }
    await delay(30);
    const s = myStore();
    return s ? { ...s } : null;
  },
  async createMyStore(input: {
    name: string; description?: string; logo_url?: string;
    pickup_location: string; delivery_available: boolean; delivery_fee: number;
  }): Promise<Store> {
    if (!isMockActive()) {
      const { data } = await http.post('/merchant/store', {
        name: input.name,
        description: input.description || 'Toko merchant SOUQNA.',
        pickup_location: input.pickup_location,
        delivery_available: input.delivery_available,
        delivery_fee: input.delivery_fee,
        logo_url: input.logo_url || undefined,
      });
      const s = mapStoreFromBackend(data.data);
      attachStore(s.id);
      await this.getMe().catch(() => null);
      return s;
    }
    await delay(60);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk jadi merchant.');
    if (myStore()) throw new Error('Akun ini sudah memiliki toko — 1 akun hanya 1 toko.');
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama toko minimal 3 karakter.');
    const pickup = input.pickup_location.trim();
    if (!pickup) throw new Error('Lokasi pickup wajib diisi.');
    const fee = Math.floor(Number(input.delivery_fee));
    if (!Number.isFinite(fee) || fee < 0) throw new Error('Biaya antar tidak valid.');
    const logo = input.logo_url?.trim() ?? '';
    const slug = uniqueSlug(slugify(name));
    const store: Store = {
      id: `store-${Date.now()}`, owner_id: me.id, name, slug,
      description: input.description?.trim() || 'Toko merchant SOUQNA.',
      ...(logo ? { logo_url: logo } : {}),
      pickup_location: pickup, delivery_available: input.delivery_available,
      delivery_fee: input.delivery_available ? fee : 0, status: 'active',
    };
    extraStores().push(store);
    saveExtraStores();
    attachStore(store.id);
    return { ...store };
  },
  async updateMyStore(patch: {
    name?: string; description?: string; logo_url?: string;
    pickup_location?: string; delivery_available?: boolean; delivery_fee?: number;
  }): Promise<Store> {
    if (!isMockActive()) {
      const { data } = await http.patch('/merchant/store', {
        name: patch.name,
        description: patch.description,
        pickup_location: patch.pickup_location,
        delivery_available: patch.delivery_available,
        delivery_fee: patch.delivery_fee,
        logo_url: patch.logo_url,
      });
      return mapStoreFromBackend(data.data);
    }
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    if (patch.name !== undefined) {
      const name = patch.name.trim();
      if (name.length < 3) throw new Error('Nama toko minimal 3 karakter.');
      s.name = name;
    }
    if (patch.description !== undefined) s.description = patch.description.trim();
    if (patch.logo_url !== undefined) {
      if (patch.logo_url.trim()) s.logo_url = patch.logo_url.trim();
      else delete s.logo_url;
    }
    if (patch.pickup_location !== undefined) {
      if (!patch.pickup_location.trim()) throw new Error('Lokasi pickup wajib diisi.');
      s.pickup_location = patch.pickup_location.trim();
    }
    if (patch.delivery_available !== undefined) s.delivery_available = patch.delivery_available;
    if (patch.delivery_fee !== undefined) {
      const fee = Math.floor(Number(patch.delivery_fee));
      if (!Number.isFinite(fee) || fee < 0) throw new Error('Biaya antar tidak valid.');
      s.delivery_fee = fee;
    }
    if (!s.delivery_available) s.delivery_fee = 0;
    persistStore(s);
    return { ...s };
  },
  async getMyProducts(): Promise<Product[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/merchant/products');
      return (data.data || []).map(mapProductFromBackend);
    }
    await delay(40);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    return allProducts()
      .filter((p) => p.store_id === s.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((p) => ({ ...p, variants: p.variants.map((v) => ({ ...v })) }));
  },
  async createMyProduct(input: {
    name: string; category_id: string; description?: string;
    status?: Product['status']; image_url?: string;
    variants: { label: string; price: number; stock_quantity: number }[];
  }): Promise<Product> {
    if (!isMockActive()) {
      const { data } = await http.post('/merchant/products', {
        name: input.name,
        description: input.description || '',
        category_id: input.category_id,
        image_url: input.image_url,
        variants: input.variants.map((v) => ({
          name: v.label,
          price: v.price,
          stock_quantity: v.stock_quantity,
        })),
      });
      return mapProductFromBackend(data.data);
    }
    await delay(60);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama produk minimal 3 karakter.');
    if (!categories.some((c) => c.id === input.category_id && c.is_active))
      throw new Error('Kategori tidak valid.');
    const status = input.status ?? 'draft';
    if (!['draft', 'published', 'hidden'].includes(status))
      throw new Error('Status tidak valid (draft/published/hidden).');
    if (!input.variants || input.variants.length === 0)
      throw new Error('Produk minimal punya 1 varian.');
    const now = new Date().toISOString();
    const id = `prod-${Date.now()}`;
    const variants: ProductVariant[] = input.variants.map((v, i) => {
      const label = v.label.trim();
      if (!label) throw new Error(`Varian ke-${i + 1}: label wajib diisi.`);
      const price = Math.floor(Number(v.price));
      const stock = Math.floor(Number(v.stock_quantity));
      if (!Number.isFinite(price) || price < 0) throw new Error(`Varian "${label}": harga tidak valid.`);
      if (!Number.isFinite(stock) || stock < 0) throw new Error(`Varian "${label}": stok tidak valid.`);
      return {
        id: `var-${Date.now()}-${i}`, product_id: id, label,
        options: { varian: label }, price, stock_quantity: stock, is_active: true,
      };
    });
    const p: Product = {
      id, store_id: s.id, category_id: input.category_id, name,
      slug: `${slugify(name)}-${id.slice(-4)}`,
      description: input.description?.trim() || '-',
      status, image_url: input.image_url?.trim() || `https://picsum.photos/seed/${id}/600/600`,
      variants, created_at: now,
    };
    extraProducts().push(p);
    saveExtraProducts();
    return { ...p, variants: p.variants.map((v) => ({ ...v })) };
  },
  async updateMyProduct(id: string, patch: {
    name?: string; category_id?: string; description?: string;
    status?: Product['status']; image_url?: string;
  }): Promise<Product> {
    if (!isMockActive()) {
      const { data } = await http.patch(`/merchant/products/${id}`, patch);
      return mapProductFromBackend(data.data);
    }
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === id);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu — tidak bisa diubah.');
    if (patch.name !== undefined) {
      if (patch.name.trim().length < 3) throw new Error('Nama produk minimal 3 karakter.');
      p.name = patch.name.trim();
    }
    if (patch.category_id !== undefined) {
      if (!categories.some((c) => c.id === patch.category_id && c.is_active))
        throw new Error('Kategori tidak valid.');
      p.category_id = patch.category_id;
    }
    if (patch.description !== undefined) p.description = patch.description.trim();
    if (patch.status !== undefined) {
      if (!['draft', 'published', 'hidden'].includes(patch.status))
        throw new Error('Status tidak valid (draft/published/hidden).');
      p.status = patch.status;
    }
    if (patch.image_url !== undefined && patch.image_url.trim()) p.image_url = patch.image_url.trim();
    persistProduct(p);
    return { ...p, variants: p.variants.map((v) => ({ ...v })) };
  },
  async deleteMyProduct(id: string): Promise<void> {
    if (!isMockActive()) {
      await http.delete(`/merchant/products/${id}`);
      return;
    }
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === id);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu — tidak bisa dihapus.');
    const extras = extraProducts();
    const i = extras.findIndex((x) => x.id === id);
    if (i >= 0) {
      extras.splice(i, 1);
      saveExtraProducts();
    } else {
      // Arsip aman: hidden agar snapshot order tetap valid.
      p.status = 'hidden';
      persistProduct(p);
    }
  },
  async createMyVariant(productId: string, input: {
    label: string; price: number; stock_quantity: number;
  }): Promise<ProductVariant> {
    if (!isMockActive()) {
      const { data } = await http.post(`/merchant/products/${productId}/variants`, {
        name: input.label,
        price: input.price,
        stock_quantity: input.stock_quantity,
      });
      return mapVariantFromBackend(data.data);
    }
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu.');
    const label = input.label.trim();
    if (!label) throw new Error('Label varian wajib diisi.');
    const price = Math.floor(Number(input.price));
    const stock = Math.floor(Number(input.stock_quantity));
    if (!Number.isFinite(price) || price < 0) throw new Error('Harga tidak valid.');
    if (!Number.isFinite(stock) || stock < 0) throw new Error('Stok tidak valid.');
    const v: ProductVariant = {
      id: `var-${Date.now()}`, product_id: p.id, label,
      options: { varian: label }, price, stock_quantity: stock, is_active: true,
    };
    p.variants.push(v);
    persistProduct(p);
    persistStock();
    saveExtraProducts();
    return { ...v };
  },
  async updateMyVariant(variantId: string, patch: {
    label?: string; price?: number; stock_quantity?: number; is_active?: boolean;
  }): Promise<ProductVariant> {
    if (!isMockActive()) {
      const { data } = await http.patch(`/merchant/variants/${variantId}`, {
        name: patch.label,
        price: patch.price,
        stock_quantity: patch.stock_quantity,
      });
      return mapVariantFromBackend(data.data);
    }
    await delay(50);
    if (!currentSession()) throw new Error('Wajib login.');
    const s = myStore();
    if (!s) throw new Error('Belum punya toko.');
    const p = allProducts().find((x) => x.variants.some((v) => v.id === variantId));
    if (!p) throw new Error('Varian tidak ditemukan.');
    if (p.store_id !== s.id) throw new Error('Bukan produk tokomu.');
    const v = p.variants.find((x) => x.id === variantId)!;
    if (patch.label !== undefined) {
      if (!patch.label.trim()) throw new Error('Label varian wajib diisi.');
      v.label = patch.label.trim();
    }
    if (patch.price !== undefined) {
      const price = Math.floor(Number(patch.price));
      if (!Number.isFinite(price) || price < 0) throw new Error('Harga tidak valid.');
      v.price = price;
    }
    if (patch.stock_quantity !== undefined) {
      const stock = Math.floor(Number(patch.stock_quantity));
      if (!Number.isFinite(stock) || stock < 0) throw new Error('Stok tidak valid.');
      v.stock_quantity = stock;
    }
    if (patch.is_active !== undefined) v.is_active = patch.is_active;
    persistProduct(p);
    persistStock();
    saveExtraProducts();
    return { ...v };
  },
  // --- Wishlist per user (unique), wajib login ---
  async getWishlist(): Promise<WishlistItem[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/wishlist');
      return (data.data || []).map((w: any) => ({
        id: w.id,
        user_id: w.user_id || w.userId,
        product_id: w.product_id || w.productId,
        created_at: w.created_at || w.createdAt,
        product: w.product ? mapProductFromBackend(w.product) : undefined,
      }));
    }
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk membuka wishlist.');
    return allWishlist()
      .filter((w) => w.user_id === me.id)
      .map((w) => ({
        ...w,
        product: allProducts().find((p) => p.id === w.product_id),
      }))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  async isWishlisted(productId: string): Promise<boolean> {
    if (!isMockActive()) {
      const list = await this.getWishlist();
      return list.some((w) => w.product_id === productId);
    }
    await delay(20);
    const me = currentSession();
    if (!me) return false;
    return allWishlist().some((w) => w.user_id === me.id && w.product_id === productId);
  },
  async addToWishlist(productId: string): Promise<WishlistItem[]> {
    if (!isMockActive()) {
      await http.post(`/wishlist/${productId}`);
      return this.getWishlist();
    }
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk menyimpan wishlist.');
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    const st = allStores().find((x) => x.id === p.store_id);
    if (p.status !== 'published' || !st || st.status !== 'active')
      throw new Error('Produk tidak tersedia untuk wishlist.');
    if (allWishlist().some((w) => w.user_id === me.id && w.product_id === productId))
      throw new Error('Sudah ada di wishlist.');
    extraWishlist().push({
      id: `w-${Date.now()}`, user_id: me.id, product_id: productId,
      created_at: new Date().toISOString(),
    });
    saveWishlist();
    return allWishlist().filter((w) => w.user_id === me.id);
  },
  async removeFromWishlist(productId: string): Promise<WishlistItem[]> {
    if (!isMockActive()) {
      await http.delete(`/wishlist/${productId}`);
      return this.getWishlist();
    }
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const wl = extraWishlist();
    const i = wl.findIndex((w) => w.user_id === me.id && w.product_id === productId);
    if (i >= 0) {
      wl.splice(i, 1);
      saveWishlist();
    } else if (wishlist.some((w) => w.user_id === me.id && w.product_id === productId)) {
      // Seed bersifat read-only: catat tombstone agar hapus persist.
      const tomb = readJSON<string[]>(WL_DEL_KEY, []);
      const seed = wishlist.find((w) => w.user_id === me.id && w.product_id === productId)!;
      if (!tomb.includes(seed.id)) {
        tomb.push(seed.id);
        writeJSON(WL_DEL_KEY, tomb);
      }
    }
    return allWishlist().filter((w) => w.user_id === me.id);
  },

  // --- Chat teks per toko (wajib login; purge >7 hari disimulasikan) ---
  async getConversations(): Promise<Conversation[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/conversations');
      return (data.data || []).map((c: any) => ({
        id: c.id,
        buyer_id: c.buyerId,
        store_id: c.storeId,
        created_at: c.createdAt,
      }));
    }
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk membuka chat.');
    const mineStores = new Set(allStores().filter((s) => s.owner_id === me.id).map((s) => s.id));
    return allConversations().filter((c) => c.buyer_id === me.id || mineStores.has(c.store_id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  async getOrCreateConversation(storeId: string): Promise<Conversation> {
    if (!isMockActive()) {
      const { data } = await http.post('/conversations', { store_id: storeId });
      return {
        id: data.data.id,
        buyer_id: data.data.buyerId,
        store_id: data.data.storeId,
        created_at: data.data.createdAt,
      };
    }
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk chat.');
    const st = allStores().find((x) => x.id === storeId);
    if (!st) throw new Error('Toko tidak ditemukan.');
    if (st.owner_id === me.id) {
      throw new Error('Tidak bisa chat toko sendiri.');
    }
    const ex = allConversations().find((c) => c.buyer_id === me.id && c.store_id === storeId);
    if (ex) return ex;
    const c: Conversation = {
      id: `conv-${Date.now()}`, buyer_id: me.id, store_id: storeId,
      created_at: new Date().toISOString(),
    };
    extraConversations().push(c);
    saveConversations();
    return c;
  },
  async getOrCreateConversationForOrder(storeId: string, buyerId: string): Promise<Conversation> {
    if (!isMockActive()) {
      const { data } = await http.post('/conversations', { store_id: storeId, buyer_id: buyerId });
      return {
        id: data.data.id,
        buyer_id: data.data.buyerId,
        store_id: data.data.storeId,
        created_at: data.data.createdAt,
      };
    }
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk chat.');
    const st = allStores().find((x) => x.id === storeId);
    if (!st) throw new Error('Toko tidak ditemukan.');
    if (st.owner_id === buyerId) {
      throw new Error('Tidak bisa chat toko sendiri.');
    }
    if (me.id !== buyerId && me.id !== st.owner_id) {
      throw new Error('Bukan peserta pesanan ini.');
    }
    const ex = allConversations().find((c) => c.buyer_id === buyerId && c.store_id === storeId);
    if (ex) return ex;
    const c: Conversation = {
      id: `conv-${Date.now()}`,
      buyer_id: buyerId,
      store_id: storeId,
      created_at: new Date().toISOString(),
    };
    extraConversations().push(c);
    saveConversations();
    return c;
  },
  async getMessages(convId: string): Promise<{ messages: Message[]; hidden: number }> {
    if (!isMockActive()) {
      const { data } = await http.get(`/conversations/${convId}/messages`);
      const msgs: Message[] = (data.data || []).map((m: any) => ({
        id: m.id,
        conversation_id: m.conversationId,
        sender_id: m.senderId,
        body: m.body,
        created_at: m.createdAt,
      }));
      return { messages: msgs, hidden: 0 };
    }
    await delay(30);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const conv = allConversations().find((c) => c.id === convId);
    if (!conv) throw new Error('Thread tidak ditemukan.');
    if (!isParticipant(conv, me.id)) throw new Error('Bukan peserta thread ini.');
    // Simulasi purge: pesan >7 hari disembunyikan, thread tetap ada.
    const cutoff = Date.now() - 7 * 86400000;
    const all = allMessages()
      .filter((m) => m.conversation_id === convId)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const visible = all.filter((m) => new Date(m.created_at).getTime() >= cutoff);
    return { messages: visible, hidden: all.length - visible.length };
  },
  async sendMessage(convId: string, body: string): Promise<Message> {
    if (!isMockActive()) {
      const { data } = await http.post(`/conversations/${convId}/messages`, { body });
      return {
        id: data.data.id,
        conversation_id: data.data.conversationId,
        sender_id: data.data.senderId,
        body: data.data.body,
        created_at: data.data.createdAt,
      };
    }
    await delay(40);
    const me = currentSession();
    if (!me) throw new Error('Wajib login.');
    const conv = allConversations().find((c) => c.id === convId);
    if (!conv) throw new Error('Thread tidak ditemukan.');
    if (!isParticipant(conv, me.id)) throw new Error('Bukan peserta thread ini.');
    const text = body.trim();
    if (!text) throw new Error('Pesan tidak boleh kosong.');
    if (text.length > 2000) throw new Error('Pesan maksimal 2000 karakter.');
    const m: Message = {
      id: `m-${Date.now()}`, conversation_id: convId, sender_id: me.id,
      body: text, created_at: new Date().toISOString(),
    };
    extraMessages().push(m);
    saveMessages();
    return m;
  },

  markConversationAsRead(convId: string): void {
    const me = currentSession();
    if (!me) return;
    if (!isMockActive()) {
      http.post(`/conversations/${convId}/read`).catch(() => {});
    }
    try {
      localStorage.setItem(`souqna:chat_read:${convId}:${me.id}`, new Date().toISOString());
    } catch {}
  },

  async getChatOverview(): Promise<{
    conversations: Conversation[];
    stores: Record<string, Store>;
    users: Record<string, { full_name: string; avatar_url?: string }>;
    lastMessages: Record<string, Message>;
    unreadCounts: Record<string, number>;
    totalUnread: number;
  }> {
    const me = currentSession();
    if (!me) {
      return { conversations: [], stores: {}, users: {}, lastMessages: {}, unreadCounts: {}, totalUnread: 0 };
    }
    const convs = await this.getConversations();
    const storesMap: Record<string, Store> = {};
    const usersMap: Record<string, { full_name: string; avatar_url?: string }> = {};
    const lastMsgMap: Record<string, Message> = {};
    const unreadMap: Record<string, number> = {};
    let totalUnread = 0;

    const allStoresList = await this.getStores();
    for (const s of allStoresList) {
      storesMap[s.id] = s;
    }

    const uList = allUsers();
    for (const u of uList) {
      usersMap[u.id] = {
        full_name: u.full_name,
        avatar_url: u.avatar_url,
      };
    }

    const cutoff = Date.now() - 7 * 86400000;

    for (const c of convs) {
      if (!storesMap[c.store_id]) {
        const s = await this.getStore(c.store_id);
        if (s) storesMap[c.store_id] = s;
      }

      const msgRes = await this.getMessages(c.id);
      const msgs = msgRes.messages.filter((m) => new Date(m.created_at).getTime() >= cutoff);

      if (msgs.length > 0) {
        lastMsgMap[c.id] = msgs[msgs.length - 1];
      }

      let lastReadTime = 0;
      try {
        const lr = localStorage.getItem(`souqna:chat_read:${c.id}:${me.id}`);
        if (lr) lastReadTime = new Date(lr).getTime();
      } catch {}

      const unreadForThis = msgs.filter((m) => m.sender_id !== me.id && new Date(m.created_at).getTime() > lastReadTime).length;
      unreadMap[c.id] = unreadForThis;
      totalUnread += unreadForThis;
    }

    return {
      conversations: convs,
      stores: storesMap,
      users: usersMap,
      lastMessages: lastMsgMap,
      unreadCounts: unreadMap,
      totalUnread,
    };
  },

  // --- Ulasan: hanya order-item completed milik sendiri, 1 per item ---
  async getReviews(productId: string) {
    if (!isMockActive()) {
      const { data } = await http.get(`/products/${productId}/reviews`);
      return (data.data || []).map((r: any) => ({
        id: r.id,
        order_item_id: r.orderItemId,
        product_id: r.productId,
        buyer_id: r.buyerId,
        rating: r.rating,
        review_text: r.reviewText ?? undefined,
        created_at: r.createdAt,
      }));
    }
    await delay();
    return allReviews().filter((r) => r.product_id === productId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  async getReviewForItem(orderItemId: string): Promise<Review | null> {
    await delay(20);
    return allReviews().find((r) => r.order_item_id === orderItemId) ?? null;
  },
  async createReview(orderItemId: string, rating: number, reviewText?: string): Promise<Review> {
    if (!isMockActive()) {
      const { data } = await http.post(`/order-items/${orderItemId}/review`, {
        rating,
        review_text: reviewText || undefined,
      });
      return {
        id: data.data.id,
        order_item_id: data.data.orderItemId,
        product_id: data.data.productId,
        buyer_id: data.data.buyerId,
        rating: data.data.rating,
        review_text: data.data.reviewText ?? undefined,
        created_at: data.data.createdAt,
      };
    }
    await delay(50);
    const me = currentSession();
    if (!me) throw new Error('Wajib login untuk memberi ulasan.');
    const item = [...seedOrderItems, ...extraOrderItems()].find((i) => i.id === orderItemId);
    if (!item) throw new Error('Item pesanan tidak ditemukan.');
    const order = findOrder(item.order_id);
    if (!order || order.buyer_id !== me.id) throw new Error('Hanya item milikmu yang bisa diulas.');
    if (order.status !== 'completed') throw new Error('Ulasan hanya untuk pesanan selesai (completed).');
    if (allReviews().some((r) => r.order_item_id === orderItemId))
      throw new Error('Sudah memberi ulasan untuk item ini (1 ulasan per item).');
    const rate = Math.floor(Number(rating));
    if (!Number.isFinite(rate) || rate < 1 || rate > 5) throw new Error('Rating 1–5.');
    const text = reviewText?.trim() ?? '';
    if (text.length > 500) throw new Error('Ulasan maksimal 500 karakter.');
    const r: Review = {
      id: `r-${Date.now()}`, order_item_id: orderItemId, product_id: item.product_id,
      buyer_id: me.id, rating: rate, ...(text ? { review_text: text } : {}),
      created_at: new Date().toISOString(),
    };
    extraReviews().push(r);
    saveReviews();
    return r;
  },
  async getVouchers() {
    if (!isMockActive()) {
      try {
        const { data } = await http.get('/admin/vouchers');
        return (data.data || []).map((v: any) => ({
          id: v.id,
          code: v.code,
          description: v.description || '',
          discount_type: (v.discountType?.toLowerCase() === 'percentage' ? 'percentage' : 'fixed_amount') as any,
          discount_value: Number(v.discountValue),
          minimum_subtotal: Number(v.minimumSubtotal),
          maximum_discount: v.maximumDiscount ? Number(v.maximumDiscount) : undefined,
          starts_at: v.startsAt,
          ends_at: v.endsAt,
          is_active: v.isActive,
        }));
      } catch {
        return allVouchers();
      }
    }
    await delay();
    return allVouchers();
  },
  async validateVoucher(code: string, subtotal: number) {
    await delay(40);
    const r = voucherAmount(code, subtotal);
    if (!r.ok) return { ok: false as const, reason: (r as { reason: string }).reason };
    return { ok: true as const, amount: (r as { amount: number }).amount };
  },
  async getUsers() {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/users');
      return (data.data || []).map(mapUserFromBackend);
    }
    await delay();
    return allUsers();
  },

  // --- Admin ---
  async getAdminStats(): Promise<AdminStats> {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/dashboard');
      const d = data.data;
      const ordersRes = await http.get('/admin/orders').catch(() => ({ data: { data: [] } }));
      const ordersList = ordersRes.data.data || [];
      const byStatus: Record<string, number> = {};
      for (const o of ordersList) {
        const st = (o.status || '').toLowerCase();
        byStatus[st] = (byStatus[st] ?? 0) + 1;
      }

      return {
        users: Number(d.active_users ?? 0),
        stores: Number(d.active_stores ?? 0),
        activeStores: Number(d.active_stores ?? 0),
        products: Number(d.total_products ?? 0),
        publishedProducts: Number(d.total_products ?? 0),
        orders: Number(d.total_orders ?? ordersList.length),
        ordersByStatus: byStatus,
        revenue: Number(d.total_revenue_cod ?? 0),
        activeVouchers: Number(d.active_vouchers ?? 0),
        reviews: Number(d.total_reviews ?? 0),
        conversations: Number(d.total_conversations ?? 0),
      };
    }
    requireAdmin();
    await delay(40);
    const orders = allOrders();
    const byStatus: Record<string, number> = {};
    for (const o of orders) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    const prods = allProducts();
    return {
      users: allUsers().length,
      stores: allStores().length,
      activeStores: allStores().filter((s) => s.status === 'active').length,
      products: prods.length,
      publishedProducts: prods.filter((p) => p.status === 'published').length,
      orders: orders.length,
      ordersByStatus: byStatus,
      revenue: orders
        .filter((o) => o.status === 'completed' && o.payment_status === 'paid')
        .reduce((s, o) => s + o.grand_total, 0),
      activeVouchers: allVouchers().filter((v) => v.is_active).length,
      reviews: allReviews().length,
      conversations: allConversations().length,
    };
  },
  async getAdminUsers() {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/users');
      return (data.data || []).map(mapUserFromBackend);
    }
    requireAdmin();
    await delay(30);
    return allUsers();
  },
  async sendPasswordRecovery(userId: string) {
    requireAdmin();
    await delay(50);
    const u = allUsers().find((x) => x.id === userId);
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    logAdmin('send_password_recovery', 'user', userId, { email: u.email });
    return { ok: true as const, message: `Tautan pemulihan berhasil dikirimkan ke ${u.email}.` };
  },
  async deleteAdminUser(userId: string) {
    if (!isMockActive()) {
      const { data } = await http.delete(`/admin/users/${userId}`);
      return { ok: true as const, message: data.message || 'Pengguna berhasil dihapus.' };
    }
    requireAdmin();
    await delay(60);
    const u = allUsers().find((x) => x.id === userId);
    if (!u) throw new Error('Pengguna tidak ditemukan.');
    if (u.role === 'admin') throw new Error('Akun admin tidak dapat dihapus.');

    // Cek apakah user memiliki pesanan aktif yang belum selesai
    const activeOrders = allOrders().filter(
      (o) => (o.buyer_id === userId || (u.store_id && o.store_id === u.store_id)) &&
             !['completed', 'cancelled', 'rejected'].includes(o.status)
    );
    if (activeOrders.length > 0) {
      throw new Error(`Gagal: Pengguna memiliki ${activeOrders.length} pesanan COD aktif yang belum selesai.`);
    }

    // Anonimisasi data user (simulasi mock)
    const ov = readJSON<Record<string, Partial<MockUser>>>('souqna:profile-overrides', {});
    ov[userId] = {
      ...ov[userId],
      full_name: 'Pengguna Dinonaktifkan (Anonim)',
      email: `anonymized-${userId}@souqna.id`,
      phone: undefined,
      default_location: undefined,
    };
    writeJSON('souqna:profile-overrides', ov);

    if (u.store_id) {
      const st = allStores().find((s) => s.id === u.store_id);
      if (st) st.status = 'suspended';
    }
    storage.removeItem(`souqna:cart:${userId}`);
    if (currentSession()?.id === userId) {
      storage.removeItem('souqna:session');
    }

    logAdmin('delete_user', 'user', userId, { anonymized: true, previous_email: u.email });
    return { ok: true as const, message: `Akun ${u.email} berhasil dinonaktifkan dan dianonimisasi.` };
  },
  async getAdminStores(q?: string): Promise<AdminStoreItem[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/stores', { params: { q } });
      return (data.data || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        owner_id: s.owner_id ?? s.ownerId ?? '',
        owner_name: s.owner?.profile?.fullName || s.owner?.email || 'Civitas UNIDA',
        owner_email: s.owner?.email || '',
        pickup_location: s.pickupLocation || s.pickup_location || '',
        delivery_available: Boolean(s.deliveryAvailable ?? s.delivery_available),
        delivery_fee: Number(s.deliveryFee ?? s.delivery_fee ?? 0),
        status: (s.status?.toLowerCase() ?? 'active') as 'active' | 'inactive' | 'suspended',
        created_at: s.createdAt || s.created_at || new Date().toISOString(),
        products_count: s._count?.products ?? 0,
        orders_count: s._count?.orders ?? 0,
        description: s.description || '',
      }));
    }
    requireAdmin();
    await delay(30);
    const users = allUsers();
    const prods = allProducts();
    const ords = allOrders();
    const query = (q ?? '').toLowerCase().trim();

    const userMap = new Map(users.map((u) => [u.id, u]));
    const prodCountMap = new Map<string, number>();
    for (const p of prods) {
      prodCountMap.set(p.store_id, (prodCountMap.get(p.store_id) ?? 0) + 1);
    }
    const orderCountMap = new Map<string, number>();
    for (const o of ords) {
      orderCountMap.set(o.store_id, (orderCountMap.get(o.store_id) ?? 0) + 1);
    }

    return allStores()
      .map((s) => {
        const owner = userMap.get(s.owner_id);
        return {
          ...s,
          owner_name: owner?.full_name ?? 'Civitas UNIDA',
          owner_email: owner?.email ?? '-',
          products_count: prodCountMap.get(s.id) ?? 0,
          orders_count: orderCountMap.get(s.id) ?? 0,
        };
      })
      .filter((s) => !query || `${s.name} ${s.slug} ${s.pickup_location} ${s.owner_name} ${s.owner_email}`.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  async setStoreStatusAdmin(storeId: string, status: 'active' | 'inactive' | 'suspended') {
    if (!isMockActive()) {
      const statusMap: Record<string, string> = {
        active: 'ACTIVE',
        inactive: 'INACTIVE',
        suspended: 'SUSPENDED',
      };
      const { data } = await http.patch(`/admin/stores/${storeId}/status`, {
        status: statusMap[status] || 'ACTIVE',
      });
      return mapStoreFromBackend(data.data);
    }
    requireAdmin();
    await delay(50);
    const s = allStores().find((x) => x.id === storeId);
    if (!s) throw new Error('Toko tidak ditemukan.');
    s.status = status;
    persistStore(s);
    logAdmin('moderate_store', 'store', storeId, { status, store_name: s.name });
    return { ...s };
  },
  async getAdminCategories() {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/categories');
      return (data.data || []).map(mapCategoryFromBackend);
    }
    requireAdmin();
    await delay(30);
    return allCategories();
  },
  async createCategory(input: { name: string; description?: string }) {
    if (!isMockActive()) {
      const { data } = await http.post('/admin/categories', input);
      return mapCategoryFromBackend(data.data);
    }
    requireAdmin();
    await delay(50);
    const name = input.name.trim();
    if (name.length < 3) throw new Error('Nama kategori minimal 3 karakter.');
    const slugBase = slugify(name);
    const taken = new Set(allCategories().map((c) => c.slug));
    let slug = slugBase;
    let i = 2;
    while (taken.has(slug)) slug = `${slugBase}-${i++}`;
    const c: Category = {
      id: `cat-${Date.now()}`, name, slug,
      description: input.description?.trim(), is_active: true,
    };
    extraCategories().push(c);
    saveCategories();
    logAdmin('create_category', 'category', c.id, { name });
    return c;
  },
  async updateCategory(id: string, patch: { name?: string; description?: string; is_active?: boolean }) {
    if (!isMockActive()) {
      const { data } = await http.patch(`/admin/categories/${id}`, patch);
      return mapCategoryFromBackend(data.data);
    }
    requireAdmin();
    await delay(50);
    const c = allCategories().find((x) => x.id === id);
    if (!c) throw new Error('Kategori tidak ditemukan.');
    if (patch.name !== undefined) {
      if (patch.name.trim().length < 3) throw new Error('Nama kategori minimal 3 karakter.');
      c.name = patch.name.trim();
    }
    if (patch.description !== undefined) c.description = patch.description.trim();
    if (patch.is_active !== undefined) c.is_active = patch.is_active;
    persistCategory(c);
    logAdmin('update_category', 'category', id, { ...patch });
    return { ...c };
  },
  async deleteCategory(id: string) {
    if (!isMockActive()) {
      await http.delete(`/admin/categories/${id}`);
      return;
    }
    requireAdmin();
    await delay(50);
    const c = allCategories().find((x) => x.id === id);
    if (!c) throw new Error('Kategori tidak ditemukan.');
    // Nonaktif saja agar produk historis tetap terbaca.
    c.is_active = false;
    persistCategory(c);
    logAdmin('delete_category', 'category', id, { name: c.name });
  },
  async getAdminProducts(q?: string) {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/products', { params: { q } });
      return (data.data || []).map(mapProductFromBackend);
    }
    requireAdmin();
    await delay(40);
    const query = (q ?? '').toLowerCase();
    return allProducts()
      .filter((p) => !query || `${p.name} ${p.slug}`.toLowerCase().includes(query))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  async setProductStatusAdmin(productId: string, status: 'published' | 'hidden' | 'suspended') {
    if (!isMockActive()) {
      const statusMap: Record<string, string> = {
        published: 'PUBLISHED',
        hidden: 'HIDDEN',
        suspended: 'SUSPENDED',
      };
      const { data } = await http.patch(`/admin/products/${productId}/status`, {
        status: statusMap[status] || 'PUBLISHED',
      });
      return mapProductFromBackend(data.data);
    }
    requireAdmin();
    await delay(50);
    const p = allProducts().find((x) => x.id === productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    p.status = status;
    persistProduct(p);
    logAdmin('moderate_product', 'product', productId, { status });
    return { ...p };
  },
  async getAdminOrders() {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/orders');
      return (data.data || []).map(mapOrderFromBackend);
    }
    requireAdmin();
    await delay(40);
    return allOrders();
  },
  async getAdminVouchers() {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/vouchers');
      return (data.data || []).map((v: any) => ({
        id: v.id,
        code: v.code,
        description: v.description || '',
        discount_type: (v.discountType?.toLowerCase() === 'percentage' ? 'percentage' : 'fixed_amount') as any,
        discount_value: Number(v.discountValue),
        minimum_subtotal: Number(v.minimumSubtotal),
        maximum_discount: v.maximumDiscount ? Number(v.maximumDiscount) : undefined,
        starts_at: v.startsAt,
        ends_at: v.endsAt,
        is_active: v.isActive,
      }));
    }
    requireAdmin();
    await delay(30);
    return allVouchers().sort((a, b) => a.code.localeCompare(b.code));
  },
  async createVoucher(input: {
    code: string; description?: string; discount_type: 'percentage' | 'fixed_amount';
    discount_value: number; minimum_subtotal: number; maximum_discount?: number;
    starts_at: string; ends_at: string; is_active?: boolean;
  }) {
    if (!isMockActive()) {
      const { data } = await http.post('/admin/vouchers', {
        code: input.code,
        description: input.description,
        discount_type: input.discount_type === 'percentage' ? 'PERCENTAGE' : 'FIXED_AMOUNT',
        discount_value: input.discount_value,
        minimum_subtotal: input.minimum_subtotal,
        maximum_discount: input.maximum_discount,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
      });
      return data.data;
    }
    requireAdmin();
    await delay(50);
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Error('Kode 3–20 char alfanumerik.');
    if (allVouchers().some((v) => v.code === code)) throw new Error('Kode voucher sudah dipakai.');
    if (!['percentage', 'fixed_amount'].includes(input.discount_type)) throw new Error('Tipe diskon tidak valid.');
    const value = Number(input.discount_value);
    if (!Number.isFinite(value) || value <= 0) throw new Error('Nilai diskon tidak valid.');
    if (input.discount_type === 'percentage' && value > 100) throw new Error('Persen maksimal 100.');
    const min = Number(input.minimum_subtotal);
    if (!Number.isFinite(min) || min < 0) throw new Error('Min. subtotal tidak valid.');
    const start = new Date(input.starts_at);
    const end = new Date(input.ends_at);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end)
      throw new Error('Rentang tanggal tidak valid.');
    const v: Voucher = {
      id: `v-${Date.now()}`, code,
      description: input.description?.trim() || code,
      discount_type: input.discount_type, discount_value: value,
      minimum_subtotal: Math.floor(min),
      ...(input.maximum_discount != null ? { maximum_discount: Math.floor(Number(input.maximum_discount)) } : {}),
      starts_at: start.toISOString(), ends_at: end.toISOString(),
      is_active: input.is_active ?? true,
    };
    extraVouchers().push(v);
    saveVouchers();
    logAdmin('create_voucher', 'voucher', v.id, { code });
    return v;
  },
  async updateVoucher(id: string, patch: {
    description?: string; discount_value?: number; minimum_subtotal?: number;
    maximum_discount?: number; starts_at?: string; ends_at?: string; is_active?: boolean;
  }) {
    if (!isMockActive()) {
      const { data } = await http.patch(`/admin/vouchers/${id}`, patch);
      return data.data;
    }
    requireAdmin();
    await delay(50);
    const v = allVouchers().find((x) => x.id === id);
    if (!v) throw new Error('Voucher tidak ditemukan.');
    if (patch.description !== undefined) v.description = patch.description.trim();
    if (patch.discount_value !== undefined) {
      const value = Number(patch.discount_value);
      if (!Number.isFinite(value) || value <= 0) throw new Error('Nilai diskon tidak valid.');
      if (v.discount_type === 'percentage' && value > 100) throw new Error('Persen maksimal 100.');
      v.discount_value = value;
    }
    if (patch.minimum_subtotal !== undefined) {
      const min = Number(patch.minimum_subtotal);
      if (!Number.isFinite(min) || min < 0) throw new Error('Min. subtotal tidak valid.');
      v.minimum_subtotal = Math.floor(min);
    }
    if (patch.maximum_discount !== undefined) v.maximum_discount = Math.floor(Number(patch.maximum_discount));
    if (patch.starts_at !== undefined) {
      const d = new Date(patch.starts_at);
      if (isNaN(d.getTime())) throw new Error('Tanggal mulai tidak valid.');
      v.starts_at = d.toISOString();
    }
    if (patch.ends_at !== undefined) {
      const d = new Date(patch.ends_at);
      if (isNaN(d.getTime())) throw new Error('Tanggal berakhir tidak valid.');
      v.ends_at = d.toISOString();
    }
    if (new Date(v.starts_at) >= new Date(v.ends_at)) throw new Error('Rentang tanggal tidak valid.');
    if (patch.is_active !== undefined) v.is_active = patch.is_active;
    persistVoucher(v);
    logAdmin('update_voucher', 'voucher', id, { ...patch });
    return { ...v };
  },
  async getAuditLogs(): Promise<AdminAuditLog[]> {
    if (!isMockActive()) {
      const { data } = await http.get('/admin/audit-logs');
      return (data.data || []).map((l: any) => ({
        id: l.id,
        admin_user_id: l.adminUserId,
        action: l.action,
        target_type: l.targetType,
        target_id: l.targetId,
        metadata: l.metadata ?? undefined,
        created_at: l.createdAt,
      }));
    }
    requireAdmin();
    await delay(30);
    return extraAuditLogs();
  },
};

export { stores };
