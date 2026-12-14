import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';

describe('Integration Test: Swagger UI & OpenAPI Specification API', () => {
  it('GET /swagger menyajikan antarmuka visual interaktif Swagger UI', async () => {
    const res = await app.handle(new Request('http://localhost/swagger'));
    expect(res.status).toBe(200);

    const contentType = res.headers.get('content-type') || '';
    expect(contentType).toContain('text/html');

    const html = await res.text();
    expect(html).toContain('SOUQNA REST API');
    expect(html).toContain('swagger');
  });

  it('GET /swagger/json menyajikan spesifikasi OpenAPI 3.0 valid dengan 50+ endpoints', async () => {
    const res = await app.handle(new Request('http://localhost/swagger/json'));
    expect(res.status).toBe(200);

    const contentType = res.headers.get('content-type') || '';
    expect(contentType).toContain('application/json');

    interface OpenApiSchemaResponse {
      openapi?: string;
      swagger?: string;
      info: { title: string; version: string };
      tags?: Array<{ name: string }>;
      paths?: Record<string, unknown>;
    }

    const schema = (await res.json()) as OpenApiSchemaResponse;
    expect(schema.openapi || schema.swagger).toBeDefined();
    expect(schema.info.title).toBe('SOUQNA REST API');
    expect(schema.info.version).toBe('1.0.0');

    // Pastikan seluruh modul tag utama terdaftar
    const tagNames = schema.tags?.map((t) => t.name) || [];
    expect(tagNames).toContain('Authentication');
    expect(tagNames).toContain('Catalog & Products');
    expect(tagNames).toContain('Cart & Checkout');
    expect(tagNames).toContain('Orders & COD');
    expect(tagNames).toContain('Merchant Operations');
    expect(tagNames).toContain('Admin Panel');

    // Verifikasi kelengkapan endpoint (minimal 50 endpoint)
    const pathsCount = Object.keys(schema.paths || {}).length;
    expect(pathsCount).toBeGreaterThanOrEqual(50);
  });
});
