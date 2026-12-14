import { create } from 'zustand';
import { cartService } from '../services/cart.service.js';
import type { CartDetailed, CartLine } from '../types/index.js';

interface CartState {
  lines: CartLine[];
  detailed: CartDetailed[];
  totalCount: number;
  loading: boolean;
  detailedLoading: boolean;
  mutatingIds: Record<string, boolean>;
  loadCart: () => Promise<CartLine[]>;
  loadCartDetailed: () => Promise<CartDetailed[]>;
  addItem: (variantId: string, quantity?: number) => Promise<CartLine[]>;
  updateQty: (lineId: string, quantity: number) => Promise<CartLine[]>;
  removeItem: (lineId: string) => Promise<CartLine[]>;
  clearCart: () => Promise<CartLine[]>;
  reset: () => void;
}

function sumQuantity(lines: CartLine[]): number {
  return lines.reduce((sum, item) => sum + item.quantity, 0);
}

export const useCartStore = create<CartState>((set, get) => ({
  lines: [],
  detailed: [],
  totalCount: 0,
  loading: false,
  detailedLoading: false,
  mutatingIds: {},

  loadCart: async () => {
    set({ loading: true });
    try {
      const lines = await cartService.getCart();
      set({ lines, totalCount: sumQuantity(lines), loading: false });
      return lines;
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  loadCartDetailed: async () => {
    set({ detailedLoading: true });
    try {
      const detailed = await cartService.getCartDetailed();
      const lines: CartLine[] = detailed.map((item) => ({
        id: item.id,
        variant_id: item.variant_id,
        quantity: item.quantity,
      }));
      set({
        detailed,
        lines,
        totalCount: sumQuantity(lines),
        detailedLoading: false,
      });
      return detailed;
    } catch (error) {
      set({ detailedLoading: false });
      throw error;
    }
  },

  addItem: async (variantId, quantity = 1) => {
    const lines = await cartService.addToCart(variantId, quantity);
    set({ lines, totalCount: sumQuantity(lines) });
    if (get().detailed.length > 0) {
      void get().loadCartDetailed().catch(() => {});
    }
    return lines;
  },

  updateQty: async (lineId, quantity) => {
    set((s) => ({ mutatingIds: { ...s.mutatingIds, [lineId]: true } }));
    try {
      const lines = await cartService.updateCartItemQty(lineId, quantity);
      set({ lines, totalCount: sumQuantity(lines) });
      if (get().detailed.length > 0) {
        await get().loadCartDetailed();
      }
      return lines;
    } finally {
      set((s) => {
        const next = { ...s.mutatingIds };
        delete next[lineId];
        return { mutatingIds: next };
      });
    }
  },

  removeItem: async (lineId) => {
    set((s) => ({ mutatingIds: { ...s.mutatingIds, [lineId]: true } }));
    try {
      const lines = await cartService.removeCartItem(lineId);
      set({ lines, totalCount: sumQuantity(lines) });
      if (get().detailed.length > 0) {
        await get().loadCartDetailed();
      }
      return lines;
    } finally {
      set((s) => {
        const next = { ...s.mutatingIds };
        delete next[lineId];
        return { mutatingIds: next };
      });
    }
  },

  clearCart: async () => {
    const lines = await cartService.clearCart();
    set({ lines: [], detailed: [], totalCount: 0, mutatingIds: {} });
    return lines;
  },

  reset: () => {
    set({
      lines: [],
      detailed: [],
      totalCount: 0,
      loading: false,
      detailedLoading: false,
      mutatingIds: {},
    });
  },
}));
