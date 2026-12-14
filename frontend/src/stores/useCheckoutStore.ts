import { create } from 'zustand';
import { cartService } from '../services/cart.service.js';
import { checkoutService } from '../services/checkout.service.js';
import { useCartStore } from './useCartStore.js';
import type {
  CartDetailed,
  CheckoutPreview,
  CheckoutResult,
  FulfillmentMethod,
} from '../types/index.js';

export interface StoreFulfillmentChoice {
  method: FulfillmentMethod;
  location: string;
}

interface CheckoutState {
  items: CartDetailed[];
  blockedCount: number;
  fulfillment: Record<string, StoreFulfillmentChoice>;
  voucherCode: string;
  appliedVoucherCode: string;
  buyerNote: string;
  preview: CheckoutPreview | null;
  loadingCart: boolean;
  calculating: boolean;
  submitting: boolean;
  error: string;
  initCheckout: (defaultLocation?: string) => Promise<void>;
  setStoreMethod: (storeId: string, method: FulfillmentMethod) => Promise<void>;
  setStoreLocation: (storeId: string, location: string) => void;
  setVoucherCode: (code: string) => void;
  applyVoucher: (codeOverride?: string) => Promise<boolean>;
  clearVoucher: () => Promise<void>;
  setBuyerNote: (note: string) => void;
  recalculate: (voucherOverride?: string) => Promise<CheckoutPreview | null>;
  submitCheckout: () => Promise<CheckoutResult>;
  clearError: () => void;
  reset: () => void;
}

const initialCheckoutState = {
  items: [] as CartDetailed[],
  blockedCount: 0,
  fulfillment: {} as Record<string, StoreFulfillmentChoice>,
  voucherCode: '',
  appliedVoucherCode: '',
  buyerNote: '',
  preview: null as CheckoutPreview | null,
  loadingCart: false,
  calculating: false,
  submitting: false,
  error: '',
};

export const useCheckoutStore = create<CheckoutState>((set, get) => ({
  ...initialCheckoutState,

  initCheckout: async (defaultLocation = '') => {
    set({ loadingCart: true, error: '' });
    try {
      const all = await cartService.getCartDetailed();
      const validItems = all.filter((item) => item.purchasable);
      const blockedCount = all.length - validItems.length;
      const prevFulfillment = get().fulfillment;
      const nextFulfillment: Record<string, StoreFulfillmentChoice> = {};

      for (const item of validItems) {
        if (item.store_id && !nextFulfillment[item.store_id]) {
          nextFulfillment[item.store_id] = prevFulfillment[item.store_id] ?? {
            method: 'pickup',
            location: defaultLocation,
          };
        }
      }

      set({
        items: validItems,
        blockedCount,
        fulfillment: nextFulfillment,
        loadingCart: false,
      });

      if (validItems.length > 0) {
        await get().recalculate();
      } else {
        set({ preview: null });
      }
    } catch (error) {
      set({
        loadingCart: false,
        error: error instanceof Error ? error.message : 'Gagal memuat data checkout.',
      });
    }
  },

  setStoreMethod: async (storeId, method) => {
    set((s) => ({
      fulfillment: {
        ...s.fulfillment,
        [storeId]: {
          location: s.fulfillment[storeId]?.location ?? '',
          method,
        },
      },
    }));
    await get().recalculate();
  },

  setStoreLocation: (storeId, location) => {
    set((s) => ({
      fulfillment: {
        ...s.fulfillment,
        [storeId]: {
          method: s.fulfillment[storeId]?.method ?? 'pickup',
          location,
        },
      },
    }));
  },

  setVoucherCode: (code) => {
    set({ voucherCode: code.toUpperCase() });
  },

  applyVoucher: async (codeOverride) => {
    const rawCode = (codeOverride ?? get().voucherCode).trim().toUpperCase();
    set({ voucherCode: rawCode });
    if (!rawCode) {
      set({ appliedVoucherCode: '' });
      await get().recalculate('');
      return true;
    }
    const preview = await get().recalculate(rawCode);
    if (preview) {
      set({ appliedVoucherCode: rawCode });
      return true;
    }
    return false;
  },

  clearVoucher: async () => {
    set({ voucherCode: '', appliedVoucherCode: '' });
    await get().recalculate('');
  },

  setBuyerNote: (note) => {
    set({ buyerNote: note });
  },

  recalculate: async (voucherOverride) => {
    const { items, fulfillment, appliedVoucherCode, voucherCode } = get();
    if (items.length === 0) {
      set({ preview: null, calculating: false });
      return null;
    }

    const voucherToUse =
      voucherOverride !== undefined
        ? voucherOverride
        : voucherCode.trim() || appliedVoucherCode;

    set({ calculating: true, error: '' });
    try {
      const preview = await checkoutService.validateCheckout({
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        fulfillment,
        voucher_code: voucherToUse || undefined,
      });
      set({ preview, calculating: false, appliedVoucherCode: voucherToUse });
      return preview;
    } catch (error) {
      set({
        calculating: false,
        preview: null,
        error: error instanceof Error ? error.message : 'Gagal menghitung rincian checkout.',
      });
      return null;
    }
  },

  submitCheckout: async () => {
    const { items, fulfillment, appliedVoucherCode, voucherCode, buyerNote } = get();
    if (items.length === 0) {
      throw new Error('Tidak ada produk yang dapat diproses.');
    }

    for (const [storeId, f] of Object.entries(fulfillment)) {
      if (f.method === 'merchant_delivery' && !f.location.trim()) {
        const storeName = items.find((i) => i.store_id === storeId)?.store_name ?? 'Toko';
        throw new Error(`Tentukan titik temu/lokasi antar untuk ${storeName}.`);
      }
    }

    const effectiveVoucher = voucherCode.trim() || appliedVoucherCode;
    set({ submitting: true, error: '' });
    try {
      const result = await checkoutService.checkout({
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        fulfillment,
        voucher_code: effectiveVoucher || undefined,
        buyer_note: buyerNote.trim() || undefined,
      });
      set({ ...initialCheckoutState });
      useCartStore.getState().reset();
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memproses pesanan COD.';
      set({ submitting: false, error: message });
      throw error;
    }
  },

  clearError: () => {
    set({ error: '' });
  },

  reset: () => {
    set({ ...initialCheckoutState });
  },
}));
