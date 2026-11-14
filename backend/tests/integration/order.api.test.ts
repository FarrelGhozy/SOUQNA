import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';

describe('Integration Test: Orders 4-Stage COD Lifecycle & Anti-IDOR API', () => {
  let buyerToken = '';
  let merchantToken = '';
  let strangerToken = '';
  let testOrderId = '';
  let testVariantId = '';
  let merchantStoreId = '';

  beforeAll(async () => {
    // 1. Login buyer (Budi)
    const resBuyer = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'budi@kampus.ac.id', password: 'password123' }),
      })
    );
    const jsonBuyer: any = await resBuyer.json();
    buyerToken = jsonBuyer.data.access_token;

    // 2. Login merchant (Siti - Kantin Berkah Jaya)
    const resMerchant = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'siti@kantin.id', password: 'password123' }),
      })
    );
    const jsonMerchant: any = await resMerchant.json();
    merchantToken = jsonMerchant.data.access_token;

    // 3. Register stranger user
    const strangerEmail = `stranger_order_${Date.now()}@unida.gontor.ac.id`;
    const resStranger = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: strangerEmail,
          password: 'Password123!',
          full_name: 'Stranger User',
        }),
      })
    );
    const jsonStranger: any = await resStranger.json();
    strangerToken = jsonStranger.data.access_token;

    // 4. Cari varian aktif milik toko Siti dengan stok tersedia
    const variant = await prisma.productVariant.findFirst({
      where: {
        isActive: true,
        stockQuantity: { gt: 2 },
        product: {
          status: 'PUBLISHED',
          store: { owner: { email: 'siti@kantin.id' } },
        },
      },
      include: { product: true },
    });

    if (variant) {
      merchantStoreId = variant.product.storeId;
      testVariantId = variant.id;
    }
  });

  it('Membuat pesanan baru untuk siklus 4-tahap COD', async () => {
    expect(testVariantId).toBeDefined();
    expect(merchantStoreId).toBeDefined();

    const res = await app.handle(
      new Request('http://localhost/api/v1/checkout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ product_variant_id: testVariantId, quantity: 1 }],
          fulfillment_options: { [merchantStoreId]: 'PICKUP' },
          handover_location: 'Kantin Utama Kampus Siman',
        }),
      })
    );

    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    testOrderId = json.data.orders[0].order_id;
    expect(testOrderId).toBeDefined();
  });

  it('GET /api/v1/orders membaca riwayat pesanan milik pembeli', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/orders', {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.some((o: any) => o.id === testOrderId)).toBe(true);
  });

  it('GET /api/v1/orders/:id membaca detail pesanan lengkap beserta status history', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/orders/${testOrderId}`, {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.id).toBe(testOrderId);
    expect(json.data.status).toBe('PENDING_MERCHANT_CONFIRMATION');
    expect(Array.isArray(json.data.items)).toBe(true);
    expect(Array.isArray(json.data.status_history)).toBe(true);
  });

  it('Anti-IDOR: Pengguna lain dilarang membaca detail pesanan bukan miliknya', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/orders/${testOrderId}`, {
        headers: { Authorization: `Bearer ${strangerToken}` },
      })
    );
    expect(res.status).toBe(403);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('FORBIDDEN');
  });

  it('Tahap 1 -> 2: Penjual menerima pesanan masuk (ACCEPTED)', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${testOrderId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('ACCEPTED');
  });

  it('Tahap 2 -> 3: Penjual menyiapkan barang dan menandai siap diambil (READY_FOR_PICKUP)', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${testOrderId}/ready-for-pickup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('READY_FOR_PICKUP');
  });

  it('Tahap 3 -> 3.5: Pembeli mengonfirmasi serah terima barang COD (RECEIVED_BY_BUYER & UNPAID)', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/orders/${testOrderId}/confirm-received`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('RECEIVED_BY_BUYER');
    expect(json.data.payment_status).toBe('UNPAID');
  });

  it('Tahap 3.5 -> 4: Penjual menandai pembayaran tunai COD telah lunas (COMPLETED & PAID)', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${testOrderId}/mark-paid`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('COMPLETED');
    expect(json.data.payment_status).toBe('PAID');
  });

  it('Guard Merchant: Menolak transisi ilegal jika from!=ACCEPTED atau sudah lunas', async () => {
    // Pesanan testOrderId sudah COMPLETED, coba ready-for-pickup lagi
    const res = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${testOrderId}/ready-for-pickup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(res.status).toBe(400);

    // Coba mark-paid lagi saat sudah PAID
    const resPaid = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${testOrderId}/mark-paid`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(resPaid.status).toBe(400);
  });

  it('Pembatalan Pesanan oleh Pembeli & Pengembalian Stok Varian', async () => {
    // 1. Buat pesanan baru yang masih status pending
    const initialStock = (await prisma.productVariant.findUnique({
      where: { id: testVariantId },
    }))!.stockQuantity;

    const resOrder = await app.handle(
      new Request('http://localhost/api/v1/checkout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ product_variant_id: testVariantId, quantity: 2 }],
          fulfillment_options: { [merchantStoreId]: 'PICKUP' },
          handover_location: 'Gedung Lama',
        }),
      })
    );
    const jsonOrder: any = await resOrder.json();
    const cancelOrderId = jsonOrder.data.orders[0].order_id;

    // Stok berkurang 2
    const intermediateStock = (await prisma.productVariant.findUnique({
      where: { id: testVariantId },
    }))!.stockQuantity;
    expect(intermediateStock).toBe(initialStock - 2);

    // 2. Batalkan pesanan
    const cancelRes = await app.handle(
      new Request(`http://localhost/api/v1/orders/${cancelOrderId}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ note: 'Berubah pikiran mau ganti produk lain' }),
      })
    );
    expect(cancelRes.status).toBe(200);
    const cancelJson: any = await cancelRes.json();
    expect(cancelJson.success).toBe(true);
    expect(cancelJson.data.status).toBe('CANCELLED');

    // 3. Pastikan stok 2 unit dikembalikan secara otomatis
    const restoredStock = (await prisma.productVariant.findUnique({
      where: { id: testVariantId },
    }))!.stockQuantity;
    expect(restoredStock).toBe(initialStock);
  });
});
