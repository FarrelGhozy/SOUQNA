# Strategi Pengujian Backend — SOUQNA

Pengujian backend menggunakan **`bun test`** (`backend/tests/`), lint ketat **`oxlint --deny-warnings src tests prisma`**, dan typecheck **`tsc --noEmit`**.

## 1. Struktur Folder Test Aktual

```text
backend/tests/
├── helpers/
│   └── auth.ts                  # Helper sign-in Better Auth & tipe ApiEnvelope
├── unit/
│   ├── auth.test.ts             # Argon2id hash/verify & konfigurasi instance Better Auth
│   ├── env.test.ts              # Validasi fail-fast parsePort & BETTER_AUTH_SECRET
│   ├── errors.test.ts           # Mapping AppError & Prisma P2002/P2025/P2003
│   ├── storage.test.ts          # S3StorageDriver (key deterministik, MIME, URL)
│   └── voucher.test.ts          # round100, diskon persen/fixed, cap, alokasi multi-toko
└── integration/
    ├── admin.api.test.ts        # RBAC, moderasi user/toko/produk, hapus user, audit log
    ├── auth.api.test.ts         # Sign-up, sign-in, /me, patch /me, status 401/403
    ├── cart.api.test.ts         # CRUD cart per-user & guard stok/varian
    ├── catalog.api.test.ts      # Filter status, sortir harga global, detail produk/toko
    ├── chat.api.test.ts         # Thread, anti-IDOR, auto-purge 7 hari
    ├── checkout.api.test.ts     # Split multi-toko, handover per toko, atomik stok/voucher
    ├── mobile-oauth.api.test.ts # Validasi deep-link souqna://auth/callback & bridge 302
    ├── order.api.test.ts        # Lifecycle COD 2-langkah (confirm-received -> mark-paid)
    ├── swagger.api.test.ts      # /swagger & /swagger/json OpenAPI
    └── upload.api.test.ts       # WebP-only, magic bytes RIFF..WEBP, key S3 terstruktur
```

## 2. Pola Integration Test

Seluruh integration test mengimpor `{ app }` dari `backend/src/app.ts` (bukan `src/index.ts`) dan menjalankan `app.handle(new Request(...))` ke database MySQL test/dev dengan Better Auth:

```ts
import { describe, expect, it } from 'bun:test';
import { app } from '../../src/app.js';
import { readJson, signInTestUser, type ApiEnvelope } from '../helpers/auth.js';

describe('Contoh Integration Test Better Auth', () => {
  it('sign-in dan akses GET /api/v1/me', async () => {
    const { token } = await signInTestUser(app, 'budi@kampus.ac.id', 'password123');
    const res = await app.handle(
      new Request('http://localhost/api/v1/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(res.status).toBe(200);
    const json = await readJson<ApiEnvelope<{ email: string }>>(res);
    expect(json.success).toBe(true);
    expect(json.data.email).toBe('budi@kampus.ac.id');
  });
});
```

## 3. Perintah Quality Gate Backend

```sh
cd backend
bun run lint        # oxlint --deny-warnings src tests prisma
bun run typecheck   # tsc --noEmit
bun test            # 87 tests (unit + integration)
bun run verify      # lint + typecheck + bun test
```

> Catatan CI (`.github/workflows/ci.yml`): job `backend-quality` menjalankan `prisma generate`, `lint`, `typecheck`, dan `bun test tests/unit` (integration test membutuhkan MySQL aktif & kredensial S3 test).
