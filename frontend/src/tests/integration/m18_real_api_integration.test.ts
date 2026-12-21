import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '../../mocks/adapter/mock-auth.js';
import { authService } from '../../services/auth.service.js';
import { cartService } from '../../services/cart.service.js';
import { catalogService } from '../../services/catalog.service.js';
import { checkoutService } from '../../services/checkout.service.js';
import { API_BASE_URL, isMockActive, setUseMock } from '../../services/http/env.js';
import { ordersService } from '../../services/orders.service.js';

describe('M18 Real API End-to-End Integration Tests (Web to Elysia.js + MySQL)', () => {
  beforeAll(async () => {
    try {
      const res = await fetch('http://localhost:3000/health');
      const health = await res.json();
      expect(health.status).toBe('ok');
    } catch {
      throw new Error(
        'Server backend Elysia tidak dapat dijangkau di http://localhost:3000. Pastikan server aktif.'
      );
    }

    if (process.env.ALLOW_DESTRUCTIVE_TEST_SEED === 'true') {
      try {
        const seedProc = Bun.spawn(['bun', 'run', 'seed:demo'], { cwd: '../backend' });
        const exitCode = await seedProc.exited;
        expect(exitCode).toBe(0);
      } catch (error) {
        throw new Error(
          `Gagal menjalankan seed:demo sebelum integration test: ${String(error)}`,
          { cause: error }
        );
      }
    } else {
      // Aman terhadap DB dev lokal yang menyimpan akun Google nyata: hanya cek prasyarat data demo
      const catsRes = await fetch('http://localhost:3000/api/v1/categories');
      if (!catsRes.ok) {
        throw new Error(
          'Data demo belum siap di backend. Jalankan test terhadap DB terisolasi atau set ALLOW_DESTRUCTIVE_TEST_SEED=true secara sadar.'
        );
      }
    }

    setUseMock(false);
  }, 45_000);

  afterAll(() => {
    setUseMock(true);
    clearTokens();
  });

  it('1. Konfigurasi Transport & Flag: berpindah ke mode real HTTP API', () => {
    expect(isMockActive()).toBe(false);
    expect(API_BASE_URL).toContain('http://localhost:3000/api/v1');
  });

  it('2. Katalog Publik: GET /categories memuat minimal 5 kategori aktif dari MySQL', async () => {
    const cats = await catalogService.getCategories();
    expect(Array.isArray(cats)).toBe(true);
    expect(cats.length).toBeGreaterThanOrEqual(5);
    const slugs = cats.map((c) => c.slug);
    expect(slugs).toContain('makanan-minuman');
    expect(slugs).toContain('alat-tulis');
    expect(slugs).toContain('buku-akademik');
  });

  it('3. Toko Merchant: GET /stores memuat daftar gerai toko aktif dari MySQL', async () => {
    const stores = await catalogService.getStores();
    expect(Array.isArray(stores)).toBe(true);
    expect(stores.length).toBeGreaterThanOrEqual(3);
    const storeIds = stores.map((s) => s.id);
    expect(storeIds).toContain('store-01');
    expect(stores.every((s) => s.status === 'active')).toBe(true);
  });

  it('4. Produk & Varian: GET /products dan GET /products/:id membaca data riil', async () => {
    const paged = await catalogService.getProducts({ limit: 5 });
    expect(paged.data.length).toBeGreaterThan(0);
    expect(paged.total).toBeGreaterThanOrEqual(15);

    const firstProduct = paged.data[0];
    expect(firstProduct.id).toBeDefined();

    const detail = await catalogService.getProduct(firstProduct.id);
    expect(detail).not.toBeNull();
    expect(detail!.id).toBe(firstProduct.id);
    expect(Array.isArray(detail!.variants)).toBe(true);
    expect(detail!.variants.length).toBeGreaterThan(0);
  });

  it('5. Autentikasi Nyata Better Auth: POST /auth/sign-in/email menyimpan session token & memuat peran GET /me', async () => {
    clearTokens();
    const buyer = await authService.login('budi@kampus.ac.id', 'password123');
    expect(buyer).toBeDefined();
    expect(buyer.email).toBe('budi@kampus.ac.id');
    expect(buyer.role).toBe('buyer');
    expect(getAccessToken()).toBeTruthy();

    const merchant = await authService.login('siti@kantin.id', 'password123');
    expect(merchant.role).toBe('merchant');
    expect(merchant.hasStore).toBe(true);
    expect(merchant.store_id).toBe('store-01');

    const admin = await authService.login('admin@souqna.id', 'password123');
    expect(admin.role).toBe('admin');

    // Login kembali sebagai buyer untuk skenario keranjang & checkout
    const reBuyer = await authService.login('budi@kampus.ac.id', 'password123');
    expect(reBuyer.email).toBe('budi@kampus.ac.id');
    expect(getRefreshToken()).toBeNull();
  });

  it('6. Profil Pengguna: GET /me & PATCH /me menggunakan Bearer Token Interceptor', async () => {
    const me = await authService.getMe();
    expect(me).not.toBeNull();
    expect(me!.email).toBe('budi@kampus.ac.id');

    const updated = await authService.updateMe({ phone: '081299988877' });
    expect(updated.phone).toBe('081299988877');
  });

  it('7. Keranjang Belanja: POST /cart/items dan GET /cart', async () => {
    await cartService.clearCart();

    const cart = await cartService.addToCart('var-02a', 4);
    expect(Array.isArray(cart)).toBe(true);
    expect(cart.some((c) => c.variant_id === 'var-02a')).toBe(true);

    const detailed = await cartService.getCartDetailed();
    expect(detailed.length).toBeGreaterThan(0);
    const item = detailed.find((d) => d.variant_id === 'var-02a');
    expect(item).toBeDefined();
    expect(item!.quantity).toBe(4);
    expect(item!.store_id).toBe('store-01');
  });

  it('8. Validasi Checkout: POST /checkout/preview menghitung subtotal dan voucher COD', async () => {
    const preview = await checkoutService.validateCheckout({
      items: [{ variant_id: 'var-02a', quantity: 4 }],
      fulfillment: {
        'store-01': { method: 'pickup', location: 'Gedung Utama UNIDA' },
      },
      voucher_code: 'HEMAT5K',
    });

    expect(preview.subtotal).toBe(40000);
    expect(preview.discount_total).toBe(5000);
    expect(preview.grand_total).toBe(35000);
    expect(preview.perStore.length).toBeGreaterThan(0);
  });

  it('9. Transaksi Atomik Checkout COD: POST /checkout membuat pesanan di MySQL', async () => {
    const res = await checkoutService.checkout({
      items: [{ variant_id: 'var-02a', quantity: 4 }],
      fulfillment: {
        'store-01': { method: 'pickup', location: 'Gedung Utama UNIDA' },
      },
      buyer_note: 'Mohon dibungkus rapi.',
    });

    expect(res.checkout).toBeDefined();
    expect(res.checkout.id).toBeDefined();
    expect(res.orders.length).toBeGreaterThan(0);

    const orderId = res.orders[0].id;
    const orderDetail = await ordersService.getOrder(orderId);
    expect(orderDetail.order).not.toBeNull();
    expect(orderDetail.order!.id).toBe(orderId);
    expect(orderDetail.items.length).toBeGreaterThan(0);
  });

  it('10. Better Auth Session Lifecycle: HTTP 401 membersihkan token dan sign-out mencabut sesi', async () => {
    const validToken = getAccessToken();
    expect(validToken).toBeTruthy();

    // Uji 401 dengan token invalid -> membersihkan access_token lokal secara aman
    saveTokens('invalid-expired-session-token');
    await expect(ordersService.getOrders()).rejects.toThrow();
    expect(getAccessToken()).toBeNull();

    // Login kembali dan uji sign-out mencabut sesi di backend
    await authService.login('budi@kampus.ac.id', 'password123');
    const activeToken = getAccessToken();
    expect(activeToken).toBeTruthy();

    await authService.logout();
    expect(getAccessToken()).toBeNull();

    // Token lama yang sudah sign-out tidak lagi sah dipakai di backend
    saveTokens(activeToken!);
    const afterLogoutMe = await authService.getMe();
    expect(afterLogoutMe).toBeNull();
  });
});
