# Strategi Pengujian Backend & Quality Gate — SOUQNA

> Dokumen spesifikasi strategi pengujian (Testing Strategy) backend SOUQNA menggunakan Bun Test Runner (`bun:test`), pengujian integrasi database terisolasi, simulasi transaksi atomic, dan skrip verifikasi otomatis.

---

## 1. Piramida & Tingkatan Pengujian

```mermaid
flowchart TD
    E2E["E2E API & Integration Tests<br>(Alur Lengkap: Register → Checkout COD → Status Order)"]
    INT["Module Integration Tests<br>(Elysia app.handle + Prisma Test DB)"]
    UNIT["Unit Tests<br>(Kalkulasi Diskon Voucher, Helper Stok, Storage Service)"]

    UNIT --> INT
    INT --> E2E
```

| Tingkatan | Sasaran | Alat / Runner | Target Kecepatan |
|---|---|---|---|
| **Unit Test** | Pure function (kalkulasi pembulatan diskon voucher kelipatan 100, sanitasi MIME upload, helper token) | `bun test` | < 100 ms |
| **Integration Test** | Endpoint Elysia (`app.handle(request)`) dengan database transaksi terisolasi | `bun test` + Prisma | < 2 detik |
| **E2E Scenario Test** | Simulasi skenario end-to-end civitas multi-toko (1 checkout -> 2 order) | Script shell / Bun | < 5 detik |

---

## 2. Struktur Direktori Pengujian Backend

```text
backend/
├── tests/
│   ├── setup.ts              # Konfigurasi test environment & seeding DB test
│   ├── unit/
│   │   ├── voucher.test.ts   # Kalkulasi diskon persen/fixed & capping
│   │   ├── storage.test.ts   # LocalStorageDriver & S3 URL generator
│   │   └── auth.test.ts      # Argon2id hashing & payload claim validator
│   ├── integration/
│   │   ├── auth.api.test.ts  # Register, login, refresh rotation, logout
│   │   ├── catalog.api.test.ts # Filter produk, pencarian, detail toko
│   │   ├── cart.api.test.ts  # Keranjang belanja per-user terisolasi
│   │   ├── checkout.api.test.ts # Transaksi atomik COD & reservasi stok
│   │   ├── order.api.test.ts # 4 tahap transisi COD & guard kepemilikan
│   │   └── chat.api.test.ts  # Thread chat & validasi auto-purge 7 hari
│   └── fixtures/             # Data dummy payload request
```

---

## 3. Pola Pengujian Endpoint Elysia.js

Elysia memiliki keunggulan integrasi pengujian native tanpa perlu menyalakan HTTP server port fisik (zero port binding conflict):

```typescript
// Contoh Pengujian Integrasi: tests/integration/auth.api.test.ts
import { describe, expect, it, beforeAll } from "bun:test";
import { app } from "../../src/index";

describe("POST /api/v1/auth/login", () => {
  it("harus berhasil login dengan kredensial valid dan mengembalikan JWT", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "budi@unida.gontor.ac.id",
          password: "password123",
        }),
      })
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.access_token).toBeDefined();
    expect(body.data.refresh_token).toBeDefined();
    expect(body.data.user.email).toBe("budi@unida.gontor.ac.id");
  });

  it("harus menolak login jika kata sandi salah dengan 401 Unauthorized", async () => {
    const response = await app.handle(
      new Request("http://localhost/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "budi@unida.gontor.ac.id",
          password: "sandi_salah_total",
        }),
      })
    );

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.code).toBe("UNAUTHORIZED");
  });
});
```

---

## 4. Kasus Uji Kritis Wajib (Critical Test Cases)

1. **Atomic Checkout Multi-Toko**:
   - Menjamin bahwa jika salah satu varian dari toko B kehabisan stok di tengah proses checkout, seluruh transaksi di-rollback tanpa ada stok yang terpotong dan tanpa ada order yang tercipta di toko A.
2. **Kalkulasi Diskon Voucher COD**:
   - Memastikan alokasi potongan diskon antar-toko dibulatkan ke kelipatan Rp 100 terdekat (`Math.round(amount / 100) * 100`) dan total potongan tidak melebihi `maximum_discount`.
3. **Anti-IDOR & Isolasi Pengguna**:
   - Pengguna A dilarang membaca item keranjang, detail pesanan, atau mutasi status pesanan milik Pengguna B.
4. **Auto-Purge Pesan Chat**:
   - Memastikan pesan dengan timestamp `created_at` lebih dari 7 hari otomatis tidak terambil di endpoint atau dihapus oleh scheduler tanpa merusak thread `Conversation`.

---

## 5. Quality Gate Perintah Verifikasi

Sebelum commit atau deployment, seluruh gate berikut wajib lolos:
```bash
# 1. Typecheck TypeScript
bunx tsc --noEmit

# 2. Menjalankan seluruh test suite
bun test

# 3. Verifikasi e2e keseluruhan
./scripts/demo-e2e.sh
```
