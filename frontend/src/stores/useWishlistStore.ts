import { create } from 'zustand';
import { wishlistService } from '../services/wishlist.service.js';
import type { WishlistItem } from '../types/index.js';

interface WishlistState {
  items: WishlistItem[];
  productIds: Record<string, boolean>;
  loading: boolean;
  hasLoaded: boolean;
  togglingIds: Record<string, boolean>;
  loadWishlist: () => Promise<WishlistItem[]>;
  toggleWishlist: (productId: string) => Promise<{ added: boolean }>;
  reset: () => void;
}

function buildProductIdMap(items: WishlistItem[]): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const item of items) {
    if (item.product_id) {
      map[item.product_id] = true;
    }
  }
  return map;
}

export const useWishlistStore = create<WishlistState>((set, get) => ({
  items: [],
  productIds: {},
  loading: false,
  hasLoaded: false,
  togglingIds: {},

  loadWishlist: async () => {
    set({ loading: true });
    try {
      const items = await wishlistService.getWishlist();
      set({
        items,
        productIds: buildProductIdMap(items),
        loading: false,
        hasLoaded: true,
      });
      return items;
    } catch {
      set({ loading: false });
      return [];
    }
  },

  toggleWishlist: async (productId) => {
    const currentlyWishlisted = Boolean(get().productIds[productId]);
    set((s) => ({ togglingIds: { ...s.togglingIds, [productId]: true } }));
    try {
      const items = currentlyWishlisted
        ? await wishlistService.removeFromWishlist(productId)
        : await wishlistService.addToWishlist(productId);
      set({
        items,
        productIds: buildProductIdMap(items),
        hasLoaded: true,
      });
      return { added: !currentlyWishlisted };
    } finally {
      set((s) => {
        const next = { ...s.togglingIds };
        delete next[productId];
        return { togglingIds: next };
      });
    }
  },

  reset: () => {
    set({
      items: [],
      productIds: {},
      loading: false,
      hasLoaded: false,
      togglingIds: {},
    });
  },
}));
