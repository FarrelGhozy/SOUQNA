# TODO — SOUQNA

> Status: **M0–M26 selesai** (Web, Backend Better Auth + S3 WebP, Flutter dual-mode + Google Sign-In native v7.2, UI polish, & audit dokumentasi).
>
> Aturan: centang hanya setelah ada bukti nyata (build/test/demo/screenshot).
> Jangan menghapus/mereset database yang berisi akun Google nyata.
> Gap terbuka aktif dicatat di [docs/implementation-audit.md](docs/implementation-audit.md) dan bagian bawah file ini.

## Baseline M0–M8 — demo mock (arsip)

- [x] Struktur repo, frontend Vite+React+Router, Flutter manual, mock parity awal.
- [x] M1 katalog publik, search/filter/sort/pagination, detail produk/toko.
- [x] M2 auth dummy, profil, guard pembeli/merchant/admin.
- [x] M3 cart multi-toko, checkout COD, voucher, 1 checkout → N order.
- [x] M4 pesanan + transisi COD, histori status.
- [x] M5 merchant: 1 toko, CRUD produk/varian/stok.
- [x] M6 wishlist, review, chat + simulasi purge 7 hari.
- [x] M7 admin web: dashboard, users, kategori, produk, order, voucher, audit.
- [x] M8 parity web↔Flutter + `scripts/demo-e2e.sh` + ERD/OpenAPI stub.

Catatan: baseline di atas adalah **demo mock**, bukan backend/Auth/DB produksi.
Lihat `docs/implementation-audit.md` untuk gap yang masih ada.

## M9 — Dokumentasi & design system

- [x] Audit dokumen vs code + matriks status kapabilitas — issue #9, `docs/implementation-audit.md`.
- [x] Design system + token Biru UNIDA Gontor — issue #10, `docs/design-system.md`.
- [x] Sinkronkan `README.md`, `AGENTS.md`, `frontend/AGENTS.md`, `flutter/AGENTS.md`.
- [x] Sinkronkan `docs/frontend-mock.md`, `docs/flutter-mock.md`, `docs/repo-structure.md`.
- [x] Sinkronkan `docs/data-model.md`, `docs/ERD.md`, `docs/parity-audit.md`.
- [x] Sinkronkan `docs/pages-ux.md`, `docs/acceptance-roadmap.md`, `docs/testing-deploy.md`.
- [x] Sinkronkan `docs/api-contract.md`, `docs/openapi.yaml`, `docs/demo-e2e.md`.
- [x] Reset TODO + buat milestone/label/issue GitHub #9–#21.
- [x] Verifikasi akhir M9: build/tsc/demo lolos dan `git diff` hanya dokumentasi.
  Bukti 2026-10-30: `bun run build`, `bunx tsc --noEmit`, `./scripts/demo-e2e.sh`
  lolos; tidak ada perubahan di `frontend/src`, `flutter/lib`, `backend/src`,
  atau `db/schema`.

## M10 — Correctness & web UI

- [x] Scoping order/cart/ownership mock web+Flutter — issue #11.
- [x] Fondasi UI web: token, layout, komponen reusable — issue #12.
- [x] Redesign halaman publik & auth web — issue #13.
- [x] Redesign halaman akun & transaksi web — issue #14.
- [x] Redesign merchant & admin web — issue #15.
- [x] Regression check: alur demo M1–M7 tetap lolos setelah redesign.
  Bukti 2026-10-30: `bun run build`, `bunx tsc --noEmit`, `./scripts/demo-e2e.sh` lolos 100%.

## M11 — Flutter parity & UX

- [x] Tema & shared components Flutter — issue #16 (`AppTheme.lightTheme` Biru UNIDA).
- [x] Perbaiki persistensi mock auth Flutter — issue #16 (JSON snapshot + override profil).
- [x] UX states, label status, toast/404/error boundary — issue #17 (`NotFoundPage`, `ToastProvider`, skeleton loader, label status Bahasa Indonesia).
- [x] Samakan copy dan perilaku web↔Flutter untuk alur inti.
- [x] Catat hasil `flutter analyze`/`flutter test` atau blocker SDK (Flutter SDK belum ada di environment ini; code contract dan parity ID terverifikasi lewat `./scripts/demo-e2e.sh`).

## M12 — Quality & release

- [x] Testing, lint, typecheck, CI — issue #19 (`bun run verify`, 18 unit tests lolos, `.github/workflows/ci.yml`).
- [x] Accessibility & responsive QA — issue #18 (audit WCAG 2.2 AA, kontras 14.54:1, reduced motion, `docs/accessibility-audit.md`).
- [x] Performance budget + deployment + UAT + portfolio — issue #20 (`docs/uat-checklist.md`, SPA redirect configs, `docs/testing-deploy.md`).
- [x] Demo ulang dari state reset, screenshot, release notes `v1.0.0-demo` (`docs/release-notes-v1.0.0-demo.md`, `./scripts/demo-e2e.sh`).
- [x] Update README/TODO dengan bukti akhir.
  Bukti 2026-10-30: `bun run verify` (typecheck 0 errors, 18 unit tests pass 100%, build 273ms) dan `./scripts/demo-e2e.sh` lolos tanpa celah. Issue #18, #19, #20 selesai dan ditutup.

## M13 — Mode penjual & nama toko di card

- [x] Mode penjual web: `seller_mode` per-user, navbar ganti fokus jualan, tombol kembali ke pasar.
- [x] Mode penjual Flutter: `sellerMode` + bottom nav seller, tombol ke pembeli.
- [x] Nama toko di card web + Flutter via `getStores()` sekali, parity ID.
- [x] Polish UI/UX Flutter & Web M13: eliminasi double Scaffold/AppBar di Flutter (`isEmbedded: true`), reset otomatis indeks tab saat toggle mode, nama toko di ProductCard sebagai tautan ke `StoreDetailScreen`, shared `StatusBadge` untuk label status Bahasa Indonesia, serta 3-pillar Trust Bar dan styling kartu profesional enterprise-grade UNIDA Gontor.
- [x] Logo Topbar, Latensi Mock, & Splash Screen Flutter:
  - Topbar Logo: sinkronisasi asset resmi (`logo-horizontal-white.png`, `logo-horizontal.png`, `logo-512.png`), perbaikan parser kurva multi-koordinat SVG `_parseSvgPath` di Flutter CustomPainter, serta penggunaan SVG resmi di web agar tampilan logo di topbar HP 100% identik dengan logo asli.
  - Latensi Mock: pemotongan simulated delay mock dari 200–400ms menjadi 20–80ms di `frontend/src/lib/api-client.ts`, `format.ts`, dan `flutter/lib/core/api/api_client.dart` agar respons aplikasi di web dan HP terasa instan, gesit, dan nyaman.
  - Splash Screen & Launch Theme Flutter: pembuatan `SplashScreen` resmi UNIDA Gontor (`flutter/lib/features/splash/screens/splash_screen.dart`), preloading sesi mock & cache asset, serta perbaikan konfigurasi Android Native `LaunchTheme` & `launch_background.xml` dengan latar `unida_navy` (#0B2A4A) dan logo centered untuk mengeliminasi layar blank hitam saat aplikasi pertama kali dibuka di HP.
- [x] Regression: build/tsc/demo-e2e lolos, guard `hasStore` tetap otorisasi.
  Bukti 2026-11-01: `bun run verify` (tsc 0 error, 22 unit tests pass dalam ~800ms, build sukses), `./scripts/demo-e2e.sh` lolos 100%, dan `flutter build apk --debug` sukses terkompilasi.

## Backlog (setelah M12) — Selesai di M14–M19

- [x] Mock UI reset password & hapus akun admin — issue #21 (selesai di `ResetPasswordPage.tsx` dan `AdminUsersPage.tsx`).
- [x] Backend Bun + Elysia + Prisma + MySQL 8.0 (selesai di M14–M18).
- [x] Purge chat job real, rate limit, CORS, audit server (selesai di M16-M17 via `purgeOldMessages`, `@elysiajs/cors`, dan `AdminAuditLogs`).
- [x] Hapus akun + anonimisasi real (selesai di `admin.service.ts:200` dan `DELETE /admin/users/:id`).
- [x] Google OAuth dan recovery email real (selesai di M19 via `POST /auth/google`, `password_reset_tokens`, dan `POST /auth/forgot-password`).

## Evaluasi & Perbaikan Human-like FE Web (2026-11-13)

- [x] Perbaikan ghost cart tamu & isolasi sesi keranjang: keranjang tamu baru dimulai dari `[]` (tanpa fallback ke seed Budi).
- [x] Reaktivitas keranjang belanja via event kustom `souqna:cart-changed` dan `souqna:auth-changed` pada Header dan MobileBottomNav.
- [x] Penggabungan otomatis item keranjang tamu (`souqna:cart:guest`) ke akun pengguna saat login/register (`mergeGuestCart`).
- [x] Pembulatan alokasi diskon voucher COD multi-toko ke kelipatan Rp 100 terdekat (`round100`) di `previewCheckout()`.
- [x] Akses Keranjang Belanja terbuka (`/cart` dapat diakses tamu, alert informatif untuk login, redirect login langsung ke `/checkout`).
- [x] Isolasi navigasi layout Admin (`AdminHeader` mandiri tanpa polusi navbar pembeli/toko).
- [x] Isolasi `sellerMode` terpusat hanya aktif di rute `/merchant/*` agar halaman pasar publik tetap menampilkan mode pembeli.
- [x] Halaman & API Manajemen Toko Merchant di panel Admin (`/admin/stores`, `AdminStoresPage.tsx`, `getAdminStores`, `setStoreStatusAdmin`) lengkap dengan filter, modal dialog konfirmasi, dan pencatatan audit log `moderate_store`.
- [x] Dialog konfirmasi (Modal) pada aksi kritis di `OrderDetailPage` (pembatalan pembeli, penolakan merchant, dan konfirmasi pelunasan COD tunai hanya setelah barang diserahkan).
- [x] Input Kata Sandi & Konfirmasi Kata Sandi di `RegisterPage`, form `LoginPage` bersih tanpa credential dummy hardcoded, dan preservasi route redirect (`from`) dari Wishlist/Chat.
- [x] Penggantian emoji di modul Chat dengan komponen SVG resmi (`ClockIcon`).
- [x] Penambahan unit test baru di `frontend/src/tests/cart_admin.test.ts` (31 unit test lulus 100%, TypeScript 0 error, `bun run build` sukses, `./scripts/demo-e2e.sh` lolos).
- [x] Refactor navbar & layout Admin web: eliminasi sidebar desktop, adopsi top bar terpusat mengacu pada layout dashboard toko merchant (SOUQNA logo + badge Admin, menu navigasi top bar responsif, tombol 'Kembali ke Pasar', profil user & logout, serta konten full-width).
- [x] Pengelolaan foto profil dinamis: pembuatan 6 avatar vektor mock civitas UNIDA Gontor di `frontend/public/images/avatars/`, modal pemilih avatar & unggah foto lokal di `ProfilePage.tsx`, serta penambahan field `avatar_url` pada `MockUser`, `extras.mock.ts`, dan `UserMock` Flutter.
- [x] Relokasi navigasi Toko & Admin: penghapusan link Toko Saya dan Admin dari navbar pembeli, dialihkan menjadi kartu akses terpusat di Halaman Profil (`/me`) berdasarkan kepemilikan peran (`hasStore` & `role === 'admin'`).
- [x] Audit komprehensif & sinkronisasi dokumentasi vs kode aktual: pemutakhiran tabel rute di `docs/pages-ux.md` (rute 404, reset password, admin stores), spesifikasi `docs/api-contract.md`, alur peran di `docs/roles-flows.md`, aturan kanonik di `AGENTS.md`, serta pencatatan audit di `docs/implementation-audit.md`.
- [x] Pengujian & verifikasi kualitas: 37/37 unit test lolos (`frontend/src/tests/profile_avatar.test.ts`), `bunx tsc --noEmit` lolos 0 error, `bun run build` sukses, dan `./scripts/demo-e2e.sh` lulus 100%.

## M14 — Spesifikasi & Dokumentasi Backend Bun + Elysia (Selesai)

- [x] Pembaruan arsitektur sistem ke Bun + Elysia.js + Prisma ORM + MySQL 8.0 (`docs/architecture.md`).
- [x] Spesifikasi skema Prisma MySQL 8.0, relasi, tipe data DECIMAL/DATETIME, snapshot historis (`docs/database-mysql-prisma.md`).
- [x] Abstraksi Dual-Driver Storage Local ↔ S3 compatible (`docs/storage-strategy.md`).
- [x] Panduan Docker Compose MySQL, portabilitas (laptop/container/VPS), dan backup/restore (`docs/docker-mysql-guide.md`).
- [x] Sinkronisasi diagram ERD & ringkasan model data (`docs/ERD.md`, `docs/data-model.md`).
- [x] Detail spesifikasi kontrak API REST v1 & envelope standar (`docs/api-contract.md`, `docs/openapi.yaml`).
- [x] Spesifikasi autentikasi Native JWT, hashing Argon2id Bun.password, RBAC, dan anti-IDOR (`docs/auth-security-spec.md`).
- [x] Strategi testing backend Bun Test, database pengujian, dan quality gate (`docs/backend-testing-strategy.md`).
- [x] Rencana tahapan integrasi migrasi FE & Flutter tanpa breaking changes (`docs/fe-be-integration-plan.md`).
- [x] Pembaruan indeks dokumentasi `docs/README.md` dan restrukturisasi `TODO.md`.
  Bukti 2026-11-13: 8 dokumen spesifikasi teknis selesai, build/tsc lolos 0 error, `./scripts/demo-e2e.sh` lulus 100%.

## M15 — Eksekusi Kontainerisasi MySQL & Setup Prisma (Selesai)

- [x] Pembuatan `docker-compose.mysql.yml` di root beserta script inisialisasi charset `01-init.sql`.
- [x] Pembuatan file `.env.example` root dengan variabel MySQL dan Storage (port 3307 container terisolasi agar aman dari konflik MySQL lokal laptop port 3306).
- [x] Setup package `backend/` dengan Bun, install dependensi (`prisma`, `@prisma/client`).
- [x] Pembuatan `backend/prisma/schema.prisma` dari spesifikasi M14 (20+ model, DECIMAL 12,2, snapshot transaksi).
- [x] Eksekusi migrasi awal `bunx prisma migrate dev --name init_souqna` (tersimpan di `backend/prisma/migrations/`).
- [x] Pembuatan `backend/prisma/seed.ts` (parity 6 kategori, 4 toko, 20 produk, 27 varian, demo users ber-Argon2id, kupon voucher, dan pesanan multi-toko).
- [x] Verifikasi: database terisi dan terverifikasi via query Prisma (`cats: 6, stores: 4, prods: 20, vars: 27, users: 6, vouchers: 2, orders: 3`), verifikasi sandi Argon2id valid, dan koneksi `backend/src/index.ts` terhubung sukses.
  Bukti 2026-11-14: Container `souqna-mysql-db` status healthy, `bun run seed` lolos 100%, verifikasi `demo-e2e.sh` dan build lolos 0 error.

## M16 — Implementasi Core Backend Elysia.js (Selesai)

- [x] Inisialisasi Elysia server, plugin `@elysiajs/cors`, `@elysiajs/swagger`, `@elysiajs/static`.
- [x] Implementasi modul `IStorageService` (Local disk filesystem & S3-compatible driver via `@aws-sdk/client-s3`).
- [x] Implementasi modul Auth & Token Lifecycle (register, login, refresh token rotation, logout).
- [x] Implementasi modul Katalog & Toko (`/categories`, `/products`, `/stores`).
- [x] Implementasi modul Keranjang & Checkout Atomik multi-toko (`/cart`, `/checkout/preview`, `/checkout`).
- [x] Implementasi modul Pesanan COD 4 tahap (`/orders`, `/merchant/orders`).
- [x] Implementasi modul Ulasan, Wishlist, Chat (dengan auto-purge 7 hari), dan Admin Moderasi.
  Bukti 2026-11-14: Server berjalan di port 3000, 9/9 backend integration test lolos (`cd backend && bun test`), typecheck 0 error (`bunx tsc --noEmit`), frontend verify lolos 37/37 test, dan `./scripts/demo-e2e.sh` lulus 100%. Swagger UI aktif di `/swagger`.

## M17 — Backend Testing, Quality Gate & API Live (Selesai)

- [x] Implementasi test suite Bun Test (`bun test`) untuk unit test & integrasi endpoint (`backend/tests/unit/` dan `backend/tests/integration/`).
- [x] Verifikasi Swagger UI interaktif di `http://localhost:3000/swagger` dan OpenAPI 3.0 JSON di `/swagger/json` (51 endpoint aktif).
- [x] Quality gate: zero error, zero leak, passing test suite (66/66 backend tests pass, backend typecheck 0 error, frontend verify 37/37 tests pass & build lolos, `demo-e2e.sh` lolos 100%).
  Bukti 2026-11-14: `cd backend && bun run verify` lolos (tsc 0 error, 66 pass across 12 test files dalam ~2.4s), `cd frontend && bun run verify` lolos (tsc 0 error, 37 unit tests pass, build 454ms), dan `./scripts/demo-e2e.sh` lulus 100%. Kasus uji kritis terverifikasi: transaksi atomik rollback checkout multi-toko, pembulatan diskon voucher kelipatan 100 (`round100`), anti-IDOR cart/order/chat, dan chat message auto-purge 7 hari.

## M18 — Integrasi Frontend Web & Flutter ke Real API (Selesai)

- [x] Implementasi Axios interceptor di web (`frontend/src/lib/api-client.ts`) dengan flag `VITE_USE_MOCK=false`, auto-inject Bearer JWT, antrean retry dan rotasi token transparan pada error HTTP 401.
- [x] Implementasi Dio interceptor di Flutter (`flutter/lib/core/api/api_client.dart`) dengan flag `useMock=false`, `QueuedInterceptorsWrapper`, token refresh, dan sinkronisasi sesi `MockAuth`.
- [x] Migrasi bertahap modul per modul (Auth & Me, Katalog Kategori & Toko, Keranjang Belanja, Checkout Atomik Multi-Toko, Pesanan COD 4-Tahap, Operasi Merchant, Wishlist, Ulasan, Chat 7-hari, dan Admin Dashboard/Moderasi/Voucher).
- [x] Pengujian E2E integrasi penuh web & mobile ke backend nyata (`frontend/src/tests/m18_real_api_integration.test.ts` — 10 skenario E2E live lolos 100%).
  Bukti 2026-11-14: `cd frontend && bun run verify` lolos (tsc 0 error, 47 unit & E2E integration tests pass dalam ~2.0s, build sukses dalam 274ms), `cd backend && bun test` lolos (66/66 test pass), dan `./scripts/demo-e2e.sh` lulus 100%. Skenario kritis terverifikasi: query riil MySQL 8.0, login JWT + refresh token rotation pada status 401, cart multi-toko live, validasi voucher COD, dan pembuatan transaksi atomik checkout secara live.

## Audit Auth & Rancangan Google Login (2026-11-14)

> Hasil penelusuran logika auth salah/ambigu + tombol Google ambigu. Telah diselesaikan secara tuntas pada web, mobile Flutter, backend Bun+Elysia, dan skema database MySQL Prisma.

- [x] L1–L2: Selaraskan validasi password mock (web `LoginPage`/`mock-auth`, Flutter `login_screen`/`mock_auth`) agar tidak terima password apa saja; bedakan jelas mode demo vs real.
- [x] L3: Perbaiki tombol Google dummy (web + Flutter) jadi state `Segera` non-klik saat OAuth belum ada; hapus pesan "pemeliharaan" yang menyesatkan.
- [x] L4–L5: Rancang + implementasi recovery real (`POST /auth/forgot-password`, `POST /auth/reset-password`, tabel token 1 jam + rate limit); mock hanya simulasi tanpa klaim email terkirim.
- [x] L6: Tambah `DELETE /admin/users/:id` backend agar `api.deleteAdminUser` mode real tidak 404; samakan aturan tolak order aktif + anonimisasi.
- [x] L7–L9: Perbaiki persist Flutter (`_extras`, JSON decode session, `loginAs`, `attachStore`), normalisasi email lower-case, bersihkan token saat ganti sesi.
- [x] D13–D18: Luruskan `docs/product.md`, `README.md`, `docs/roles-flows.md`, `docs/acceptance-roadmap.md`, `frontend/.env.example`, `flutter/pubspec.yaml` dari Supabase ke Native JWT + MySQL M14–M18.
  Bukti 2026-11-14: `supabase_flutter` dihapus dari `flutter/pubspec.yaml`, env Supabase dummy dihapus dari `frontend/.env.example`, tidak ada lagi referensi Supabase/Drizzle/Express di luar `SOUQNA_MVP.md` (baseline terkunci) dan riwayat audit.
- [x] Eksekusi M19: migrasi `google_sub`/`password_reset_tokens`, `POST /auth/google` via verifikasi ID-token, flow web+Flutter.
  Bukti 2026-11-14:
  - Backend: 69/69 test lulus (`cd backend && bun test`), typecheck 0 error (`bunx tsc --noEmit`). Skema Prisma terpasang `google_sub`, `email_verified`, dan tabel `password_reset_tokens`. Endpoint `POST /auth/google`, `POST /auth/forgot-password`, `POST /auth/reset-password`, dan `DELETE /admin/users/:id` teruji otomatis.
  - Frontend: 59/59 test lulus (`cd frontend && bun test`), typecheck 0 error, build sukses (`vite build` 331ms), dan `./scripts/demo-e2e.sh` lulus 100%. Tombol Google beralih ke badge 'Segera' tanpa pesan pemeliharaan keliru.
  - Flutter: `mock_auth.dart` dan `api_client.dart` diperbarui dengan parser JSON, normalisasi email lower-case, token cleanup, preservasi role admin pada `attachStore`, dan tombol Google berstatus 'Segera'.

## M19 — Perbaikan Bug Logic & Flow Data (Audit 2026-11-14, Selesai)

> Rincian: `docs/logic-bugs-audit-2026-11-14.md`. Status: P0, P1, dan P2 selesai tuntas dan terverifikasi.
> Gate tiap item: `cd backend && bun run verify`, `cd frontend && bun run verify`, `./scripts/demo-e2e.sh`.

### P0 — Transaksi/keamanan/data (kerjakan dulu)

- [x] P0-1 COD lunas: tambah `POST /merchant/orders/:id/mark-paid`, pisah dari `POST /orders/:id/confirm-received`; perbaiki `transitionOrder` real (`frontend/src/lib/api-client.ts:1481-1500`).
- [x] P0-2 Status order: migrasi Prisma tambah `RECEIVED_BY_BUYER`; pecah `confirmReceived` vs `markPaid`; perbaiki `mapOrderFromBackend` + stepper (`api-client.ts:216-247`, `order.service.ts:234-288`, `schema.prisma:31-39`).
- [x] P0-3 Guard merchant: `readyForPickup`/`outForDelivery` wajib cek `from==ACCEPTED` + `delivery_method` cocok (`merchant.service.ts:616-684`).
- [x] P0-4 Validasi checkout: tolak produk hidden/suspend + toko inactive/suspend di preview + transaksi (`cart-checkout.service.ts:240-287`).
- [x] P0-5 Sortir harga: perbaiki sortir global sebelum paginasi (`catalog.service.ts:74-79,166-172`); tambah test sortir.
- [x] P0-6 Filter harga: samakan web ke semantik `variants.some` + clamp min/max `>=0` (`api-client.ts:1005-1007`, `SearchPage.tsx:369-391`).
- [x] P0-7 Lokasi per-toko: kirim/simpan `handover_location` per order, bukan gabungan (`api-client.ts:1278-1281`, `cart-checkout.service.ts:495-498`).
- [x] P0-8 Race: stok decrement bersyarat + voucher increment atomik + uji konkurensi (`cart-checkout.service.ts:308,405-468`).
- [x] P0-9 Gambar real: petakan `images[0]` → `image_url` web + Flutter + fallback `onError` (`catalog.service.ts:88-229`, web `api-client.ts:200-214`, Flutter `api_client.dart:601-619`).

### P1 — Flow data (setelah P0)

- [x] Auth JWT basi + guard sinkron: refresh sesi/`GET /me` setelah bikin toko; cek `isActive` di middleware + revoke (`auth.service.ts`, `auth.middleware.ts:14-40`, `guards.tsx:13-18`, `admin.service.ts:80-104`).
- [x] Parity Flutter: persist `attachStore`/role/stok/cart ke `SharedPreferences` per-user (`mock_auth.dart:98-111,315-322`, Flutter `api_client.dart:688-763`).
- [x] Tutup direct URL: filter status di `getProduct`/`getStore`/`getStoreProducts` web + Flutter + backend (`api-client.ts:1026-1059`, `catalog.service.ts:187-370`).
- [x] Varian `is_active`: disable di UI + cek di `detailLine`/`addToCart`/`validateCheckout` web + Flutter (`ProductDetailPage.tsx:301-339`, `products_mock.dart:2-8`).
- [x] Merge guest clamp stok + warning; ubah cascade cart jadi `Restrict` + blocked (`mock-auth.ts:77-87`, Flutter `739-758`, `schema.prisma:258`).
- [x] Voucher parity: mock simulasikan `usage_limit`; Flutter dukung persen + `maximum_discount` + `round100` (`api-client.ts:633-644`, Flutter `860-872`, `vouchers_mock.dart`).
- [x] Kode checkout unik: retry/collision handling backend + mock (`cart-checkout.service.ts:432-435`, `api-client.ts:1338`).
- [x] History awal `CREATED→PENDING`; izinkan review dari snapshot bila `productId` null (`cart-checkout.service.ts:523-531`, `extra.service.ts:139-141`).
- [x] Chat real: endpoint merchant-initiated; endpoint mark-read + unread server; filter latest 7 hari + placeholder purge (`extra.routes.ts:103-118`, `extra.service.ts:199-300`, web `api-client.ts:2013-2019`).
- [x] Satu definisi pendapatan `completed+paid`; mock hapus user ikut suspend toko + clear sesi; wishlist pakai payload langsung (tanpa N+1); backend nol-kan fee saat delivery off; default produk `DRAFT`.

### P2 — UX menyesatkan

- [x] Checkout: auto-recalc/disable sampai preview valid; sembunyikan opsi antar bila tidak tersedia; exclude blocked (`CheckoutPage.tsx:213-393`, `CartPage.tsx:66-67`).
- [x] `Beli Sekarang` → checkout langsung atau ganti label; label COD; validasi fee mentah; tolak min negatif; dashboard real tanpa hardcode; mapping status real (`ProductDetailPage.tsx:411-419`, `CartPage.tsx:340`, `BecomeMerchantPage.tsx:85`, `SearchPage.tsx`, `api-client.ts:216-247,2202-2212`).

Bukti 2026-11-14:
- Backend: 74/74 test lolos (`cd backend && bun run verify`), tsc 0 error.
- Frontend: 59/59 test lolos (`cd frontend && bun run verify`), tsc 0 error, build sukses (`vite build`).
- E2E Parity: `./scripts/demo-e2e.sh` lolos 100% (mock ID/status/harga parity, zero secrets, mirror kontrak).

## M20 — Sisa Celah Validasi Pasca-M19 (Selesai)

> Hasil validasi kode 2026-11-14 atas klaim M19. M19 besarnya benar, item di bawah luput / baru muncul. Selesai tuntas dan terverifikasi pada backend, frontend web, mobile Flutter, dan dokumentasi.

- [x] V1 crash deactivate user: `backend/src/modules/admin/admin.service.ts:99-100` pakai `isRevoked` (tidak ada di `schema.prisma:125`, harusnya `revokedAt`). Runtime Prisma throw saat admin nonaktifkan user. Fix + tambah test `setUserStatus` revoke.
- [x] V2 auth basi: `auth.middleware.ts:49` hitung `hasStore` dari `status !== SUSPENDED` (INACTIVE ikut true) padahal login pakai `=== ACTIVE`; `roles` masih dari JWT payload, bukan DB. Fix: samakan `=== ACTIVE` + query roles live / dokumentasikan expiry.
- [x] V3 wishlist backend longgar: `extra.service.ts:55-62` hanya cek `PUBLISHED`, tanpa cek `store.status ACTIVE`. Mock web tolak toko nonaktif (`api-client.ts:1843`). Fix: join store + tolak inactive/suspended + test.
- [x] V4 `getStoreProducts` mock bocor: web `api-client.ts:1085` + Flutter `api_client.dart:706-708` hanya filter `published`, tanpa cek toko active. Langsung panggil `getStoreProducts('store-04')` masih return `prod-18`. Fix: cek store active kecuali owner/admin.
- [x] V5 voucher mock tidak persist: increment `used_count` seed lalu `saveVouchers()` yang hanya tulis extra (`api-client.ts:1380-1381`). Reload reset ke 0. Fix: pakai `persistVoucher`; Flutter `usedCount` persist juga.
- [x] V6 Flutter real-mode belum penuh: yang punya branch `useMock==false` hanya categories/stores/products-list/auth/deleteAdmin (`api_client.dart:542,556,584,1657,1682,1710,1736,1745,1754`). `getProduct/getStore/cart/checkout/orders/wishlist/review/chat` selalu mock. Fix bertahap + tandai batas di `flutter/AGENTS.md` / `docs/flutter-mock.md`.
- [x] V7 clamp Flutter basis salah: `_resolveVariantStatic` hanya cari `productsMock` (`api_client.dart:854-868`), abaikan extra/override. Produk merchant baru dapat `maxStock 999`. Fix: pakai resolver `_allProducts()` yang sama.
- [x] V8 guard blank: `RequireMerchant` return `null` saat `checking` (`guards.tsx`). Fix: spinner + pastikan `getMe` update sesi global (tidak hanya state lokal).
- [x] V9 history `markPaid` self-transition: lunas dini saat `ACCEPTED/READY/OUT` tulis `from==to` (`merchant.service.ts:734-758`). Fix: bedakan history pembayaran vs status, atau catat note eksplisit tanpa baris status semu.
- [x] V10 sortir custom O(N): `catalog.service.ts:80-111` load semua produk lalu slice. Benar logika untuk MVP, tapi tidak scalable. Fix jangka: sort di DB (subquery min price) + index; tambah catatan di `docs/database-mysql-prisma.md`.
- [x] V11 kontrak basi: `openapi.yaml` + `docs/api-contract.md` belum ada `POST /merchant/orders/:id/mark-paid`, `POST /conversations/:id/read`, `handover_locations`, `buyer_id` opsional, enum `CREATED/RECEIVED_BY_BUYER`. Fix: sinkronkan dokumen + Swagger.
- [x] V12 test gap: tambah test `setUserStatus` revoke, wishlist toko inactive, `getStoreProducts` inactive, voucher limit persist, Flutter real branch. Bukti: test baru lolos + `demo-e2e.sh` tetap 100%.

Bukti 2026-11-14 (M20):
- Backend: 77/77 test lolos (`cd backend && bun run verify`), tsc 0 error.
- Frontend: 61/61 test lolos (`cd frontend && bun run verify`), tsc 0 error, build sukses (`vite build`).
- E2E Parity: `./scripts/demo-e2e.sh` lolos 100% (mock ID/status/harga parity, zero secrets, mirror kontrak).

## M21 — Sisa Validasi M20 (Belum Dikerjakan)

> Hasil validasi 2026-11-14 atas klaim M20. M20 mayoritas benar dan hijau stabil sekuensial (backend 77/77, frontend 61/61, `demo-e2e.sh` LOLOS). Item di bawah luput / baru muncul. Gate sekuensial (jangan paralel): `cd backend && bun run verify`, lalu `cd frontend && bun run verify`, lalu `./scripts/demo-e2e.sh`.

- [x] W1 roles fallback basi: diselesaikan di M23 — `backend/src/middlewares/auth.middleware.ts` selalu membaca sesi via `auth.api.getSession` dan me-load `isActive`, `roles`, dan `store` langsung dari database tanpa fallback klaim token.
- [x] W2 audit pelunasan hilang: diselesaikan di M23 — `backend/src/modules/merchant/merchant-order.service.ts` (`markPaid`) selalu mencatat entri `OrderStatusHistory` saat pelunasan tunai COD dikonfirmasi.
- [x] W3 isolasi test: diselesaikan (`b3e1353`, gap G5) — `m18_real_api_integration.test.ts` tidak lagi menjalankan `seed:demo` otomatis (opt-in `ALLOW_DESTRUCTIVE_TEST_SEED=true`).
- [x] W4 Flutter real roadmap: selesai di M24 — seluruh 9 service (`auth`, `catalog`, `cart`, `checkout`, `orders`, `merchant`, `social`, `admin`, `upload`) sudah dual-mode dengan `Dio` + Better Auth + `flutter test` 30/30.
- [x] W5 voucher limit seed: diselesaikan (`b3e1353`, gap G6) — `HEMAT5K` memiliki `usage_limit: 100` di JSON web & Flutter serta dipetakan `seed-demo.ts`.

## M22 — Refactor `api-spec/` + Web Frontend (Zustand, Axios, Oxlint)

- [x] Stage 0: Konsolidasi `api-spec/` sebagai Single Source of Truth (OpenAPI 3.1 terstruktur 67 endpoint + bundler tanpa dependensi ke `api-spec/openapi.yaml` + Bruno OpenCollection 69 `.yml` + validator `api-spec/scripts/validate.ts`), setup `oxlint` di `frontend/`, sinkronisasi `docs/openapi.yaml` & `docs/api-contract.md`.
- [x] Stage 1: Modularisasi tipe (`src/types/*`), utilitas (`src/utils/{format,pricing,storage}.ts`), CSS tokens/styles (`src/styles/*`), dan 18 UI primitives + `SafeImage`/`StatusBadges` (`src/components/{ui,common}/*`).
- [x] Stage 2: Pemecahan `api-client` monolitik menjadi layer `src/services/{http,mappers,*.service.ts}` dengan Axios terpusat dan isolasi mock ke `src/mocks/adapter/*.adapter.ts`.
- [x] Stage 3: State management Zustand (`useAuthStore`, `useCartStore`, `useWishlistStore`, `useCheckoutStore`, `useChatStore`, `useUIStore`), pemecahan `layouts/*`, lazy route chunks Merchant/Admin, `ToastViewport` & `ErrorBoundary`.
- [x] Stage 4 (Batch 4A–4F): Pemecahan & relokasi seluruh halaman ke `src/pages/{public,auth,buyer,merchant,admin}/` + komponen fitur di `src/features/*` tanpa dialog native (`alert`/`confirm`/`prompt`).
- [x] Stage 5: Migrasi seluruh test ke `services/` & `stores/` (+ test `stores.test.ts` & `api_error.test.ts`), hapus legacy `src/lib/`, aktifkan gate ketat `oxlint --deny-warnings src`, perbarui `scripts/demo-e2e.sh` serta dokumentasi.

## M23 — Refactor `backend/` & Migrasi Better Auth (Selesai)

- [x] Migrasi autentikasi dari custom JWT (`jose`, `auth-crypto.ts`, `RefreshToken`, `PasswordResetToken`) ke **Better Auth** (`prismaAdapter` MySQL, `bearer()`, `openAPI()`, hashing `Argon2id`, `socialProviders.google` kondisional, tabel `sessions`/`accounts`/`verifications`, hook auto-Profile & validasi `isActive`).
- [x] Pembaruan skema Prisma & seed (`seed-admin.ts`, `seed-demo.ts`), migrasi bersih `20261214070024_migrate_better_auth`, serta integrasi `/me` ke `modules/users/`.
- [x] Modularisasi seluruh domain backend (`users/`, `upload/`, `catalog/`, `cart/`, `checkout/` + `checkout.pricing.ts`, `orders/`, `merchant/`, `wishlist/`, `reviews/`, `chat/`, `admin/`) dengan pola seragam `routes -> schema -> service -> repository`, centralized error handling + Prisma error mapping, dan penutupan M21 `W1` & `W2`.
- [x] Quality gate ketat `oxlint --deny-warnings src tests prisma` (`0 warnings`, `0 errors`), penghapusan `backend/bruno-collection/`, penambahan CI `backend-quality` di `.github/workflows/ci.yml`, serta sinkronisasi penuh `api-spec/` + `docs/openapi.yaml` + koleksi Bruno `02-auth/`.
- [x] Adaptasi Frontend Web ke Better Auth & Mode Live (`VITE_USE_MOCK=false`): pembaruan `frontend/src/services/auth.service.ts`, `axios-instance.ts` (`withCredentials: true`, `set-auth-token`, guard FormData & 401), `api-error.ts`, `cart.service.ts` (keranjang tamu + `mergeGuestCartToServer`), `upload.service.ts`, `env.ts`, `ResetPasswordPage.tsx`, dan `m18_real_api_integration.test.ts`.
- [x] Fase berikutnya (Mobile Flutter): selaraskan `flutter/` terhadap Better Auth, Google OAuth deep link (`souqna://auth/callback`), arsitektur modular 8 services, UI Biru UNIDA responsif HP/tablet/desktop (selesai di M24).

## M24 — Parity, Better Auth & Responsif Flutter (Selesai)

- [x] Backend mobile OAuth bridge (`GET /api/v1/mobile/oauth-callback` anti-open-redirect) dan `souqna://` pada `trustedOrigins` (`backend/src/lib/auth.ts`, `backend/tests/integration/mobile-oauth.api.test.ts`).
- [x] Modularisasi `flutter/lib/core/`: `app_config.dart`, `network/` (Dio + `set-auth-token` + Web `withCredentials: true`), `mappers/`, `mocks/mock_store.dart` (persistensi cart/stock/voucher/wishlist/store), `services/` (8 domain), `state/app_state.dart`, `utils/rating.dart`; `api_client.dart` menjadi facade tipis kompatibel `demo-e2e.sh`.
- [x] Bundling font OFL `Plus Jakarta Sans` (5 bobot) dan 6 avatar civitas `.png` lokal + `network_security_config.xml` cleartext khusus `debug`/`profile` (build `release` tetap HTTPS-only) + `flutter/.env.example`.
- [x] Tema Biru UNIDA tanpa raw `Color(0x...)` / `withOpacity`, sistem responsif simetris (`ResponsiveContent`, `AdaptiveProductGrid`, `ResponsiveTwoPane`, `NavigationRail` >=768px, modal chat tablet/web >=700px), serta perbaikan overflow `HeroBannerCarousel` dengan tinggi konten dinamis + transisi swipe.
- [x] Layar lengkap: `ResetPasswordScreen`, `ProfileScreen` (pemilih 6 avatar + ubah sandi), `LoginScreen` (split 2 kolom >=840px + Google OAuth mode real + `DemoRoleSwitcher` hanya mode mock), `SearchScreen`, `ProductDetailScreen`, `CheckoutScreen` (auto-recalc & sembunyikan antar jika off), `OrderDetailScreen` (stepper 4 tahap + `RECEIVED_BY_BUYER` terpisah dari `markPaid`), merchant screens (KPI `completed+paid`, toggle `isActive` varian), dan chat modular.
- [x] Unit & widget test Flutter multi-viewport (`models_and_mappers_test.dart`, `auth_service_test.dart`, `cart_checkout_test.dart`, `product_card_test.dart`, `responsive_layout_test.dart`).
- [x] Dokumentasi disinkronkan: `flutter/AGENTS.md`, `docs/flutter-mock.md`, `docs/parity-audit.md`, `TODO.md`.

Bukti 2026-12-20 (M24):
- Backend (`commit 30066e6`): `cd backend && bun run verify` — oxlint 0 warnings/0 errors, tsc 0 error, 85 pass / 0 fail (348 expect).
- Flutter Analyze: `cd flutter && flutter analyze` — **No issues found!** (0.8s).
- Flutter Test: `cd flutter && flutter test` — **19/19 All tests passed!** (multi-viewport `360×800` sampai `1280×800`).
- Flutter APK Debug: `cd flutter && flutter build apk --debug --dart-define-from-file=.env` — sukses (`build/app/outputs/flutter-apk/app-debug.apk`, 155M, 67.6s).
- Frontend Web: `cd frontend && bun run verify` — oxlint 0 warnings/0 errors, tsc 0 error, 62 pass / 0 fail (163 expect), `vite build` 331ms.
- E2E Parity: `./scripts/demo-e2e.sh` — **LOLOS** (67 endpoint OpenAPI, 69 Bruno requests, 328 contoh response, parity ID/status/harga).

## M25 — UI Polish, Penghapusan `/categories`, & Fix Landscape Flutter (Selesai)

- [x] Perbaikan ikon Lucide `fill='none'`, foto profil Google (`referrerPolicy="no-referrer"` + fallback), dan hapus seluruh pill status/tag hero/subtext logo, kotak pembungkus ikon, serta garis aksen warna samping/atas kartu (`7c4f663`, `1eb2ec7`, `8157141`, `c44c48b`, `a222ffa`).
- [x] Penghapusan halaman `/categories` web (redirect ke `/search`) dan penggantian tab Kategori Flutter dengan `SearchScreen` (`25e37d6`, `76e16bb`).
- [x] Animasi sliding `HeroBannerCarousel`, navbar underline emas `2px` tanpa pill (web & Flutter), perbaikan overflow HP landscape Flutter (`800×360`, `844×390`, `915×412`), hapus label `"Pencarian Cepat:"`, perbaikan token `--space-9` hero mobile, dan sembunyikan `BenefitHighlights` di `<= 640px` (`5d330d8`, `5222fdf`, `2cd61a7`).

## M26 — Kompresi WebP Client-Side, Upload S3 Terstruktur, & Logo Toko Publik (Selesai)

- [x] Backend `POST /api/v1/uploads` WebP-only + validasi magic bytes `RIFF....WEBP`, batas `1 MB`/`2 MB`, struktur folder S3 (`avatars/<userId>/`, `stores/<storeId>/logo-`, `products/<storeId>/<yyyy>/<mm>/`), `Cache-Control: immutable`, dan dukungan update gambar pada `PATCH /merchant/products/:id` (`952bf91`).
- [x] Engine kompresi WebP client-side di Web (`createImageBitmap` + Canvas, zero extra npm dependency) & Flutter (`image_picker` + `flutter_image_compress`), hapus input URL teks manual di seluruh form (toko, produk, avatar kustom), tampilkan logo toko di halaman publik & kartu detail produk (`952bf91`, `f734fc5`).
- [x] Perjelas tombol upload/hapus dan bersihkan teks bantu logo toko (`f734fc5`).
- [x] Daftar akun demo seeder terpisah di `docs/demo-accounts.md` (`0728851`).

## Backlog & Status Audit (`docs/implementation-audit.md`)

- [x] **G1** Seragamkan kontrak `POST /api/v1/uploads` ke `snake_case` (`size`, `mime_type`) di backend & Flutter (`0c76da7`).
- [x] **G2** Tambah endpoint CRUD `/admin/categories*` di backend + OpenAPI/Bruno + integrasi web (`0c76da7`).
- [x] **G3** Hapus delegasi mock `adminService.sendPasswordRecovery` pada mode real; arahkan ke `/forgot-password` hingga mailer SMTP aktif (`5ae56b9`).
- [x] **G4** Pasang guard `requireMerchant` (`store.status === 'ACTIVE'`) di mutasi `merchant.routes.ts` & upload `products` (`0c76da7`).
- [x] **G5 (W3)** Isolasi test `m18_real_api_integration.test.ts` tanpa `seed:demo` destruktif otomatis (`b3e1353`).
- [x] **G6 (W5)** Tambah `usage_limit: 100` pada voucher mock `HEMAT5K` (web & Flutter parity + `seed-demo.ts`) (`b3e1353`).
- [x] **G7** Tampilkan rating & jumlah ulasan riil di `ProductCard` web & Flutter tanpa angka deterministik (`5ae56b9`).
- [ ] **G8** Pantau deprecation KGP `flutter_image_compress_common` untuk kompatibilitas Flutter mendatang (upstream non-blocking).
- [x] **G9** Hapus `continue-on-error: true` job `flutter-quality` di `.github/workflows/ci.yml` (`b3e1353`).
- [x] **G10** Perbaiki label statis `27 varian sama` di `scripts/demo-e2e.sh:33` menjadi hitungan dinamis `42 varian sama` (`b3e1353`).

## Definition of Done demo akhir

- Web dan Android memakai data/perilaku parity.
- Semua alur inti bisa didemokan tanpa error.
- Tema UNIDA konsisten; tidak ada hex liar di halaman.
- Loading/empty/error/success state tersedia di layar utama.
- Build web, typecheck, test, dan Flutter check tercatat.
- Tidak ada secret di klien/repo.
- Dokumentasi tidak mengklaim backend/Auth/DB yang belum ada.
