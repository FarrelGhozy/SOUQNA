import { describe, expect, it } from 'bun:test';
import { app } from '../app.js';

describe('SOUQNA Backend API Integration Tests', () => {
  it('GET /health returns 200 OK', async () => {
    const res = await app.handle(new Request('http://localhost/health'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.status).toBe('ok');
    expect(json.framework).toBe('Elysia.js');
  });

  it('GET /api/v1/categories returns active categories', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/categories'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(6);
  });

  it('GET /api/v1/stores returns active stores', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/stores'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(3);
  });

  it('GET /api/v1/products returns published products with pagination', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/products?limit=5'));
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.length).toBeLessThanOrEqual(5);
    expect(json.meta.page).toBe(1);
    expect(json.meta.total_items).toBeGreaterThan(0);
  });

  it('POST /api/v1/auth/login fails with invalid credentials', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'salah@kampus.id', password: 'salah' }),
      })
    );
    expect(res.status).toBe(401);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/v1/auth/login succeeds with valid demo credentials', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'budi@kampus.ac.id', password: 'password123' }),
      })
    );
    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.access_token).toBeDefined();
    expect(json.data.user.email).toBe('budi@kampus.ac.id');
  });

  it('Protected endpoint denies access without Bearer token', async () => {
    const res = await app.handle(new Request('http://localhost/api/v1/cart'));
    expect(res.status).toBe(401);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.code).toBe('UNAUTHORIZED');
  });

  it('Admin endpoint denies access for normal user (RBAC)', async () => {
    // 1. Login as buyer
    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'budi@kampus.ac.id', password: 'password123' }),
      })
    );
    const loginJson: any = await loginRes.json();
    const token = loginJson.data.access_token;

    // 2. Try accessing admin dashboard
    const adminRes = await app.handle(
      new Request('http://localhost/api/v1/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(adminRes.status).toBe(403);
    const adminJson: any = await adminRes.json();
    expect(adminJson.success).toBe(false);
    expect(adminJson.code).toBe('FORBIDDEN');
  });

  it('Admin endpoint allows access for administrator', async () => {
    // 1. Login as admin
    const loginRes = await app.handle(
      new Request('http://localhost/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@souqna.id', password: 'password123' }),
      })
    );
    const loginJson: any = await loginRes.json();
    const token = loginJson.data.access_token;

    // 2. Access admin dashboard
    const adminRes = await app.handle(
      new Request('http://localhost/api/v1/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(adminRes.status).toBe(200);
    const adminJson: any = await adminRes.json();
    expect(adminJson.success).toBe(true);
    expect(adminJson.data.total_orders).toBeGreaterThanOrEqual(1);
  });
});
