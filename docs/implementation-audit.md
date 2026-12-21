# Implementation Audit (Aktif) — SOUQNA

Tanggal pembaruan: 2026-12-21 (pasca perbaikan `0c76da7`, `5ae56b9`, `b3e1353`).
Audit historis sebelumnya disimpan di [archive/](archive/):
- [archive/logic-bugs-audit-2026-11-14.md](archive/logic-bugs-audit-2026-11-14.md) (bug P0–P2 — sudah diselesaikan M19–M24)
- [archive/auth-issues-and-google-login-design.md](archive/auth-issues-and-google-login-design.md) (rancangan awal auth pra-Better Auth M23)
- [archive/fe-be-integration-plan.md](archive/fe-be-integration-plan.md) (rencana migrasi awal pra-M18)
- [archive/release-notes-v1.0.0-demo.md](archive/release-notes-v1.0.0-demo.md) (snapshot rilis M12)

## 1. Status Audit Gap G1–G10

| ID | Area | Status | Resolusi / Catatan Terverifikasi |
|---|---|---|---|
| **G1** | `POST /api/v1/uploads` | **DITUTUP** (`0c76da7`) | `upload.service.ts` mengembalikan `{ url, key, size, mime_type }` (`snake_case`), Flutter `upload_service.dart` membaca `size`/`mime_type`, diuji di `upload.api.test.ts` (assert tidak ada `sizeBytes`/`mimeType`). |
| **G2** | `admin/categories` | **DITUTUP** (`0c76da7`) | CRUD `/api/v1/admin/categories*` (`GET`/`POST`/`PATCH`/`DELETE` soft-delete + `AdminAuditLog`) tersedia di `admin-category.service.ts`, `admin.routes.ts`, tersambung ke `frontend/src/services/admin.service.ts`, OpenAPI & Bruno (`71` endpoint / `73` request), diuji di `admin.api.test.ts`. |
| **G3** | `adminService.sendPasswordRecovery` | **DITUTUP** (`5ae56b9`) | Delegasi diam-diam ke `adminMock` dihapus; pada mode real melempar pesan jujur bahwa mailer SMTP belum aktif dan mengarahkan pengguna ke `/forgot-password` (self-service Better Auth). *(Tindak lanjut opsional bila nanti mengaktifkan SMTP: sambungkan mailer ke Better Auth.)* |
| **G4** | `merchant.routes.ts` guard | **DITUTUP** (`0c76da7`) | `requireMerchant(user)` (`store.status === 'ACTIVE'`) dipasang pada mutasi toko, produk, varian, `accept`, `ready-for-pickup`, `out-for-delivery`, serta upload folder `products`; baca profil/produk/order + `reject`/`mark-paid` tetap dapat diakses pemilik toko nonaktif untuk menutup order berjalan. Diuji di `admin.api.test.ts`. |
| **G5** | Integrasi test isolation (`W3`) | **DITUTUP** (`b3e1353`) | `m18_real_api_integration.test.ts` tidak lagi menjalankan `seed:demo` secara otomatis di `beforeAll` (opt-in eksplisit `ALLOW_DESTRUCTIVE_TEST_SEED=true`), aman terhadap DB dev lokal yang menyimpan akun Google nyata. |
| **G6** | Voucher mock `HEMAT5K` (`W5`) | **DITUTUP** (`b3e1353`) | `usage_limit: 100` ditambahkan pada `HEMAT5K` di `frontend/src/mocks/vouchers.json` & `flutter/assets/mocks/vouchers.json` (identik), dan `backend/prisma/seed-demo.ts` kini memetakan `usageLimit`. |
| **G7** | Rating `ProductCard` | **DITUTUP** (`5ae56b9`) | Helper deterministik dihapus. Web (`catalog.mapper.ts`, `catalog.adapter.ts`, `ProductCard.tsx`) dan Flutter (`app_models.dart`, `rating.dart`, `catalog_service.dart`, `product_card.dart`) menampilkan rating & jumlah ulasan riil dari DB/mock, atau label `"Belum ada ulasan"` bila `review_count === 0`. |
| **G8** | Gradle KGP warning Flutter | **DIPANTAU** (upstream) | `flutter_image_compress_common` masih memicu peringatan deprecation Kotlin Gradle Plugin; build APK debug tetap sukses tanpa NDK. Pantau rilis plugin terbaru. |
| **G9** | CI Flutter | **DITUTUP** (`b3e1353`) | `continue-on-error: true` dan `|| echo ...` dihapus di `.github/workflows/ci.yml`; job `flutter-quality` menjalankan `flutter pub get`, `flutter analyze`, dan `flutter test` secara ketat. |
| **G10** | `scripts/demo-e2e.sh` label | **DITUTUP** (`b3e1353`) | Baris 33 memakai hitungan dinamis `$(echo "$web_prices" | wc -l) varian sama` (`42 varian sama`). |

## 2. Status Kapabilitas Aktual

| Kapabilitas | Web (`frontend/`) | Flutter (`flutter/`) | Backend (`backend/`) |
|---|---|---|---|
| Katalog, pencarian, sortir harga global, filter, rating riil | Dual-mode | Dual-mode | Live |
| Rute publik `/categories` | Redirect ke `/search` | Tab `Cari` (`SearchScreen`) | `GET /categories` aktif |
| Auth Email/Password (Better Auth + Argon2id) | Dual-mode | Dual-mode | Live |
| Google Sign-In | Better Auth OAuth redirect | Native `google_sign_in` v7.2 (Android) / OAuth (Web) | Live (kondisional env) |
| Reset & ubah password mandiri | Dual-mode | Dual-mode | Live *(tanpa mailer SMTP produksi)* |
| Upload media WebP client-side → S3 terstruktur (`snake_case`) | Live (`ImageUploadField`) | Live (`ImageUploadField` + `image_picker`) | Live (WebP-only + magic bytes) |
| Logo toko publik & kartu detail produk | Live (fallback inisial) | Live (fallback inisial) | Live (`logo_url`) |
| Cart per-user, split checkout COD, voucher `round100` & `usage_limit` | Dual-mode | Dual-mode | Live (atomik) |
| COD 2-langkah (`confirm-received` → `mark-paid`) | Dual-mode | Dual-mode | Live |
| Wishlist, ulasan selesai, chat (auto-purge 7 hari) | Dual-mode | Dual-mode | Live |
| Panel Merchant (KPI `completed+paid`, guard `requireMerchant`) | Dual-mode | Dual-mode | Live |
| Panel Admin (8 halaman, termasuk CRUD `/admin/categories`) | Dual-mode | Tidak ada (by design) | Live *(recovery admin menunggu mailer SMTP)* |
