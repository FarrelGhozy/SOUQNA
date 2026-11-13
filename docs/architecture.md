# 3. Arsitektur

> Dokumen acuan arsitektur sistem SOUQNA. Backend & Database menggunakan stack mandiri berbasis Bun + Elysia.js + Prisma ORM + MySQL dengan abstraksi Dual Storage (Local/S3) serta kontainerisasi Docker yang portabel.

## 3.1 Komponen Sistem

| Komponen | Teknologi | Status / Peran |
|---|---|---|
| **Web Frontend** | React 19 + Vite + React Router (Bun) | Demo mock aktif, siap transisi ke HTTP |
| **HTTP Web Client** | Axios | Terpasang, siap diarahkan ke `/api/v1` |
| **Mobile Android** | Flutter | Demo mock aktif, parity data lengkap |
| **HTTP Mobile Client** | Dio | Terpasang, siap diarahkan ke `/api/v1` |
| **Backend Runtime** | Bun | Runtime performa tinggi & ekosistem TypeScript native |
| **Backend Framework** | Elysia.js | REST API framework performa tinggi berbasis Web Standards |
| **ORM & Data Layer** | Prisma ORM | Tipe data aman (type-safe), migrasi & seeding terpadu |
| **Database** | MySQL 8.0 | Standar RDBMS, container Docker terisolasi & portabel |
| **Storage Engine** | Dual-Driver (Local Disk / S3-Compatible) | Simpan di filesystem lokal (default) atau beralih ke S3 via `.env` |
| **Autentikasi** | Native JWT + Argon2id | Mandiri tanpa vendor-lockin, rotasi refresh token di DB |
| **Dokumentasi API** | Elysia Swagger (OpenAPI 3.0) | Dokumentasi interaktif Swagger UI & skema OpenAPI terpusat |
| **Scheduler** | Bun Timer / Cron Job | Pembersihan pesan chat otomatis setelah 7 hari |

## 3.2 Data Flow Saat Ini (Mock)

```text
Halaman Web / Layar Flutter
   │  (hanya melalui api-client)
   ▼
frontend/src/lib/api-client.ts  ◄── mocks/*.ts
flutter/lib/core/api/api_client.dart ◄── mocks/*.dart
   │
   ├── localStorage (web) / SharedPreferences (Flutter)
   ├── Simulasi kalkulasi harga/stok/total/voucher di helper
   └── Latensi realistis (20–80ms)
```

**Aturan Arsitektur Mock:**
- UI dilarang mengimpor file `mocks/` secara langsung.
- `api-client` adalah satu-satunya pintu gerbang data di antarmuka klien.
- Seluruh bentuk field menggunakan format `snake_case` agar 100% identik dengan respon backend nyata.

## 3.3 Target Arsitektur Backend Nyata

```text
┌──────────────────────┐         ┌──────────────────────┐
│  Web (Axios Client)  │         │ Flutter (Dio Client) │
└──────────┬───────────┘         └──────────┬───────────┘
           │                                │
           │   Authorization: Bearer <JWT>  │
           └────────────────┬───────────────┘
                            ▼
              ┌───────────────────────────┐
              │     Elysia.js Backend     │
              │         (/api/v1)         │
              ├───────────────────────────┤
              │ • Rate Limiter & CORS     │
              │ • Auth Guard & RBAC Macro │
              │ • TypeBox Schema Validator│
              │ • Swagger UI (/swagger)   │
              └─────────────┬─────────────┘
                            │
       ┌────────────────────┼────────────────────┐
       ▼                    ▼                    ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Prisma ORM  │     │Storage Driver│     │Scheduled Cron│
└──────┬───────┘     └──────┬───────┘     └──────┬───────┘
       │                    │                    │
       ▼                    ▼                    ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ MySQL 8.0 DB │     │ Local ./dir  │     │ Purge Chat   │
│ (Docker/VPS) │     │    atau S3   │     │   > 7 Hari   │
└──────────────┘     └──────────────┘     └──────────────┘
```

**Tahapan Transisi ke Backend Nyata:**
1. Mengalihkan transport di `frontend/src/lib/api-client.ts` dan `flutter/lib/core/api/api_client.dart` ke baseURL backend (`/api/v1`).
2. Menambahkan interceptor untuk menyisipkan header `Authorization: Bearer <access_token>` dan penanganan refresh token otomatis.
3. Mempertahankan signature fungsi dan bentuk data agar komponen UI tidak mengalami breaking changes.
4. Menghapus fallback mock setelah seluruh endpoint stabil dan lolos pengujian integrasi.

## 3.4 Prinsip & Keamanan Wajib

1. **Satu Sumber Kontrak Data**: Kontrak payload API diatur terpusat di `docs/api-contract.md` dan sinkron dengan schema Prisma.
2. **Kemandirian Infrastruktur**: Database MySQL dapat dijalankan via Docker Container (`docker-compose.mysql.yml`), MySQL bawaan laptop (XAMPP/MySQL Native), atau VPS produksi hanya dengan mengubah konfigurasi di `.env`.
3. **Validasi Server-Side Mutlak**: Backend tidak boleh mempercayai `user_id`, `role`, harga satuan, total tagihan, diskon voucher, atau status transaksi yang dikirimkan oleh klien. Semua dihitung dan divalidasi ulang di backend.
4. **Keamanan Kredensial**:
   - Dilarang menaruh secret di variabel `VITE_*` web atau source code Flutter.
   - Variabel `.env` tidak boleh di-commit ke Git.
   - Sandi pengguna di-hash menggunakan algoritma **Argon2id** melalui `Bun.password`.
5. **Otorisasi & Ownership Guard**:
   - Pembeli hanya dapat mengakses profil, keranjang, dan pesanan miliknya sendiri.
   - Merchant hanya dapat mengakses dan memodifikasi pesanan serta produk dari gerai/toko miliknya.
   - Admin memiliki akses moderasi (status toko, suspend produk, kupon voucher, audit log), tetapi tidak memproses serah terima uang COD fisik.
6. **Integritas Transaksi Finansial**:
   - Transaksi checkout, reservasi kuota stok varian, klaim voucher, dan penyelesaian order wajib menggunakan Prisma Interactive Transactions (`prisma.$transaction`).
   - Riwayat item pesanan (`order_items`) menggunakan snapshot tanpa cascade delete sehingga riwayat pembukuan tetap utuh meskipun akun atau produk dihapus.
7. **Abstraksi Media & Storage**:
   - Penyimpanan gambar produk dan avatar memakai modul terisolasi `IStorageService`.
   - Secara default menyimpan di filesystem lokal (`backend/uploads/`) yang disajikan melalui `@elysiajs/static`.
   - Dapat dialihkan seketika ke S3-compatible storage (AWS S3, Cloudflare R2, MinIO) dengan mengubah konfigurasi driver di `.env`.
