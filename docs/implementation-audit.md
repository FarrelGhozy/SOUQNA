# Implementation Audit (Aktif) — SOUQNA

Tanggal pembaruan: 2026-12-21 (pasca-M26, commit `f734fc5`).
Audit historis sebelumnya disimpan di [archive/](archive/):
- [archive/logic-bugs-audit-2026-11-14.md](archive/logic-bugs-audit-2026-11-14.md) (bug P0–P2 — sudah diselesaikan M19–M24)
- [archive/auth-issues-and-google-login-design.md](archive/auth-issues-and-google-login-design.md) (rancangan awal auth pra-Better Auth M23)
- [archive/fe-be-integration-plan.md](archive/fe-be-integration-plan.md) (rencana migrasi awal pra-M18)
- [archive/release-notes-v1.0.0-demo.md](archive/release-notes-v1.0.0-demo.md) (snapshot rilis M12)

## 1. Gap Kode & Kontrak Terbuka (Wajib Diketahui)

| ID | Area | Temuan Aktual | Dampak | Rencana Tindak Lanjut |
|---|---|---|---|---|
| **G1** | `POST /api/v1/uploads` | `backend/src/services/storage/s3.driver.ts:89-94` mengembalikan `{ key, url, mimeType, sizeBytes }`, sedangkan `api-spec/src/schemas/auth.yaml:338-353` & `frontend/src/types/api.ts:34` mengharapkan `{ key, url, mime_type, size }`. Flutter (`upload_service.dart:64-69`) sudah defensif memakai `sizeBytes`/`mimeType`. | Konsumen TS/web yang membaca `uploaded.size` atau `uploaded.mime_type` bisa mendapat `undefined`. | Issue kontrak: seragamkan ke `snake_case` (`size`, `mime_type`) di backend & Flutter. |
| **G2** | `admin/categories` | UI web punya halaman `/admin/categories`, namun backend `admin.routes.ts` belum menyediakan endpoint CRUD `/admin/categories*` (`admin.service.ts:148-193` jatuh ke mock/404). | Tambah/ubah kategori admin hanya bekerja di mode mock. | Tambah endpoint `/admin/categories` + RBAC Admin. |
| **G3** | `adminService.sendPasswordRecovery` | Di `frontend/src/services/admin.service.ts:97-99`, aksi trigger recovery oleh admin masih delegasi ke `adminMock`. Backend memakai alur mandiri `POST /api/v1/auth/request-password-reset`. | Trigger recovery dari panel admin tidak mengirim email nyata. | Putuskan: hapus tombol admin atau sambungkan ke `request-password-reset` + mailer SMTP. |
| **G4** | `merchant.routes.ts` guard | Helper `requireMerchant` (`auth.middleware.ts:69-80`) yang mengecek `store.status === 'ACTIVE'` belum dipasang di `merchant.routes.ts` (saat ini hanya `requireAuth` + `requireOwnedStore` cek `ownerId`). | Merchant dengan toko `INACTIVE`/`SUSPENDED` masih dapat memutasi data toko/produk tertentu. | Audit endpoint mana yang boleh diakses toko nonaktif (baca saja vs mutasi). |
| **G5** | Integrasi test isolation (`W3`) | `frontend/src/tests/integration/m18_real_api_integration.test.ts` masih men-trigger `seed:demo` pada `beforeAll`. | Berbahaya bila dijalankan terhadap DB yang berisi akun Google nyata. | Pisahkan DB test atau ganti ke akun fixture terisolasi tanpa `clearAllTables`. |
| **G6** | Voucher mock `HEMAT5K` (`W5`) | `frontend/src/mocks/vouchers.json` belum menetapkan `usage_limit` untuk `HEMAT5K`. | Uji batas kuota hanya aktif pada voucher lain. | Tambahkan `usage_limit` di JSON web & Flutter (parity). |
| **G7** | Rating `ProductCard` | Kartu produk masih memakai rating deterministik (`core/utils/rating.dart` / helper FE), sedangkan halaman detail produk memakai ulasan riil. | Angka rating di kartu katalog belum mencerminkan ulasan DB riil. | Tambahkan agregat `avg_rating` & `review_count` pada response `GET /products`. |
| **G8** | Gradle KGP warning Flutter | `flutter_image_compress_common` masih memicu peringatan Gradle deprecation Kotlin Gradle Plugin (build APK debug tetap sukses). | Potensi gagal di versi Flutter masa mendatang. | Pantau rilis plugin atau migrasi ke alternatif Built-in Kotlin saat diperlukan. |
| **G9** | CI Flutter | `.github/workflows/ci.yml:83` masih memakai `continue-on-error: true` pada job `flutter-quality`. | Regresi Flutter belum memblokir merge otomatis. | Hapus `continue-on-error` setelah environment CI Flutter diverifikasi stabil. |
| **G10** | `scripts/demo-e2e.sh` label | Baris 33 mencetak `27 varian sama` padahal `products.json` memiliki **42 varian**. | Pesan log menyesatkan meski perbandingan tetap akurat. | Ganti teks statis dengan hitungan dinamis (`wc -l`). |

## 2. Status Kapabilitas Aktual

| Kapabilitas | Web (`frontend/`) | Flutter (`flutter/`) | Backend (`backend/`) |
|---|---|---|---|
| Katalog, pencarian, sortir harga global, filter | Dual-mode | Dual-mode | Live |
| Rute publik `/categories` | Redirect ke `/search` | Tab `Cari` (`SearchScreen`) | `GET /categories` aktif |
| Auth Email/Password (Better Auth + Argon2id) | Dual-mode | Dual-mode | Live |
| Google Sign-In | Better Auth OAuth redirect | Native `google_sign_in` v7.2 (Android) / OAuth (Web) | Live (kondisional env) |
| Reset & ubah password mandiri | Dual-mode | Dual-mode | Live |
| Upload media WebP client-side → S3 terstruktur | Live (`ImageUploadField`) | Live (`ImageUploadField` + `image_picker`) | Live (WebP-only + magic bytes) |
| Logo toko publik & kartu detail produk | Live (fallback inisial) | Live (fallback inisial) | Live (`logo_url`) |
| Cart per-user, split checkout COD, voucher `round100` | Dual-mode | Dual-mode | Live (atomik) |
| COD 2-langkah (`confirm-received` → `mark-paid`) | Dual-mode | Dual-mode | Live |
| Wishlist, ulasan selesai, chat (auto-purge 7 hari) | Dual-mode | Dual-mode | Live |
| Panel Merchant (KPI `completed+paid`) | Dual-mode | Dual-mode | Live |
| Panel Admin (8 halaman) | Dual-mode (kecuali G2/G3) | Tidak ada (by design) | Live (kecuali G2/G3) |
