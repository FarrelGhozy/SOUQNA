import { describe, expect, it, beforeAll } from 'bun:test';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/db.js';

describe('Integration Test: Admin RBAC, Moderation & Audit Logs API', () => {
  let adminToken = '';
  let normalUserToken = '';
  let sampleStoreId = '';
  let sampleProductId = '';

  beforeAll(async () => {
    // 1. Login normal user (Budi)
    const resUser = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'budi@kampus.ac.id', password: 'password123' }),
      })
    );
    const jsonUser: any = await resUser.json();
    normalUserToken = jsonUser.data.access_token;

    // 2. Login administrator
    const resAdmin = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@souqna.id', password: 'password123' }),
      })
    );
    const jsonAdmin: any = await resAdmin.json();
    adminToken = jsonAdmin.data.access_token;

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
    const json: any = await res.json();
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
    const json: any = await res.json();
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
    const json: any = await res.json();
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
    const json: any = await res.json();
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
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(1);
  });
});
