import { Errors } from '../../lib/errors.js';
import { cartRepository } from './cart.repository.js';

export interface CartItemView {
  id: string;
  variant_id: string;
  product_id: string;
  product_name: string;
  variant_label: string;
  price: number;
  quantity: number;
  stock_quantity: number;
  is_out_of_stock: boolean;
  line_total: number;
  image_url: string | null;
}

export interface CartStoreGroup {
  store: {
    id: string;
    name: string;
    slug: string;
    pickup_location: string;
    delivery_available: boolean;
    delivery_fee: number;
  };
  items: CartItemView[];
  subtotal: number;
}

export class CartService {
  async getCart(userId: string) {
    const cartItems = await cartRepository.findUserCartItems(userId);
    const storeMap = new Map<string, CartStoreGroup>();

    for (const item of cartItems) {
      const variant = item.variant;
      const product = variant.product;
      const store = product.store;

      let storeGroup = storeMap.get(store.id);
      if (!storeGroup) {
        storeGroup = {
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            pickup_location: store.pickupLocation,
            delivery_available: store.deliveryAvailable,
            delivery_fee: Number(store.deliveryFee),
          },
          items: [],
          subtotal: 0,
        };
        storeMap.set(store.id, storeGroup);
      }

      const unitPrice = Number(variant.price);
      const lineTotal = unitPrice * item.quantity;

      storeGroup.items.push({
        id: item.id,
        variant_id: variant.id,
        product_id: product.id,
        product_name: product.name,
        variant_label: variant.label,
        price: unitPrice,
        quantity: item.quantity,
        stock_quantity: variant.stockQuantity,
        is_out_of_stock: variant.stockQuantity < item.quantity,
        line_total: lineTotal,
        image_url: product.images[0]?.imageUrl || null,
      });

      storeGroup.subtotal += lineTotal;
    }

    const stores = Array.from(storeMap.values());
    const grandSubtotal = stores.reduce((acc, curr) => acc + curr.subtotal, 0);

    return {
      stores,
      total_items: cartItems.reduce((acc, curr) => acc + curr.quantity, 0),
      grand_subtotal: grandSubtotal,
    };
  }

  async addItem(userId: string, variantId: string, quantity: number) {
    if (quantity <= 0) {
      throw Errors.validation('Jumlah barang harus lebih dari 0.');
    }

    const variant = await cartRepository.findVariantForCart(variantId);
    if (!variant || !variant.isActive || variant.product.status !== 'PUBLISHED') {
      throw Errors.notFound('Varian produk tidak tersedia.');
    }

    if (variant.product.store.status !== 'ACTIVE') {
      throw Errors.badRequest('Gerai toko sedang tidak aktif menerima pesanan.');
    }

    const existing = await cartRepository.findExistingCartItem(userId, variantId);
    const newQty = (existing?.quantity || 0) + quantity;
    if (newQty > variant.stockQuantity) {
      throw Errors.insufficientStock(
        `Stok fisik tidak mencukupi (Tersisa: ${variant.stockQuantity}).`
      );
    }

    return await cartRepository.upsertCartItem(userId, variantId, quantity, newQty);
  }

  async updateItemQuantity(userId: string, cartItemId: string, quantity: number) {
    const item = await cartRepository.findCartItemWithVariant(cartItemId);
    if (!item || item.userId !== userId) {
      throw Errors.notFound('Item keranjang tidak ditemukan.');
    }

    if (quantity <= 0) {
      await cartRepository.deleteCartItem(cartItemId);
      return { deleted: true };
    }

    if (quantity > item.variant.stockQuantity) {
      throw Errors.insufficientStock(
        `Stok fisik tidak mencukupi (Tersisa: ${item.variant.stockQuantity}).`
      );
    }

    return await cartRepository.updateCartItemQuantity(cartItemId, quantity);
  }

  async removeItem(userId: string, cartItemId: string) {
    const item = await cartRepository.findCartItemById(cartItemId);
    if (!item || item.userId !== userId) {
      throw Errors.notFound('Item keranjang tidak ditemukan.');
    }

    await cartRepository.deleteCartItem(cartItemId);
    return { success: true };
  }
}

export const cartService = new CartService();
