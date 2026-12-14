import { describe, expect, it, beforeAll } from 'bun:test';
import type { ProductVariant } from '@prisma/client';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

interface PreviewResponseData {
  stores: unknown[];
  discount_total: number;
  grand_total: number;
  voucher: { code: string; discount_amount: number } | null;
}

interface ExecuteCheckoutData {
  checkout_id: string;
  checkout_code: string;
  orders: Array<{ order_id: string; store_id: string; status: string }>;
}

describe('Integration Test: Atomic Checkout COD & Rollback API', () => {
  let buyerToken = '';
  let variantA: ProductVariant | null = null;
  let variantB: ProductVariant | null = null;
  let storeAId = '';
  let storeBId = '';

  beforeAll(async () => {
    // 1. Login as buyer (Budi)
    const buyerAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    buyerToken = buyerAuth.token;

    // 2. Ambil 2 varian dari 2 toko berbeda dengan total subtotal >= 30.000
    const products = await prisma.product.findMany({
      where: { status: 'PUBLISHED', store: { status: 'ACTIVE' } },
      include: { store: true, variants: { where: { isActive: true, stockQuantity: { gt: 5 } } } },
      orderBy: { createdAt: 'asc' },
    });

    const multiStores = new Map<string, ProductVariant>();
    for (const p of products) {
      if (p.variants.length > 0 && !multiStores.has(p.storeId)) {
        multiStores.set(p.storeId, p.variants[0]!);
      }
    }

    const entries = Array.from(multiStores.entries());
    if (entries.length >= 2) {
      storeAId = entries[0]![0];
      variantA = entries[0]![1];
      storeBId = entries[1]![0];
      variantB = entries[1]![1];
    }
  });

  it('POST /api/v1/checkout/preview menghitung subtotal multi-toko dan membulatkan diskon voucher ke kelipatan 100', async () => {
    expect(variantA).toBeDefined();
    expect(variantB).toBeDefined();
    const vA = variantA!;
    const vB = variantB!;

    const fulfillmentOptions: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {
      [storeAId]: 'PICKUP',
      [storeBId]: 'MERCHANT_DELIVERY',
    };

    // Pastikan subtotal >= 30.000 agar memenuhi kupon HEMAT5K
    const qtyA = 2; // e.g. 2 x 12.000 = 24.000
    const qtyB = 1; // e.g. 1 x 35.000 = 35.000 -> Total: 59.000

    const res = await app.handle(
      new Request('http://localhost/api/v1/checkout/preview', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            { product_variant_id: vA.id, quantity: qtyA },
            { product_variant_id: vB.id, quantity: qtyB },
          ],
          fulfillment_options: fulfillmentOptions,
          voucher_code: 'HEMAT5K',
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<PreviewResponseData>>(res);
    expect(json.success).toBe(true);
    expect(json.data.stores.length).toBe(2);
    expect(json.data.discount_total % 100).toBe(0);
    expect(json.data.voucher).toBeDefined();
    expect(json.data.voucher?.code).toBe('HEMAT5K');
    expect(json.data.grand_total).toBeGreaterThan(0);
  });

  it('POST /api/v1/checkout mengeksekusi transaksi checkout atomik multi-toko (1 checkout -> 2 order)', async () => {
    const vA = variantA!;
    const vB = variantB!;
    const stockABefore = (await prisma.productVariant.findUnique({ where: { id: vA.id } }))!
      .stockQuantity;
    const stockBBefore = (await prisma.productVariant.findUnique({ where: { id: vB.id } }))!
      .stockQuantity;

    const fulfillmentOptions: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {
      [storeAId]: 'PICKUP',
      [storeBId]: 'PICKUP',
    };

    const res = await app.handle(
      new Request('http://localhost/api/v1/checkout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            { product_variant_id: vA.id, quantity: 2 },
            { product_variant_id: vB.id, quantity: 1 },
          ],
          fulfillment_options: fulfillmentOptions,
          handover_location: 'Lobi Rektorat Utama UNIDA',
          buyer_note: 'Mohon dibungkus terpisah',
          voucher_code: 'HEMAT5K',
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<ExecuteCheckoutData>>(res);
    expect(json.success).toBe(true);
    expect(json.data.checkout_id).toBeDefined();
    expect(json.data.checkout_code.startsWith('CHK-')).toBe(true);
    expect(json.data.orders.length).toBe(2);

    // Verifikasi stok terpotong secara akurat
    const stockAAfter = (await prisma.productVariant.findUnique({ where: { id: vA.id } }))!
      .stockQuantity;
    const stockBAfter = (await prisma.productVariant.findUnique({ where: { id: vB.id } }))!
      .stockQuantity;

    expect(stockAAfter).toBe(stockABefore - 2);
    expect(stockBAfter).toBe(stockBBefore - 1);
  });

  it('Atomicity Rollback: Gagal jika stok salah satu toko tidak cukup dan tidak ada stok yang terpotong', async () => {
    const vA = variantA!;
    const vB = variantB!;
    const stockABefore = (await prisma.productVariant.findUnique({ where: { id: vA.id } }))!
      .stockQuantity;
    const stockBBefore = (await prisma.productVariant.findUnique({ where: { id: vB.id } }))!
      .stockQuantity;

    const fulfillmentOptions: Record<string, 'PICKUP' | 'MERCHANT_DELIVERY'> = {
      [storeAId]: 'PICKUP',
      [storeBId]: 'PICKUP',
    };

    // Minta Toko A quantity 1 (cukup), tapi Toko B quantity melebihi stok (gagal)
    const res = await app.handle(
      new Request('http://localhost/api/v1/checkout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${buyerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            { product_variant_id: vA.id, quantity: 1 },
            { product_variant_id: vB.id, quantity: stockBBefore + 9999 },
          ],
          fulfillment_options: fulfillmentOptions,
          handover_location: 'Lobi Rektorat',
        }),
      })
    );

    expect(res.status).toBe(400);
    const json = await readJson<ApiEnvelope<null>>(res);
    expect(json.success).toBe(false);

    // Pastikan stok A TIDAK berkurang karena transaksi di-rollback secara atomik
    const stockAAfter = (await prisma.productVariant.findUnique({ where: { id: vA.id } }))!
      .stockQuantity;
    const stockBAfter = (await prisma.productVariant.findUnique({ where: { id: vB.id } }))!
      .stockQuantity;

    expect(stockAAfter).toBe(stockABefore);
    expect(stockBAfter).toBe(stockBBefore);
  });

  it('Race Condition & Concurrency: Dua checkout konkuren untuk stok terbatas tidak pernah oversell', async () => {
    // 1. Buat varian khusus dengan stok tepat 1
    const product = await prisma.product.findFirst({
      where: { status: 'PUBLISHED', store: { status: 'ACTIVE' } },
      include: { store: true },
    });
    expect(product).toBeDefined();

    const limitedVariant = await prisma.productVariant.create({
      data: {
        productId: product!.id,
        label: 'Limited Stock 1 Test',
        price: 15000,
        stockQuantity: 1,
        isActive: true,
      },
    });

    const fulfillmentOptions = { [product!.storeId]: 'PICKUP' };

    // 2. Tembakkan dua checkout secara konkuren (Promise.all)
    const runCheckout = () =>
      app.handle(
        new Request('http://localhost/api/v1/checkout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${buyerToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            items: [{ product_variant_id: limitedVariant.id, quantity: 1 }],
            fulfillment_options: fulfillmentOptions,
            handover_location: 'Gedung Utama',
          }),
        })
      );

    const [res1, res2] = await Promise.all([runCheckout(), runCheckout()]);
    const statuses = [res1.status, res2.status].sort();

    // Tepat 1 request berhasil (200) dan 1 request ditolak (400)
    expect(statuses[0]).toBe(200);
    expect(statuses[1]).toBe(400);

    // Stok akhir harus tepat 0 (tidak pernah tembus negatif)
    const finalVariant = await prisma.productVariant.findUnique({
      where: { id: limitedVariant.id },
    });
    expect(finalVariant!.stockQuantity).toBe(0);

    // Bersihkan varian tes
    await prisma.productVariant.delete({ where: { id: limitedVariant.id } });
  });
});
