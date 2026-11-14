import { describe, expect, it } from 'bun:test';
import { api, previewCheckout } from '../lib/api-client.js';
import { currentSession, loginAs, loginWithEmail, logout } from '../lib/mock-auth.js';

describe('Guest Cart & Multi-Store Checkout Rounding', () => {
  it('initializes guest cart as empty without leaking existing user cart', async () => {
    logout();
    expect(currentSession()).toBeNull();
    const guestCart = await api.getCart();
    expect(guestCart).toEqual([]);
  });

  it('merges guest cart items into user cart upon login', async () => {
    logout();
    // Simulate guest adding item
    const variantId = 'var-01a';
    await api.addToCart(variantId, 2);
    const guestCart = await api.getCart();
    expect(guestCart.length).toBe(1);
    expect(guestCart[0].variant_id).toBe(variantId);
    expect(guestCart[0].quantity).toBe(2);

    // Login as Budi: saveSession automatically invokes mergeGuestCart
    loginWithEmail('budi@kampus.ac.id');
    const userCart = await api.getCart();
    const mergedItem = userCart.find((c) => c.variant_id === variantId);
    expect(mergedItem).toBeDefined();
    expect(mergedItem!.quantity).toBeGreaterThanOrEqual(2);
    logout();
  });

  it('rounds multi-store voucher discount to nearest 100 for clean COD cash payment', async () => {
    loginWithEmail('budi@kampus.ac.id');
    const preview = previewCheckout({
      items: [
        { variant_id: 'var-01a', quantity: 2 },
        { variant_id: 'var-04a', quantity: 1 },
      ],
      fulfillment: {
        'store-01': { method: 'pickup' },
        'store-02': { method: 'pickup' },
      },
      voucher_code: 'HEMAT5K',
    });

    for (const storeOrder of preview.perStore) {
      expect(storeOrder.discount_amount % 100).toBe(0);
      expect(storeOrder.grand_total % 100).toBe(0);
    }
    logout();
  });
});

describe('Admin Stores Management', () => {
  it('rejects store moderation by non-admin user', async () => {
    loginAs('buyer');
    let threw = false;
    try {
      await api.getAdminStores();
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
    logout();
  });

  it('allows admin to list stores and toggle operational status', async () => {
    loginAs('admin');
    const stores = await api.getAdminStores();
    expect(stores.length).toBeGreaterThan(0);

    const first = stores[0];
    expect(first.owner_name).toBeDefined();
    expect(first.products_count).toBeGreaterThanOrEqual(0);

    // Toggle status to inactive
    const updated = await api.setStoreStatusAdmin(first.id, 'inactive');
    expect(updated.status).toBe('inactive');

    // Revert status to active
    const reverted = await api.setStoreStatusAdmin(first.id, 'active');
    expect(reverted.status).toBe('active');
    logout();
  });
});

describe('Security & Data Access Guards', () => {
  it('protects getCheckout and getOrder from unauthenticated guest access', async () => {
    logout();
    expect(api.getCheckout('co-01')).rejects.toThrow('Wajib login');
    expect(api.getOrder('ord-01')).rejects.toThrow('Wajib login');
  });

  it('allows order owner to access their own order', async () => {
    loginWithEmail('budi@kampus.ac.id');
    const res = await api.getOrder('ord-01');
    expect(res.order).toBeDefined();
    expect(res.order?.id).toBe('ord-01');
    logout();
  });

  it('getStoreProducts returns empty array for inactive store for public buyer', async () => {
    logout();
    loginAs('admin');
    await api.setStoreStatusAdmin('store-04', 'inactive');
    logout();

    // store-04 berstatus inactive
    const prods = await api.getStoreProducts('store-04');
    expect(prods).toEqual([]);
  });

  it('checkout increments voucher used_count and persists via persistVoucher', async () => {
    loginWithEmail('budi@kampus.ac.id');
    loginAs('admin');
    const vouchersBefore: any[] = await api.getAdminVouchers();
    const vBefore = vouchersBefore.find((v: any) => v.code === 'HEMAT5K');
    const countBefore = vBefore?.used_count ?? 0;

    // Login sebagai pembeli untuk checkout
    loginWithEmail('budi@kampus.ac.id');
    await api.addToCart('var-01a', 3);
    await api.checkout({
      items: [{ variant_id: 'var-01a', quantity: 3 }],
      fulfillment: {
        'store-01': { method: 'pickup' },
      },
      voucher_code: 'HEMAT5K',
    });

    // Cek kembali via admin
    loginAs('admin');
    const vouchersAfter: any[] = await api.getAdminVouchers();
    const vAfter = vouchersAfter.find((v: any) => v.code === 'HEMAT5K');
    expect(vAfter?.used_count).toBe(countBefore + 1);
    logout();
  });
});
