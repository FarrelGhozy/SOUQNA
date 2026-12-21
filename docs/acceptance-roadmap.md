# Acceptance & Roadmap — SOUQNA

> `TODO.md` adalah status kerja aktif; [implementation-audit.md](implementation-audit.md) mencatat gap kode/kontrak terbuka.

## 1. Status Kapabilitas Aktual (Pasca-M26)

| Kapabilitas | Web (`frontend/`) | Flutter (`flutter/`) | Backend (`backend/`) |
|---|---|---|---|
| Katalog / search / filter / sortir harga global | Dual-mode | Dual-mode | Live |
| Auth email/password (Better Auth + Argon2id) | Dual-mode | Dual-mode | Live |
| Google Sign-In | Better Auth OAuth redirect | Native `google_sign_in` v7.2 (Android) / OAuth (Web) | Live (kondisional env) |
| Reset & ubah password mandiri | Dual-mode | Dual-mode | Live |
| Profil & avatar kustom | WebP S3 / 6 SVG | WebP S3 / 6 PNG | Live (`POST /uploads`) |
| Logo toko & foto produk | Upload WebP S3 (tanpa URL manual) | Upload WebP S3 (`image_picker` + compress) | Live (`POST /uploads`, `PATCH /merchant/products/:id`) |
| Cart multi-toko (per user) | Dual-mode (per-user `localStorage`) | Dual-mode (`SharedPreferences`) | Live (`onDelete: Restrict`) |
| Checkout split multi-toko & voucher `round100` | Dual-mode | Dual-mode | Live (atomik `$transaction`) |
| COD 2-langkah (`confirm-received` → `mark-paid`) | Dual-mode | Dual-mode | Live (`RECEIVED_BY_BUYER`) |
| Wishlist / review selesai / chat purge 7 hari | Dual-mode | Dual-mode | Live |
| Merchant CRUD & KPI `completed+paid` | Dual-mode | Dual-mode | Live (`requireMerchant` aktif) |
| Admin web (8 halaman, CRUD kategori live) | Dual-mode | Tidak ada (by design) | Live *(recovery admin menunggu mailer SMTP)* |
| Hapus akun (admin) + anonimisasi | Dual-mode | Tidak ada (by design) | Live (`DELETE /admin/users/:id`) |
| Payment gateway digital / kurir / AI | Tidak | Tidak | Out of scope |

## 2. Riwayat Tahap

| Fase | Fokus | Status |
|---|---|---|
| M0–M12 | Mock-first baseline, tema UNIDA, parity awal, quality gate | Selesai (arsip: `archive/release-notes-v1.0.0-demo.md`) |
| M13–M18 | Modularisasi FE, Backend Elysia + Prisma + MySQL 8.0 + S3 + dual-mode | Selesai |
| M19–M22 | `api-spec/` SSOT, fix audit P0–P2, reset password, hapus user | Selesai |
| M23–M24 | Migrasi penuh **Better Auth**, Flutter dual-mode 9 services, Google Sign-In native v7.2 | Selesai |
| M25 | UI polish (tanpa pill/kotak ikon/stripe, hapus `/categories`, hero slider, navbar underline emas, fix landscape Flutter) | Selesai (`5d330d8`, `5222fdf`, `2cd61a7`) |
| M26 | Kompresi WebP client-side Web & Flutter, upload S3 WebP-only terstruktur, logo toko publik | Selesai (`952bf91`, `f734fc5`) |

## 3. Prioritas Berikutnya

- Pantau pembaruan `flutter_image_compress_common` terkait peringatan Gradle KGP (G8).
- *(Opsional produksi)* Aktifkan mailer SMTP nyata bila ingin mengaktifkan pengiriman email reset password mandiri dan trigger recovery dari panel admin.
- Uji visual/interaktif langsung di perangkat Android fisik via USB (`adb reverse tcp:3000 tcp:3000 && adb install -r flutter/build/app/outputs/flutter-apk/app-debug.apk`).
