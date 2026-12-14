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
  location?: string;
}

interface CheckoutState {
  items: CartDetailed[];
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
      const items = await cartService.getCartDetailed();
      const prevFulfillment = get().fulfillment;
      const nextFulfillment: Record<string, StoreFulfillmentChoice> = {};

      for (const item of items) {
        if (!nextFulfillment[item.store_id]) {
          nextFulfillment[item.store_id] = prevFulfillment[item.store_id] ?? {
            method: 'pickup',
            location: defaultLocation,
          };
        }
      }

      set({ items, fulfillment: nextFulfillment, loadingCart: false });
      if (items.length > 0) {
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
          ...s.fulfillment[storeId],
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
    set({ voucherCode: code });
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
    const { items, fulfillment, appliedVoucherCode } = get();
    if (items.length === 0) {
      set({ preview: null, calculating: false });
      return null;
    }

    const voucherToUse = voucherOverride !== undefined ? voucherOverride : appliedVoucherCode;
    set({ calculating: true, error: '' });
    try {
      const preview = await checkoutService.validateCheckout({
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        fulfillment,
        voucher_code: voucherToUse || undefined,
      });
      set({ preview, calculating: false });
      return preview;
    } catch (error) {
      set({
        calculating: false,
        error: error instanceof Error ? error.message : 'Gagal menghitung rincian checkout.',
      });
      return null;
    }
  },

  submitCheckout: async () => {
    const { items, fulfillment, appliedVoucherCode, buyerNote } = get();
    set({ submitting: true, error: '' });
    try {
      const result = await checkoutService.checkout({
        items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        fulfillment,
        voucher_code: appliedVoucherCode || undefined,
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
