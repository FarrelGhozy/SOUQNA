# Implementation Audit — Dokumen vs Code

Tanggal: 2026-10-30
Status: audit awal fase M9. **Tidak ada perubahan code pada fase ini.**

> Catatan status: temuan **D1–D12** pada bagian 2 sudah diperbaiki di fase M9.
> Temuan **C1–C9**, **C11**, dan **C12** pada bagian 3 sudah diperbaiki di fase M10–M11 (scoping mock, design token Biru UNIDA Gontor, redesign web, tema Flutter, label status, 404 route, toast UI).
> Gap code yang tersisa adalah C10 (mock delete admin & reset route) dan C13 (CI & automated testing). Baris bukti di bawah sengaja mempertahankan nomor baris saat audit dilakukan.

Tujuan: memastikan dokumentasi tidak menjanjikan perilaku yang belum ada, dan
setiap penyimpangan code punya issue perbaikan yang jelas. Baseline
`SOUQNA_MVP.md` tetap acuan dan tidak diubah.

## 1. Ringkasan

- Baseline demo mock M0–M8 sudah berjalan: `bun run build`, `tsc --noEmit`, dan
  `./scripts/demo-e2e.sh` lolos.
- Flutter SDK belum terpasang di mesin ini; `flutter analyze`/`flutter test`
  belum diverifikasi.
- Masalah utama bukan crash, tetapi **overclaim dokumentasi** dan beberapa
  perilaku mock yang belum sesuai aturan bisnis:
  - order pembeli belum difilter per user,
  - cart belum per user,
  - detail order/checkout belum memeriksa kepemilikan,
  - beberapa klaim parity/acceptance belum terbukti.
- Tema UNIDA belum diterapkan: web belum punya token warna; Flutter masih
  memakai `colorSchemeSeed: Colors.green`.

## 2. Dokumentasi basi / tidak akurat

| # | Temuan | Bukti | Dampak | Tindakan |
|---|---|---|---|---|
| D1 | Daftar file mock web tidak sesuai kenyataan | `docs/frontend-mock.md:7-23` menyebut `users.mock.ts`, `cart.mock.ts`, `orders.mock.ts`, `wishlist.mock.ts`, `chat.mock.ts`, `reviews.mock.ts`, `vouchers.mock.ts`; aktual hanya `categories.mock.ts`, `stores.mock.ts`, `products.mock.ts`, `extras.mock.ts` | Kontributor bingung, dokumentasi tidak bisa dipercaya | Tulis ulang `frontend-mock.md` |
| D2 | Struktur frontend didokumentasikan sebagai aktual padahal target | `docs/repo-structure.md:27-35` menyebut `app/providers.tsx`, `routes/public.tsx`, `features/*`, `hooks`, `supabase.ts`; aktual `routes/router.tsx`, `routes/guards.tsx`, `layouts/layouts.tsx`, page flat | Salah paham arsitektur | Pisahkan “aktual” dan “target refactor” |
| D3 | ERD ditulis belum ada | `docs/repo-structure.md:14`, `docs/data-model.md:44` | Dokumen saling bertentangan | Tautkan `docs/ERD.md` dan hapus TODO |
| D4 | Struktur Flutter tidak sesuai kenyataan | `docs/flutter-mock.md:10-26` menyebut `app/router.dart`, `core/config`, `core/errors`, `shared/theme`; aktual `app/app.dart`, `app/bottom_nav.dart`, `core/api`, `core/auth`, `core/utils`, `shared/widgets` | Kontributor membuat file duplikat | Tulis ulang `flutter-mock.md` |
| D5 | Guard diklaim membaca `/me` | `frontend/AGENTS.md:17` vs `frontend/src/routes/guards.tsx:8` yang memakai `currentSession()` sinkron | Migrasi backend bisa salah asumsi | Dokumentasikan perilaku aktual; jadikan async `/me` target backend |
| D6 | Dio diklaim memakai interceptor mock | `flutter/AGENTS.md` dan `docs/flutter-mock.md:35` vs `flutter/lib/core/api/api_client.dart:9` yang hanya memakai `const useMock = true` | Klaim arsitektur tidak benar | Koreksi dokumen atau buat interceptor di fase backend |
| D7 | Parity diklaim penuh | `docs/parity-audit.md:7-16` vs `scripts/demo-e2e.sh:12-22` yang hanya membandingkan ID | Kualitas parity tidak terukur | Turunkan klaim menjadi parity ID; tambah audit manual/script nilai |
| D8 | Acceptance mencampur target backend dan status mock | `docs/acceptance-roadmap.md:5-15`; `TODO.md` semua `[x]` | Pembaca mengira Google auth, delete account, backend sudah ada | Buat matriks status per kapabilitas |
| D9 | OpenAPI belum lengkap dibanding kontrak | `docs/api-contract.md:39` vs path `docs/openapi.yaml` | Kontrak backend tidak konsisten | Lengkapi stub atau tandai eksplisit |
| D10 | README menyebut Axios sebagai transport aktif | `README.md:19`, `frontend/AGENTS.md:4`; `frontend/src/lib/api-client.ts` masih mock murni | Ekspektasi implementasi keliru | Jelaskan Axios = transport cadangan sampai backend |
| D11 | TODO tidak punya fase maturity | `TODO.md` seluruh M0–M8 `[x]`, tidak ada item desain/quality | Pekerjaan berikutnya tidak terlihat | Reset TODO ke baseline + M9–M12 |
| D12 | Typo dan aturan agen tidak lengkap | `AGENTS.md:3` (“Jawab炖”) | Kualitas dokumen rendah | Perbaiki dan tambah aturan docs-first |

## 3. Perilaku code yang belum sesuai aturan/dokumen

| # | Prioritas | Temuan | Bukti | Dampak | Issue |
|---|---|---|---|---|---|
| C1 | P0 | `/orders` pembeli menampilkan semua order, bukan hanya milik user | `frontend/src/lib/api-client.ts:751-753`; `frontend/src/pages/OrdersPage.tsx:24`; Flutter `flutter/lib/core/api/api_client.dart:796-801` | Data user lain terlihat; demo multi-akun salah | #11 |
| C2 | P0 | Cart memakai satu key global `souqna:cart`, bukan per user | `frontend/src/lib/api-client.ts:285-296`; Flutter `_cart` statis | Ganti akun tetap melihat cart yang sama | #11 |
| C3 | P0 | `getOrder`/`getCheckout` tidak memeriksa pemilik | `frontend/src/lib/api-client.ts:742-759` | ID order/checkout bisa dibaca user login lain; melanggar aturan IDOR di baseline | #11 |
| C4 | P1 | Tipe `Order` mock belum punya `handover_location_snapshot` dan snapshot pembeli | `frontend/src/types/index.ts` vs `docs/ERD.md:46` | Mock tidak setara kontrak backend | #9/#11 |
| C5 | P1 | Persistensi Flutter hanya menyimpan ID sesi; user baru/override/`hasStore` tidak pulih | `flutter/lib/core/auth/mock_auth.dart:22-30`, `:124-137` | Reload aplikasi kehilangan identitas toko/profil | #16 |
| C6 | P1 | Metrik “Pendapatan” merchant menghitung order belum lunas; admin hanya `completed` | `MerchantDashboardPage.tsx:33-35` vs `api-client.ts:1168-1170` | Angka dashboard menyesatkan | #17 |
| C7 | P1 | Status order ditampilkan sebagai enum mentah | `OrdersPage.tsx:31`; `OrderDetailPage.tsx:77` | UI tidak ramah pengguna | #17 |
| C8 | P2 | Tambah keranjang memakai `alert()` | `ProductDetailPage.tsx:72` | Feedback tidak konsisten dengan design system | #17 |
| C9 | P2 | Tidak ada route 404/error boundary | `frontend/src/routes/router.tsx` | URL salah menampilkan layar kosong | #17 |
| C10 | P2 | Admin users belum punya mock delete account; reset password belum punya route | `AdminUsersPage.tsx:6`, `router.tsx` | Tidak sesuai daftar halaman/acceptance | Backlog |
| C11 | P2 | Web belum punya design token; link default hijau | `frontend/src/index.css:1-2` | Tidak sesuai brand | #12 |
| C12 | P2 | Flutter masih hijau | `flutter/lib/app/app.dart:10` | Tidak sesuai brand | #16 |
| C13 | P2 | Tidak ada unit/component test, lint, typecheck script, CI | Tidak ada file test/config di repo | Regresi tidak terdeteksi | #19 |
| C14 | P1 | Navbar campur pembeli+penjual; tanpa mode fokus saat buka toko | `frontend/src/layouts/layouts.tsx:22-227` sebelum M13 | Merchant tidak fokus jualan, risiko salah konteks | M13, diperbaiki 2026-10-30 |
| C15 | P2 | Card produk tanpa nama toko | `frontend/src/components/ProductCard.tsx:8-92` sebelum M13 | Pembeli tidak tahu asal toko di katalog | M13, diperbaiki 2026-10-30 |
| C16 | P1 | Double Scaffold & AppBar pada mode penjual Flutter | `flutter/lib/app/bottom_nav.dart` & layar merchant | Dua AppBar bertumpuk vertikal dan navigasi tumpang tindih | M13 polish, diperbaiki 2026-10-30 |
| C17 | P1 | Navigasi toggle sellerMode Flutter tidak reset indeks tab | `flutter/lib/app/bottom_nav.dart:36-45` | Masuk mode toko dari tab 4 (Akun) langsung dialihkan ke tab 4 (Pasar) | M13 polish, diperbaiki 2026-10-30 |
| C18 | P2 | Nama toko pada ProductCard Flutter belum berupa tautan navigasi | `flutter/lib/shared/widgets/product_card.dart` | Pembeli tidak bisa membuka detail toko langsung dari card | M13 polish, diperbaiki 2026-10-30 |
| C19 | P2 | Status order dan produk Flutter masih menampilkan enum mentah | Layar `orders_screen.dart`, `order_detail_screen.dart`, `product_list_screen.dart` | Tidak ramah pengguna, inkonsisten dengan Web | M13 polish, diperbaiki 2026-10-30 via `StatusBadge` |

## 4. Matriks status kapabilitas

Legenda: **Mock** = ada di UI/data dummy, **Parsial** = ada sebagian,
**Target** = hanya kontrak/rencana backend, **Belum** = belum ada.

| Kapabilitas | Web | Flutter | Status dokumen | Catatan |
|---|---|---|---|---|
| Katalog/search/filter/pagination | Mock | Mock | Sesuai | Perlu polish UI |
| Detail produk + varian + stok | Mock | Mock | Sesuai | Perlu polish UI |
| Detail toko | Mock | Mock | Sesuai | Perlu polish UI |
| Login/register dummy | Mock | Mock | Sesuai | Bukan Supabase real |
| Google login | Belum | Belum | Target | Deferred backend |
| Reset password | Belum | Belum | Target | Belum ada route |
| Profil edit | Mock | Mock | Sesuai | Persistensi Flutter terbatas |
| Cart multi-toko | Mock | Mock | Sebagian | Belum per user |
| Checkout multi-merchant | Mock | Mock | Sesuai | Perlu uji ownership |
| Voucher | Mock | Mock | Sesuai | Admin web |
| COD/status order | Mock | Mock | Sesuai | Label UI perlu diperbaiki |
| Wishlist | Mock | Mock | Sesuai | Perlu uji multi-user |
| Review | Mock | Mock | Sesuai | Perlu uji completed/1 item |
| Chat + purge 7 hari | Mock | Mock | Sesuai | UI perlu polish |
| Merchant CRUD | Mock | Mock | Sesuai | Perlu uji ownership |
| Mode penjual + navbar fokus | Mock | Mock | Sesuai | M13: seller_mode per-user, tombol kembali |
| Nama toko di card | Mock | Mock | Sesuai | M13: prop storeName via getStores |
| Admin panel | Mock | Tidak ada | Sesuai by design | Admin Android opsional |
| Delete account + anonimisasi | Belum | Belum | Target | Deferred backend |
| Upload Storage | Belum | Belum | Target | Saat ini URL manual |
| Backend/DB/Auth real | Belum | Belum | Target | Jangan dikerjakan di M9–M12 |

## 5. Keputusan yang diambil

1. **Dokumentasi mengikuti code saat ini**, bukan sebaliknya, untuk hal yang
   memang keputusan mock (guard sinkron, transport mock, admin web-only).
2. **Penyimpangan aturan bisnis tetap diperbaiki di code** dan dicatat sebagai
   issue P0/P1; dokumen tidak boleh menormalkan bug (mis. order lintas user).
3. **Parity tidak diklaim penuh** sampai ada verifikasi nilai (harga/stok/status)
   dan uji interaksi web↔Flutter.
4. **Tema UNIDA** menjadi acuan baru di `docs/design-system.md`; semua halaman
   web/Flutter mengikuti token tersebut.
5. **Backend tetap deferred.** Issue M9–M12 hanya menyentuh klien/mock,
   dokumentasi, kualitas, dan rilis demo.
6. **Setiap pekerjaan code** harus merujuk issue dan memperbarui dokumen bila
   perilaku berubah.

## 6. Cara verifikasi audit ini

```bash
# Baseline tetap hijau tanpa perubahan code
cd frontend && bun run build
cd frontend && bunx tsc --noEmit
./scripts/demo-e2e.sh

# Cek tidak ada file code yang berubah di fase M9
git diff --stat -- frontend flutter backend db

# Cek referensi file mock yang sudah tidak ada
rg "users\.mock|cart\.mock|orders\.mock|wishlist\.mock|chat\.mock|reviews\.mock|vouchers\.mock" docs README.md AGENTS.md frontend flutter
```

Hasil yang diharapkan untuk fase M9:

- Perintah build/tsc/demo tetap lolos.
- `git diff` hanya menyentuh dokumentasi dan metadata.
- Tidak ada referensi file mock hantu.
- Setiap temuan punya issue atau catatan backlog.

---

## 5. Audit Playwright & Perbaikan Responsivitas (2026-11-08)

Audit menyeluruh visual & fungsional menggunakan Playwright di seluruh rute (Desktop 1280×800 dan Mobile 390×844) dengan total 62 tangkapan layar.

### Ringkasan Temuan & Perbaikan

1. **Standarisasi Ikon Lucide**:
   - Pemasangan `lucide-react` menggantikan seluruh implementasi SVG manual di `frontend/src/components/ui/Icons.tsx`.
   - Menghilangkan duplikasi ikon dan mencegah penggunaan ikon/template AI.
2. **Data Flow & Mock Correctness**:
   - Menambahkan snapshot `OrderItem` untuk `ord-01` dan `ord-02` di `frontend/src/mocks/extras.mock.ts`, menyelesaikan bug pesan `"(Snapshot item tidak tersedia)"`.
   - Menghubungkan `default_location` dari profil pengguna ke form checkout saat metode `merchant_delivery` dipilih.
   - Menyelaraskan status visual voucher `KADALUARSA` menjadi badge merah `"Kedaluwarsa"` pada admin panel.
   - Menambahkan field `image_url` pada `CartDetailed` dan memperjelas label ringkasan keranjang: `Total Harga ({lines.length} barang, {totalQty} pcs)`.
3. **Responsivitas & Navigasi Mobile (<768px)**:
   - Menyediakan `AdminMobileNav` (horizontal pill bar) dan navigasi bawah admin khusus pada `MobileBottomNav` di area `/admin/*`.
   - Membungkus tabel admin dengan `.table-responsive` (`min-width: 620px`) agar kolom aksi tidak terpotong.
   - Mengubah layout `/chat` di mobile menjadi master-detail (daftar kontak full-width ↔ thread obrolan full-width dengan tombol `ArrowLeft`).
   - Menyembunyikan `FloatingChatButton` pada checkout, detail produk/toko, obrolan, dan admin panel untuk mencegah tumpang tindih elemen.
   - Menyederhanakan formulir pencarian mobile dengan toggle `"Filter & Urutan"`.
4. **Verifikasi Kualitas**:
   - `bun run build`: Lolos.
   - `bunx tsc --noEmit`: 0 error.
   - `bun test`: 22/22 tes lolos.
   - `./scripts/demo-e2e.sh`: Lolos 100%.
   - Playwright automated audit: 0 console errors, seluruh alur interaksi terverifikasi.

---

## 6. Audit & Sinkronisasi Profil Dinamis, Relokasi Navigasi Toko/Admin & Dokumen (2026-11-13)

Audit dan implementasi pembaruan profil pengguna dinamis, pembersihan bilah navigasi pembeli, dan sinkronisasi komprehensif antara dokumen proyek dengan aplikasi aktual.

### Ringkasan Temuan & Sinkronisasi

1. **Resolusi Gap Dokumentasi vs Kode Aktual**:
   - **D13 (Tabel Rute)**: `docs/pages-ux.md` (§8.1) sebelumnya menandai rute `*` (404) dan `/reset-password` sebagai "Belum" padahal `NotFoundPage.tsx` dan `ResetPasswordPage.tsx` sudah aktif di aplikasi. Ditambah pula pencatatan rute `/admin/stores` (`AdminStoresPage.tsx`) yang sebelumnya absen dari tabel rute.
   - **D14 (Kontrak API Admin Stores)**: `docs/api-contract.md` (§7.8) diperbarui dengan mendokumentasikan endpoint `GET /admin/stores` dan `POST /admin/stores/:id/status` yang sudah aktif di `src/lib/api-client.ts`.
   - **D15 (Atribut Avatar Profil)**: `avatar_url` pada entitas profil di `docs/data-model.md` (§5) kini telah direfleksikan secara formal pada interface `MockUser` di `frontend/src/types/index.ts`, `UserMock` di `flutter/lib/mocks/users_mock.dart`, payload `PATCH /me` di `docs/api-contract.md`, serta metode `updateProfile` di `mock-auth`.

2. **Pengelolaan Profil Dinamis & Aset Avatar Civitas**:
   - Pembuatan 6 varian avatar vektor SVG resmi bertema civitas akademika UNIDA Gontor di `frontend/public/images/avatars/` (`avatar-student-m1.svg`, `avatar-student-f1.svg`, `avatar-student-m2.svg`, `avatar-student-f2.svg`, `avatar-lecturer-m.svg`, `avatar-staff-f.svg`).
   - Penambahan modal pemilih avatar (Avatar Picker Modal) di `ProfilePage.tsx` lengkap dengan seleksi visual, opsi upload gambar lokal via FileReader (data-URL < 2MB), dan opsi pemulihan ke inisial nama.
   - Sinkronisasi render avatar foto profil bulat (dengan aksen border emas UNIDA dan fallback `onError` ke inisial) di Header desktop dan Halaman Profil.

3. **Relokasi Akses Toko & Admin ke Halaman Profil**:
   - Penghapusan tautan `Toko Saya` dan `Admin` dari bilah navigasi desktop pembeli di `layouts.tsx`.
   - Penyediaan kartu akses terpusat di `ProfilePage.tsx`:
     - Kartu Merchant Centre: Hanya muncul jika `hasStore === true`, menyediakan tombol aktifasi mode penjual (`setSellerMode(true)` & redirect ke `/merchant`) serta shortcut cepat modul toko.
     - Kartu Buka Toko: Muncul bagi pengguna non-merchant untuk pendaftaran toko baru kampus.
     - Kartu Administrator: Hanya muncul jika `role === 'admin'`, menyediakan tombol langsung ke `/admin` dan shortcut cepat seluruh modul administrasi.

4. **Verifikasi Kualitas**:
   - `bun run build`: Lolos.
   - `bunx tsc --noEmit`: 0 error.
   - `bun test`: 37/37 tes lolos (termasuk 4 tes baru di `src/tests/profile_avatar.test.ts`).
   - `./scripts/demo-e2e.sh`: Lolos 100% parity data web ↔ flutter dan kontrak mock.

---

## 7. Audit & Integrasi Real API (Milestone 18 — 2026-11-14)

Audit implementasi integrasi lapisan antarmuka Web React (`frontend/src/lib/api-client.ts`) dan Mobile Flutter (`flutter/lib/core/api/api_client.dart`) ke backend REST API Elysia.js + Prisma ORM + MySQL 8.0.

### Ringkasan Eksekusi & Validasi

1. **Dual-Mode Transport & Zero Breaking Changes**:
   - Lapisan antarmuka mempertahankan interface TypeScript/Dart dan kompatibilitas 100% tanpa mengubah logika komponen tampilan.
   - Pilihan mode transport dikendalikan via `VITE_USE_MOCK` (Web) dan `useMock` (Flutter). Saat `false`, seluruh panggilan diarahkan ke server Elysia di `http://localhost:3000/api/v1`.
2. **HTTP Interceptor & Token Rotation Lifecycle**:
   - Web Axios Interceptor: Otomatis menginjeksi header `Authorization: Bearer <access_token>`, mendeteksi status HTTP `401 Unauthorized`, memanggil rotasi token via `POST /auth/refresh`, memperbarui token di storage, dan mengulang (retry) antrean request.
   - Flutter Dio Interceptor: Menggunakan `QueuedInterceptorsWrapper` untuk auto-retry dan auto-refresh token JWT.
3. **Migrasi Modul End-to-End**:
   - Auth & Profil: `login`, `register`, `getMe`, `updateMe`, rotasi refresh token.
   - Katalog & Toko: Kategori, daftar gerai toko, detail produk, varian, dan pencarian/filter harga/sort/pagination.
   - Keranjang & Checkout Atomik: Pemetaan item multi-toko, kalkulasi preview diskon voucher COD, dan pembuatan order atomik multi-toko.
   - Pesanan COD 4-Tahap: Pelacakan riwayat pesanan, konfirmasi serah terima COD tunai, pembatalan, dan aksi merchant.
   - Operasi Merchant & Admin: Manajemen gerai toko, varian, audit log, moderasi toko/produk, dan voucher.
4. **Verifikasi Kualitas**:
   - `frontend/src/tests/m18_real_api_integration.test.ts`: 10/10 pengujian integrasi live ke Elysia server + MySQL lolos 100%.
   - `bun run verify` di `frontend/`: 47/47 tes lolos (typecheck 0 error, build 274ms).
   - `bun test` di `backend/`: 66/66 tes lolos.
   - `./scripts/demo-e2e.sh`: Lolos 100%.

---

## 8. Audit Auth & Google Login (2026-11-14)

Penelusuran logika auth yang salah/ambigu + tombol Google ambigu. Rancangan penuh di `docs/auth-issues-and-google-login-design.md`; status di `TODO.md` Audit Auth & Rancangan Google Login.

- L1 password mock diabaikan (web `LoginPage.tsx:49`, Flutter `login_screen.dart:45-52`).
- L2 register abaikan password, duplikat malah login (`mock-auth.ts:140-152` vs backend `409`).
- L3 tombol Google dummy pesan "pemeliharaan" (`LoginPage.tsx:83-105`, Flutter `226-257`).
- L4 reset password `setTimeout` tanpa token (`ResetPasswordPage.tsx:27-50`).
- L5 admin recovery hanya audit log, backend tanpa endpoint (`api-client.ts:2213-2220`).
- L6 `DELETE /admin/users/:id` mode real 404 — backend hanya `PATCH /users/:id/status`.
- L7 persist Flutter rapuh (`mock_auth.dart:48-90,180,198-238`).
- L8 duplikat email beda casing; L9 token basi tidak dibersihkan saat ganti sesi.
- D13–D18: `docs/product.md`, `README.md`, `roles-flows.md`, `acceptance-roadmap.md`, `frontend/.env.example`, `flutter/pubspec.yaml` masih sebut Supabase — seharusnya Native JWT + MySQL M14–M18. **Diperbaiki 2026-11-14** (lihat TODO Audit Auth & `auth-issues-and-google-login-design.md` §3).

---

## 9. Audit Bug Logic & Flow Data vs Real Usage (2026-11-14)

Temuan bedah kode aktual (bukan klaim dokumen). Rincian penuh: `docs/logic-bugs-audit-2026-11-14.md`; status pengerjaan: `TODO.md` M19.

- P0: `mark-paid` real salah endpoint; `RECEIVED_BY_BUYER` hilang di Prisma; `ready/out` tanpa guard; preview lolos hidden/inactive; sortir harga + paginasi; filter harga web vs backend beda; lokasi serah terima digabung; race stok/voucher; gambar real hilang.
- P1: JWT `has_store` basi + guard sinkron; token nonaktif lolos; Flutter merchant/cart hilang restart; direct URL bocor; varian `is_active` mati; merge over-stok; cascade cart; voucher limit/persen; kode checkout; catatan per-toko; history `PENDING→PENDING`; review snapshot; chat merchant + read receipt + purge; pendapatan 3 definisi; hapus user mock dangkal; wishlist N+1; fee basi; default produk live.
- P2: checkout buta total; cart all-or-nothing; `Beli Sekarang` ke cart; label pembayaran; koersi fee; min negatif; dashboard hardcode; mapping status real.
