import type { CartDetailed, CartLine, Product, Store } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { tokenStorage } from './http/token-storage.js';
import { catalogService } from './catalog.service.js';
import { cartCheckoutMock, notifyCartChange } from '../mocks/adapter/cart-checkout.adapter.js';
import { readJSON, safeStorage, writeJSON } from '../utils/storage.js';

type RawRec = Record<string, unknown>;
const asRec = (val: unknown): RawRec => (val && typeof val === 'object' ? (val as RawRec) : {});

const GUEST_CART_KEY = 'souqna:cart:guest';

function isGuestRealMode(): boolean {
  return !isMockActive() && !tokenStorage.getAccessToken();
}

function readGuestCart(): CartLine[] {
  const parsed = readJSON<unknown>(GUEST_CART_KEY, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((it): it is CartLine => Boolean(it && typeof (it as CartLine).variant_id === 'string'))
    .map((it) => ({
      id: String(it.id || `guest-${it.variant_id}`),
      variant_id: String(it.variant_id),
      quantity: Math.max(1, Number(it.quantity) || 1),
    }));
}

function writeGuestCart(lines: CartLine[]): CartLine[] {
  writeJSON(GUEST_CART_KEY, lines);
  notifyCartChange();
  return lines;
}

async function resolveGuestCartDetailed(): Promise<CartDetailed[]> {
  const lines = readGuestCart();
  if (lines.length === 0) return [];

  const [productsPaged, stores] = await Promise.all([
    catalogService.getProducts({ limit: 50 }).catch(() => ({ data: [] as Product[] })),
    catalogService.getStores().catch(() => [] as Store[]),
  ]);

  const storeMap = new Map<string, Store>();
  for (const s of stores) {
    storeMap.set(s.id, s);
  }

  const variantLookup = new Map<
    string,
    { product: Product; variant: Product['variants'][number]; store?: Store }
  >();
  for (const product of productsPaged.data) {
    const store = storeMap.get(product.store_id);
    for (const variant of product.variants) {
      variantLookup.set(variant.id, { product, variant, store });
    }
  }

  return lines.map((line) => {
    const found = variantLookup.get(line.variant_id);
    if (!found) {
      return {
        id: line.id,
        variant_id: line.variant_id,
        quantity: line.quantity,
        product_id: '',
        product_name: 'Produk',
        store_id: '',
        store_name: 'Toko SOUQNA',
        variant_label: 'Varian',
        unit_price: 0,
        line_total: 0,
        stock_quantity: line.quantity,
        purchasable: false,
        block_reason: 'Masuk akun untuk menyinkronkan keranjang ini.',
      };
    }

    const { product, variant, store } = found;
    const stock = variant.stock_quantity;
    const purchasable = stock >= line.quantity && stock > 0 && variant.is_active;

    return {
      id: line.id,
      variant_id: line.variant_id,
      quantity: line.quantity,
      product_id: product.id,
      product_name: product.name,
      store_id: product.store_id,
      store_name: store?.name ?? 'Toko SOUQNA',
      variant_label: variant.label,
      unit_price: variant.price,
      line_total: variant.price * line.quantity,
      stock_quantity: stock,
      purchasable,
      block_reason: purchasable
        ? undefined
        : stock <= 0
          ? 'Stok habis'
          : `Sisa stok ${stock}`,
      image_url: product.image_url,
      delivery_available: store?.delivery_available ?? true,
    };
  });
}

export const cartService = {
  async getCart(): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.getCart();
    if (isGuestRealMode()) return readGuestCart();

    const { data } = await http.get('/cart');
    const stores = Array.isArray(data.data?.stores) ? data.data.stores : [];
    const lines: CartLine[] = [];
    for (const s of stores) {
      const group = asRec(s);
      const items = Array.isArray(group.items) ? group.items : [];
      for (const item of items) {
        const it = asRec(item);
        lines.push({
          id: String(it.id ?? ''),
          variant_id: String(it.variant_id ?? it.product_variant_id ?? ''),
          quantity: Number(it.quantity ?? 1),
        });
      }
    }
    return lines;
  },

  async getCartDetailed(): Promise<CartDetailed[]> {
    if (isMockActive()) return cartCheckoutMock.getCartDetailed();
    if (isGuestRealMode()) return resolveGuestCartDetailed();

    const { data } = await http.get('/cart');
    const stores = Array.isArray(data.data?.stores) ? data.data.stores : [];
    const detailed: CartDetailed[] = [];
    for (const s of stores) {
      const group = asRec(s);
      const storeRec = asRec(group.store);
      const storeId = String(storeRec.id ?? group.store_id ?? '');
      const storeName = String(storeRec.name ?? group.store_name ?? '');
      const deliveryAvailable = Boolean(storeRec.delivery_available ?? true);
      const items = Array.isArray(group.items) ? group.items : [];
      for (const item of items) {
        const it = asRec(item);
        const prodRec = asRec(it.product);
        const varRec = asRec(it.variant);
        const unitPrice = Number(it.price ?? it.unit_price ?? 0);
        const quantity = Number(it.quantity ?? 1);
        const stock = Number(it.stock_quantity ?? it.stockQuantity ?? 99);
        const purchasable = stock >= quantity && stock > 0;
        detailed.push({
          id: String(it.id ?? ''),
          variant_id: String(it.variant_id ?? it.product_variant_id ?? ''),
          quantity,
          product_id: String(it.product_id ?? prodRec.id ?? ''),
          product_name: String(it.product_name ?? prodRec.name ?? ''),
          store_id: storeId,
          store_name: storeName,
          variant_label: String(it.variant_label ?? varRec.name ?? 'Default'),
          unit_price: unitPrice,
          line_total: Number(it.line_total ?? unitPrice * quantity),
          stock_quantity: stock,
          purchasable,
          block_reason: purchasable ? undefined : stock <= 0 ? 'Stok habis' : `Sisa stok ${stock}`,
          image_url: it.image_url ? String(it.image_url) : undefined,
          delivery_available: deliveryAvailable,
        });
      }
    }
    return detailed;
  },

  async addToCart(variantId: string, quantity = 1): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.addToCart(variantId, quantity);
    if (isGuestRealMode()) {
      const lines = readGuestCart();
      const idx = lines.findIndex((l) => l.variant_id === variantId);
      if (idx >= 0) {
        lines[idx] = { ...lines[idx]!, quantity: lines[idx]!.quantity + quantity };
      } else {
        lines.push({
          id: `guest-${variantId}`,
          variant_id: variantId,
          quantity: Math.max(1, quantity),
        });
      }
      return writeGuestCart(lines);
    }

    await http.post('/cart/items', {
      product_variant_id: variantId,
      quantity,
    });
    notifyCartChange();
    return this.getCart();
  },

  async updateCartItemQty(id: string, quantity: number): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.updateCartItemQty(id, quantity);
    if (isGuestRealMode()) {
      const lines = readGuestCart();
      const next =
        quantity <= 0
          ? lines.filter((l) => l.id !== id && l.variant_id !== id)
          : lines.map((l) => (l.id === id || l.variant_id === id ? { ...l, quantity } : l));
      return writeGuestCart(next);
    }

    if (quantity <= 0) {
      await http.delete(`/cart/items/${id}`);
    } else {
      await http.patch(`/cart/items/${id}`, { quantity });
    }
    notifyCartChange();
    return this.getCart();
  },

  async removeCartItem(id: string): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.removeCartItem(id);
    if (isGuestRealMode()) {
      const next = readGuestCart().filter((l) => l.id !== id && l.variant_id !== id);
      return writeGuestCart(next);
    }

    await http.delete(`/cart/items/${id}`);
    notifyCartChange();
    return this.getCart();
  },

  async clearCart(): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.clearCart();
    if (isGuestRealMode()) {
      safeStorage.removeItem(GUEST_CART_KEY);
      notifyCartChange();
      return [];
    }

    const cart = await this.getCart();
    for (const it of cart) {
      await http.delete(`/cart/items/${it.id}`).catch(() => {});
    }
    notifyCartChange();
    return [];
  },

  async mergeGuestCartToServer(): Promise<void> {
    if (isMockActive() || !tokenStorage.getAccessToken()) return;
    const guestLines = readGuestCart();
    if (guestLines.length === 0) return;

    for (const line of guestLines) {
      await http
        .post('/cart/items', {
          product_variant_id: line.variant_id,
          quantity: line.quantity,
        })
        .catch(() => {
          // Lewati item jika stok habis atau varian tidak lagi tersedia
        });
    }
    safeStorage.removeItem(GUEST_CART_KEY);
    notifyCartChange();
  },
};
