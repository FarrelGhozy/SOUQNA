import type { CartDetailed, CartLine } from '../types/index.js';
import { http } from './http/axios-instance.js';
import { isMockActive } from './http/env.js';
import { cartCheckoutMock, notifyCartChange } from '../mocks/adapter/cart-checkout.adapter.js';

type RawRec = Record<string, unknown>;
const asRec = (val: unknown): RawRec => (val && typeof val === 'object' ? (val as RawRec) : {});

export const cartService = {
  async getCart(): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.getCart();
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
    await http.post('/cart/items', {
      product_variant_id: variantId,
      quantity,
    });
    notifyCartChange();
    return this.getCart();
  },

  async updateCartItemQty(id: string, quantity: number): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.updateCartItemQty(id, quantity);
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
    await http.delete(`/cart/items/${id}`);
    notifyCartChange();
    return this.getCart();
  },

  async clearCart(): Promise<CartLine[]> {
    if (isMockActive()) return cartCheckoutMock.clearCart();
    const cart = await this.getCart();
    for (const it of cart) {
      await http.delete(`/cart/items/${it.id}`).catch(() => {});
    }
    notifyCartChange();
    return [];
  },
};
