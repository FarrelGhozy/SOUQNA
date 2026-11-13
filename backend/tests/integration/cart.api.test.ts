import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';

describe('Integration Test: Cart Operations & Anti-IDOR API', () => {
  let userAToken = '';
  let userBToken = '';
  let targetVariantId = '';
  let targetVariantStock = 0;
  let cartItemId = '';

  beforeAll(async () => {
    // 1. Login user A (Budi)
    const resA = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'budi@kampus.ac.id', password: 'password123' }),
      })
    );
    const jsonA: any = await resA.json();
    userAToken = jsonA.data.access_token;

    // 2. Register/Login user B (Pengguna terpisah untuk Anti-IDOR)
    const userBEmail = `user_b_${Date.now()}@unida.gontor.ac.id`;
    const resB = await app.handle(
      new Request('http://localhost/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userBEmail,
          password: 'Password123!',
          full_name: 'User B Tester',
        }),
      })
    );
    const jsonB: any = await resB.json();
    userBToken = jsonB.data.access_token;

    // 3. Find an active variant with stock
    const variant = await prisma.productVariant.findFirst({
      where: {
        isActive: true,
        stockQuantity: { gt: 5 },
        product: { status: 'PUBLISHED', store: { status: 'ACTIVE' } },
      },
    });
    if (variant) {
      targetVariantId = variant.id;
      targetVariantStock = variant.stockQuantity;
    }
  });

  it('GET /api/v1/cart membaca keranjang pembeli A terkelompok per toko', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/cart', {
        headers: { Authorization: `Bearer ${userAToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data.stores)).toBe(true);
  });

  it('POST /api/v1/cart/items berhasil menambahkan varian ke keranjang', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/cart/items', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_variant_id: targetVariantId,
          quantity: 2,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.id).toBeDefined();
    cartItemId = json.data.id;
  });

  it('POST /api/v1/cart/items menolak kuantitas melebihi stok fisik varian', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/cart/items', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product_variant_id: targetVariantId,
          quantity: targetVariantStock + 9999,
        }),
      })
    );
    expect(res.status).toBe(400);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('INSUFFICIENT_STOCK');
  });

  it('PATCH /api/v1/cart/items/:id berhasil mengubah kuantitas item keranjang', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/cart/items/${cartItemId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userAToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quantity: 3 }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.quantity).toBe(3);
  });

  it('Anti-IDOR: Pembeli B dilarang mengubah kuantitas item keranjang Pembeli A', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/cart/items/${cartItemId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${userBToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ quantity: 1 }),
      })
    );
    expect(res.status).toBe(404); // Scoped to userId, item milik user lain dianggap not found
    const json: any = await res.json();
    expect(json.success).toBe(false);
  });

  it('Anti-IDOR: Pembeli B dilarang menghapus item keranjang Pembeli A', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/cart/items/${cartItemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${userBToken}` },
      })
    );
    expect(res.status).toBe(404);
  });

  it('DELETE /api/v1/cart/items/:id berhasil menghapus item dari keranjang pemilik asli', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/cart/items/${cartItemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${userAToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
  });
});
