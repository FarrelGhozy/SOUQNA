import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { useAuthStore } from '../stores/useAuthStore.js';
import { useCartStore } from '../stores/useCartStore.js';
import { useChatStore } from '../stores/useChatStore.js';
import { useCheckoutStore } from '../stores/useCheckoutStore.js';
import { toast, useUIStore } from '../stores/useUIStore.js';
import { useWishlistStore } from '../stores/useWishlistStore.js';

describe('Zustand Stores Architecture & Account Isolation', () => {
  beforeEach(async () => {
    await useAuthStore.getState().logout();
    useUIStore.getState().clearToasts();
    useCartStore.getState().reset();
    useWishlistStore.getState().reset();
    useCheckoutStore.getState().reset();
    useChatStore.getState().reset();
  });

  afterEach(async () => {
    await useAuthStore.getState().logout();
    useUIStore.getState().clearToasts();
  });

  it('useUIStore manages toast notifications and clears timers cleanly', () => {
    const id1 = useUIStore.getState().addToast('Berhasil disimpan', 'success');
    toast.warning('Periksa kembali form');
    expect(useUIStore.getState().toasts.length).toBe(2);

    useUIStore.getState().removeToast(id1);
    expect(useUIStore.getState().toasts.length).toBe(1);
    expect(useUIStore.getState().toasts[0]?.type).toBe('warning');

    useUIStore.getState().clearToasts();
    expect(useUIStore.getState().toasts).toEqual([]);
  });

  it('useCartStore tracks totalCount accurately across add, update, remove, and clear', async () => {
    useAuthStore.getState().loginAs('buyer');
    await useCartStore.getState().clearCart();

    await useCartStore.getState().addItem('var-01a', 2);
    expect(useCartStore.getState().totalCount).toBe(2);

    const lineId = useCartStore.getState().lines[0].id;
    await useCartStore.getState().updateQty(lineId, 4);
    expect(useCartStore.getState().totalCount).toBe(4);

    await useCartStore.getState().removeItem(lineId);
    expect(useCartStore.getState().totalCount).toBe(0);
    expect(useCartStore.getState().lines).toEqual([]);
  });

  it('useWishlistStore maintains O(1) productIds map across toggles', async () => {
    useAuthStore.getState().loginAs('buyer');
    await useWishlistStore.getState().loadWishlist();

    const firstToggle = await useWishlistStore.getState().toggleWishlist('prod-02');
    expect(firstToggle.added).toBe(true);
    expect(useWishlistStore.getState().productIds['prod-02']).toBe(true);

    const secondToggle = await useWishlistStore.getState().toggleWishlist('prod-02');
    expect(secondToggle.added).toBe(false);
    expect(useWishlistStore.getState().productIds['prod-02']).toBeUndefined();
  });

  it('useCheckoutStore validates delivery location and completes split COD order', async () => {
    await useAuthStore.getState().login('budi@kampus.ac.id', 'password123');
    await useCartStore.getState().clearCart();
    await useCartStore.getState().addItem('var-01a', 2);

    await useCheckoutStore.getState().initCheckout('Asrama Ibnu Sina');
    expect(useCheckoutStore.getState().items.length).toBe(1);
    expect(useCheckoutStore.getState().preview?.subtotal).toBe(24000);

    await useCheckoutStore.getState().setStoreMethod('store-01', 'merchant_delivery');
    useCheckoutStore.getState().setStoreLocation('store-01', '   ');
    await expect(useCheckoutStore.getState().submitCheckout()).rejects.toThrow('Tentukan titik temu');

    useCheckoutStore.getState().setStoreLocation('store-01', 'Depan Masjid Jami');
    const result = await useCheckoutStore.getState().submitCheckout();
    expect(result.orders.length).toBe(1);
    expect(useCartStore.getState().totalCount).toBe(0);
  });

  it('useAuthStore isolates and resets user-scoped stores when switching or logging out', async () => {
    useAuthStore.getState().loginAs('buyer');
    await useWishlistStore.getState().toggleWishlist('prod-03');
    useCheckoutStore.getState().setVoucherCode('HEMAT5K');

    expect(useWishlistStore.getState().productIds['prod-03']).toBe(true);
    expect(useCheckoutStore.getState().voucherCode).toBe('HEMAT5K');

    // Switch account via loginAs
    useAuthStore.getState().loginAs('merchant');
    expect(useAuthStore.getState().user?.role).toBe('merchant');
    expect(useCheckoutStore.getState().voucherCode).toBe('');
    expect(useWishlistStore.getState().items).toEqual([]);

    // Logout resets everything
    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().sellerMode).toBe(false);
    expect(useChatStore.getState().threads).toEqual([]);
  });
});
