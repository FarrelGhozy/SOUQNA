import { describe, expect, it } from 'bun:test';
import { previewCheckout } from '../mocks/adapter/cart-checkout.adapter.js';
import { currentSession, loginAs, loginWithEmail, logout } from '../mocks/adapter/mock-auth.js';
import { adminService } from '../services/admin.service.js';
import { cartService } from '../services/cart.service.js';
import { catalogService } from '../services/catalog.service.js';
import { checkoutService } from '../services/checkout.service.js';
import { ordersService } from '../services/orders.service.js';

describe('Guest Cart & Multi-Store Checkout Rounding', () => {
  it('initializes guest cart as empty without leaking existing user cart', async () => {
    logout();
    expect(currentSession()).toBeNull();
    const guestCart = await cartService.getCart();
    expect(guestCart).toEqual([]);
  });

  it('merges guest cart items into user cart upon login', async () => {
    logout();
    const variantId = 'var-01a';
    await cartService.addToCart(variantId, 2);
    const guestCart = await cartService.getCart();
    expect(guestCart.length).toBe(1);
    expect(guestCart[0].variant_id).toBe(variantId);
    expect(guestCart[0].quantity).toBe(2);

    loginWithEmail('budi@kampus.ac.id');
    const userCart = await cartService.getCart();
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
      await adminService.getAdminStores();
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
    logout();
  });

  it('allows admin to list stores and toggle operational status', async () => {
    loginAs('admin');
    const stores = await adminService.getAdminStores();
    expect(stores.length).toBeGreaterThan(0);

    const first = stores[0];
    expect(first.owner_name).toBeDefined();
    expect(first.products_count).toBeGreaterThanOrEqual(0);

    const updated = await adminService.setStoreStatusAdmin(first.id, 'inactive');
    expect(updated.status).toBe('inactive');

    const reverted = await adminService.setStoreStatusAdmin(first.id, 'active');
    expect(reverted.status).toBe('active');
    logout();
  });
});

describe('Security & Data Access Guards', () => {
  it('protects getCheckout and getOrder from unauthenticated guest access', async () => {
    logout();
    await expect(checkoutService.getCheckout('co-01')).rejects.toThrow('Wajib login');
    await expect(ordersService.getOrder('ord-01')).rejects.toThrow('Wajib login');
  });

  it('allows order owner to access their own order', async () => {
    loginWithEmail('budi@kampus.ac.id');
    const res = await ordersService.getOrder('ord-01');
    expect(res.order).toBeDefined();
    expect(res.order?.id).toBe('ord-01');
    logout();
  });

  it('getStoreProducts returns empty array for inactive store for public buyer', async () => {
    logout();
    loginAs('admin');
    await adminService.setStoreStatusAdmin('store-04', 'inactive');
    logout();

    const prods = await catalogService.getStoreProducts('store-04');
    expect(prods).toEqual([]);
  });

  it('checkout increments voucher used_count and persists via persistVoucher', async () => {
    loginWithEmail('budi@kampus.ac.id');
    loginAs('admin');
    const vouchersBefore = await adminService.getAdminVouchers();
    const vBefore = vouchersBefore.find((v) => v.code === 'HEMAT5K');
    const countBefore = vBefore?.used_count ?? 0;

    loginWithEmail('budi@kampus.ac.id');
    await cartService.addToCart('var-01a', 3);
    await checkoutService.checkout({
      items: [{ variant_id: 'var-01a', quantity: 3 }],
      fulfillment: {
        'store-01': { method: 'pickup' },
      },
      voucher_code: 'HEMAT5K',
    });

    loginAs('admin');
    const vouchersAfter = await adminService.getAdminVouchers();
    const vAfter = vouchersAfter.find((v) => v.code === 'HEMAT5K');
    expect(vAfter?.used_count).toBe(countBefore + 1);
    logout();
  });
});
