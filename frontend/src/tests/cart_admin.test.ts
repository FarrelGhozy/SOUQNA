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
});
