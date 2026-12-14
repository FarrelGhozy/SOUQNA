import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { readJson, signInTestUser, signUpTestUser, type ApiEnvelope } from '../helpers/auth.js';

interface CheckoutOrdersDto {
  orders: Array<{ order_id: string }>;
}

interface BuyerOrderSummaryDto {
  id: string;
}

interface OrderDetailDto {
  id: string;
  status: string;
  items: unknown[];
  status_history: Array<{ from_status: string; to_status: string; note: string | null }>;
}

interface OrderTransitionDto {
  order_id: string;
  status: string;
  payment_status?: string;
}

describe('Integration Test: Orders 4-Stage COD Lifecycle & Anti-IDOR API', () => {
  let buyerToken = '';
  let merchantToken = '';
  let strangerToken = '';
  let testOrderId = '';
  let testVariantId = '';
  let merchantStoreId = '';

  beforeAll(async () => {
    // 1. Login buyer (Budi)
    const buyerAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    buyerToken = buyerAuth.token;

    // 2. Login merchant (Siti - Kantin Berkah Jaya)
    const merchantAuth = await signInTestUser(app, 'siti@kantin.id', 'password123');
    merchantToken = merchantAuth.token;

    // 3. Register stranger user
    const strangerEmail = `stranger_order_${Date.now()}@unida.gontor.ac.id`;
    const strangerAuth = await signUpTestUser(app, {
      email: strangerEmail,
      password: 'Password123!',
      name: 'Stranger User',
    });
    strangerToken = strangerAuth.token;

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
    const json = await readJson<ApiEnvelope<CheckoutOrdersDto>>(res);
    expect(json.success).toBe(true);
    testOrderId = json.data.orders[0]!.order_id;
    expect(testOrderId).toBeDefined();
  });

  it('GET /api/v1/orders membaca riwayat pesanan milik pembeli', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/orders', {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<BuyerOrderSummaryDto[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.some((o) => o.id === testOrderId)).toBe(true);
  });

  it('GET /api/v1/orders/:id membaca detail pesanan lengkap beserta status history', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/orders/${testOrderId}`, {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<OrderDetailDto>>(res);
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
    const json = await readJson<ApiEnvelope<null>>(res);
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
    const json = await readJson<ApiEnvelope<OrderTransitionDto>>(res);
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
    const json = await readJson<ApiEnvelope<OrderTransitionDto>>(res);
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
    const json = await readJson<ApiEnvelope<OrderTransitionDto>>(res);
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
    const json = await readJson<ApiEnvelope<OrderTransitionDto>>(res);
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
    const jsonOrder = await readJson<ApiEnvelope<CheckoutOrdersDto>>(resOrder);
    const cancelOrderId = jsonOrder.data.orders[0]!.order_id;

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
    const cancelJson = await readJson<ApiEnvelope<OrderTransitionDto>>(cancelRes);
    expect(cancelJson.success).toBe(true);
    expect(cancelJson.data.status).toBe('CANCELLED');

    // 3. Pastikan stok 2 unit dikembalikan secara otomatis
    const restoredStock = (await prisma.productVariant.findUnique({
      where: { id: testVariantId },
    }))!.stockQuantity;
    expect(restoredStock).toBe(initialStock);
  });

  it('Audit Trail Pelunasan Awal (W2): mark-paid sebelum confirm-received tetap mencatat OrderStatusHistory', async () => {
    const createRes = await app.handle(
      new Request('http://localhost/api/v1/checkout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [{ product_variant_id: testVariantId, quantity: 1 }],
          fulfillment_options: { [merchantStoreId]: 'PICKUP' },
          handover_location: 'Kantin Utama',
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const createJson = await readJson<ApiEnvelope<CheckoutOrdersDto>>(createRes);
    const earlyOrderId = createJson.data.orders[0]!.order_id;

    await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${earlyOrderId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${earlyOrderId}/ready-for-pickup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );

    const markPaidRes = await app.handle(
      new Request(`http://localhost/api/v1/merchant/orders/${earlyOrderId}/mark-paid`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${merchantToken}` },
      })
    );
    expect(markPaidRes.status).toBe(200);
    const markPaidJson = await readJson<ApiEnvelope<OrderTransitionDto>>(markPaidRes);
    expect(markPaidJson.data.status).toBe('READY_FOR_PICKUP');
    expect(markPaidJson.data.payment_status).toBe('PAID');

    const detailRes = await app.handle(
      new Request(`http://localhost/api/v1/orders/${earlyOrderId}`, {
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    const detailJson = await readJson<ApiEnvelope<OrderDetailDto>>(detailRes);
    const paidAuditEntry = detailJson.data.status_history.find((h) =>
      h.note?.includes('Pembayaran tunai COD telah dikonfirmasi lunas oleh merchant')
    );
    expect(paidAuditEntry).toBeDefined();

    // Tutup siklus dengan confirm-received -> otomatis COMPLETED karena sudah PAID
    const recvRes = await app.handle(
      new Request(`http://localhost/api/v1/orders/${earlyOrderId}/confirm-received`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
    );
    expect(recvRes.status).toBe(200);
    const recvJson = await readJson<ApiEnvelope<OrderTransitionDto>>(recvRes);
    expect(recvJson.data.status).toBe('COMPLETED');
    expect(recvJson.data.payment_status).toBe('PAID');
  });
});
