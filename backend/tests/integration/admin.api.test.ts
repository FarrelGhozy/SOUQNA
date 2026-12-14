import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

describe('Integration Test: Admin RBAC, Moderation & Audit Logs API', () => {
  let adminToken = '';
  let normalUserToken = '';
  let sampleStoreId = '';
  let sampleProductId = '';

  beforeAll(async () => {
    const userAuth = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    normalUserToken = userAuth.token;

    const adminAuth = await signInTestUser(app, 'admin@souqna.id', 'password123');
    adminToken = adminAuth.token;

    // 3. Sample store & product
    const store = await prisma.store.findFirst();
    if (store) sampleStoreId = store.id;

    const product = await prisma.product.findFirst();
    if (product) sampleProductId = product.id;
  });

  it('RBAC Guard: Pengguna biasa ditolak dengan 403 FORBIDDEN saat mengakses dashboard admin', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/admin/dashboard', {
        headers: { Authorization: `Bearer ${normalUserToken}` },
      })
    );
    expect(res.status).toBe(403);
    const json = await readJson<ApiEnvelope<null>>(res);
    expect(json.success).toBe(false);
    expect(json.code).toBe('FORBIDDEN');
  });

  it('GET /api/v1/admin/dashboard berhasil diakses oleh administrator', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/admin/dashboard', {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<
      ApiEnvelope<{ active_users: number; active_stores: number; total_orders: number }>
    >(res);
    expect(json.success).toBe(true);
    expect(json.data.active_users).toBeGreaterThanOrEqual(1);
    expect(json.data.active_stores).toBeGreaterThanOrEqual(1);
    expect(json.data.total_orders).toBeGreaterThanOrEqual(1);
  });

  it('PATCH /api/v1/admin/stores/:id/status memoderasi status toko dan mencatat audit log', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/admin/stores/${sampleStoreId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'ACTIVE',
          note: 'Verifikasi kepatuhan operasional kampus UNIDA',
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ status: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('ACTIVE');
  });

  it('PATCH /api/v1/admin/products/:id/status memoderasi status produk civitas', async () => {
    const res = await app.handle(
      new Request(`http://localhost/api/v1/admin/products/${sampleProductId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'PUBLISHED',
          note: 'Produk telah diverifikasi sesuai etika kampus',
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ status: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('PUBLISHED');
  });

  it('GET /api/v1/admin/audit-logs mengambil catatan log audit moderasi', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/admin/audit-logs?limit=10', {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<unknown[]>>(res);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(1);
  });

  it('DELETE /api/v1/admin/users/:id menolak penghapusan admin dan user dengan pesanan aktif', async () => {
    // 1. Ditolak jika menghapus admin
    const adminUser = await prisma.user.findFirst({
      where: { email: 'admin@souqna.id' },
    });
    const delAdminRes = await app.handle(
      new Request(`http://localhost/api/v1/admin/users/${adminUser?.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(delAdminRes.status).toBe(400);

    // 2. Buat user dummy yang memiliki pesanan aktif
    const dummyUser = await prisma.user.create({
      data: {
        email: `delete.test.${Date.now()}@kampus.ac.id`,
        name: 'User Untuk Dihapus',
        profile: { create: { fullName: 'User Untuk Dihapus' } },
      },
    });

    // Buat checkout & pesanan pending untuk dummyUser
    const checkout = await prisma.checkout.create({
      data: {
        buyerId: dummyUser.id,
        checkoutCode: 'CHK-' + Date.now(),
        subtotal: 15000,
        discountTotal: 0,
        grandTotal: 15000,
      },
    });

    const order = await prisma.order.create({
      data: {
        checkoutId: checkout.id,
        buyerId: dummyUser.id,
        storeId: sampleStoreId,
        buyerNameSnapshot: 'User Untuk Dihapus',
        buyerPhoneSnapshot: '08123456789',
        handoverLocationSnapshot: 'Depan Gedung Utama UNIDA',
        subtotal: 15000,
        discountAmount: 0,
        deliveryFee: 0,
        grandTotal: 15000,
        deliveryMethod: 'PICKUP',
        status: 'PENDING_MERCHANT_CONFIRMATION',
      },
    });

    // Coba hapus saat pesanan masih pending -> wajib 400 gagal
    const delActiveRes = await app.handle(
      new Request(`http://localhost/api/v1/admin/users/${dummyUser.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(delActiveRes.status).toBe(400);
    const delActiveJson = await readJson<ApiEnvelope<null>>(delActiveRes);
    expect(delActiveJson.message).toContain('pesanan COD aktif');

    // Selesaikan pesanan agar tidak aktif lagi
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'COMPLETED' },
    });

    // Sekarang hapus -> berhasil dan teranonimisasi
    const delSuccessRes = await app.handle(
      new Request(`http://localhost/api/v1/admin/users/${dummyUser.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(delSuccessRes.status).toBe(200);
    const delSuccessJson = await readJson<ApiEnvelope<{ ok: boolean; message: string }>>(delSuccessRes);
    expect(delSuccessJson.success).toBe(true);

    // Verifikasi profil pengguna teranonimisasi dan dinonaktifkan di DB
    const checkUser = await prisma.user.findUnique({
      where: { id: dummyUser.id },
      include: { profile: true },
    });
    expect(checkUser?.isActive).toBe(false);
    expect(checkUser?.profile?.fullName).toBe('Pengguna Dinonaktifkan (Anonim)');
  });

  it('PATCH /api/v1/admin/users/:id/status menonaktifkan pengguna dan mencabut sesi aktif', async () => {
    const target = await prisma.user.create({
      data: {
        email: `deactivate-test-${Date.now()}@unida.gontor.ac.id`,
        name: 'Deactivate Test User',
        isActive: true,
      },
    });

    const sessionRecord = await prisma.session.create({
      data: {
        userId: target.id,
        token: `session-token-${Date.now()}`,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });

    const res = await app.handle(
      new Request(`http://localhost/api/v1/admin/users/${target.id}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ is_active: false }),
      })
    );
    expect(res.status).toBe(200);

    const updatedUser = await prisma.user.findUnique({ where: { id: target.id } });
    expect(updatedUser?.isActive).toBe(false);

    const remainingSession = await prisma.session.findUnique({ where: { id: sessionRecord.id } });
    expect(remainingSession).toBeNull();
  });
});
