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

  it('5. Autentikasi Nyata: POST /auth/login menyimpan JWT access_token & refresh_token', async () => {
    clearTokens();
    const user = await authService.login('budi@kampus.ac.id', 'password123');
    expect(user).toBeDefined();
    expect(user.email).toBe('budi@kampus.ac.id');
    expect(user.role).toBe('buyer');

    const accessToken = getAccessToken();
    const refreshToken = getRefreshToken();
    expect(accessToken).toBeTruthy();
    expect(refreshToken).toBeTruthy();
    expect(typeof accessToken).toBe('string');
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

  it('10. HTTP Response Interceptor: Menangani 401 Unauthorized via /auth/refresh otomatis', async () => {
    const validRefreshToken = getRefreshToken();
    expect(validRefreshToken).toBeTruthy();

    saveTokens('invalid-expired-jwt-token-testing', validRefreshToken!);

    const orders = await ordersService.getOrders();
    expect(Array.isArray(orders)).toBe(true);

    const newAccessToken = getAccessToken();
    expect(newAccessToken).toBeTruthy();
    expect(newAccessToken).not.toBe('invalid-expired-jwt-token-testing');
  });
});
