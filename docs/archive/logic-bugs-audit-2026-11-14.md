> **[ARSIP HISTORIS — RESOLVED M19–M24]** Dokumen ini adalah snapshot audit pra-perbaikan (2026-11-14) dan beberapa path file lama di dalamnya sudah dipindahkan/dihapus. Status gap aktif kini tercatat di [../implementation-audit.md](../implementation-audit.md) dan [../../TODO.md](../../TODO.md).

# Audit Bug Logic & Flow Data SOUQNA — Real Usage

Tanggal: 2026-11-14
Sumber: bedah kode aktual `frontend/src`, `flutter/lib`, `backend/src`, `backend/prisma/schema.prisma`.
Baseline acuan: `SOUQNA_MVP.md` §5–§9. Dokumen ini temuan, bukan klaim selesai.

## 1. Ringkasan

- Alur paling rusak: penyelesaian COD 2-langkah (`received_by_buyer` + `paid` → `completed`) tidak bisa direpresentasikan di DB dan API real.
- Auth real bertumpu pada snapshot JWT, guard web bertumpu pada sesi mock sinkron → status toko/peran basi.
- Katalog/checkout/cancel balik ke perilaku benar di mock, tapi bocor di API real (filter status, guard transisi, lokasi per-toko).
- Parity web↔Flutter pecah di persistensi (cart/stok/sesi), voucher persen, dan `is_active` varian.

Gate perbaikan: `cd backend && bun run verify` (tsc + bun test), `cd frontend && bun run verify` (tsc + test + build), `./scripts/demo-e2e.sh`.

## 2. P0 — Merusak transaksi / keamanan / data

| ID | Alur | Temuan | Bukti | Real yang diharapkan | Usulan fix |
|---|---|---|---|---|---|
| P0-1 | COD lunas | `mark-paid` mode real salah endpoint: `confirm-received` dan `mark-paid` dua-duanya `POST /orders/:id/confirm-received` (milik pembeli). Merchant klik Lunas → 403. Backend tidak punya `POST /merchant/orders/:id/mark-paid`. | `frontend/src/lib/api-client.ts:1481-1500`, `backend/src/modules/merchant/merchant.routes.ts:271-343`, `backend/src/modules/order/order.routes.ts:65-81` | Pembeli confirm terima, merchant tandai tunai, `completed` hanya jika dua-duanya terpenuhi (§5.6). | Tambah endpoint merchant `mark-paid`, pisah dari `confirm-received`; perbaiki `transitionOrder` real mapping. |
| P0-2 | Status order | `OrderStatus` Prisma tanpa `RECEIVED_BY_BUYER`. Backend `confirmReceived` izinkan `ACCEPTED` → langsung `COMPLETED+PAID`. | `backend/prisma/schema.prisma:31-39`, `backend/src/modules/order/order.service.ts:234-288`, `frontend/src/types/index.ts:25` | State antara wajib ada; pembeli confirm setelah `ready/out`, merchant mark-paid terpisah. | Migrasi enum + kolom, pecah logika `confirmReceived` vs `markPaid`; update `mapOrderFromBackend` (`api-client.ts:216-247`) dan stepper. |
| P0-3 | Merchant guard | `readyForPickup` / `outForDelivery` tanpa cek `from==ACCEPTED` dan tanpa cek `delivery_method` cocok. | `backend/src/modules/merchant/merchant.service.ts:616-684` vs mock `frontend/src/lib/api-client.ts:850-862` | `pending` tidak bisa loncat ke `ready/out`; `pickup` vs `antar` tidak tertukar. | Tambah guard `from_status` + `delivery_method`; uji transisi ilegal. |
| P0-4 | Checkout validasi | `previewCheckout`/`executeCheckout` tidak cek `product.status==PUBLISHED` dan `store.status==ACTIVE`. Produk hidden / toko nonaktif tetap bisa checkout via API. | `backend/src/modules/order/cart-checkout.service.ts:240-287`, mock benar di `frontend/src/lib/api-client.ts:598-601` | Hidden/suspend/inactive ditolak dengan pesan jelas. | Tambah cek produk + toko di preview dan transaksi; samakan pesan dengan mock. |
| P0-5 | Harga sortir + paginasi | `orderBy: variants._count` tidak bermakna, lalu sort in-memory hanya 12 item halaman itu. | `backend/src/modules/catalog/catalog.service.ts:74-79,166-172` vs mock `frontend/src/lib/api-client.ts:1011-1023` | Termurah global, bukan termurah halaman. | Sort di query (join min price) atau sort global sebelum paginasi; tambah test sortir. |
| P0-6 | Filter harga beda | Web filter pakai `productMinPrice` (varian termurah), backend pakai `variants.some` dalam rentang. Contoh varian 10k+100k, filter 50k-150k: backend tampil, web hilang. | `frontend/src/lib/api-client.ts:1005-1007`, `backend/src/modules/catalog/catalog.service.ts:61-72` | Tampil jika ada varian cocok. | Samakan ke semantik `some`; perbaiki chip min/max + clamp negatif (`SearchPage.tsx:369-391`). |
| P0-7 | Lokasi serah terima | Real gabung semua lokasi jadi satu string, simpan sama ke semua order. | `frontend/src/lib/api-client.ts:1278-1281`, `backend/src/modules/order/cart-checkout.service.ts:495-498` vs mock `frontend/src/lib/api-client.ts:1348-1354` | Lokasi per-toko tersimpan per-order. | Kirim `fulfillment_options` + `handover_locations` per-store; migrasi kontrak. |
| P0-8 | Race stok/voucher | Pola check-then-decrement tanpa lock; cek `usageLimit` di luar transaksi. | `backend/src/modules/order/cart-checkout.service.ts:308,405-429,450-468` | Dua checkout bersamaan tidak oversell/over-redeem. | Update stok bersyarat `where stock>=qty` / lock, increment voucher atomik + uji konkurensi. |
| P0-9 | Gambar real hilang | Backend kirim `images[]`, frontend baca `image_url` tunggal yang tidak ada. | `backend/src/modules/catalog/catalog.service.ts:88-117`, `frontend/src/lib/api-client.ts:200-214`, `flutter/lib/core/api/api_client.dart:601-619` | Foto produk tampil di real mode. | Petakan `images[0]` → `image_url`; Flutter sama; tambah fallback `onError`. |

## 3. P1 — Flow data salah / tidak konsisten

### Auth & sesi

- **JWT basi + guard sinkron.** JWT tanam `has_store` saat login (`auth.service.ts:173-175`), middleware percaya payload (`auth.middleware.ts:31-36`). Guard web baca `currentSession()` sinkron (`routes/guards.tsx:13-18`). Habis bikin toko + reload cepat → redirect ke `/become-merchant` walau DB sudah punya toko. Fix: guard async pakai `GET /me` atau refresh sesi setelah `createMyStore`.
- **Token nonaktif lolos.** `authContext` tidak cek `isActive`; `setUserStatus` tidak revoke token (`admin.service.ts:80-104`). User dinonaktifkan masih bisa pakai access token sampai expired. Fix: cek `isActive` di middleware / revoke access via denylist singkat.
- **Flutter merchant hilang.** Web `attachStore` update `extra-users` + override (`mock-auth.ts:328-350`); Flutter hanya session (`mock_auth.dart:315-322`) dan `ensureLoaded` utamakan `_findById` basi (`mock_auth.dart:98-111`). Fix: persist extras + override `hasStore/storeId/role` seperti web.
- **Cart/stok Flutter volatile.** Web persist `localStorage`, Flutter in-memory (`api_client.dart:688-763`). Fix: persist cart/stok ke `SharedPreferences` per-user seperti web.

### Katalog & toko

- **Direct URL bocor.** `getProduct`/`getStore`/`getStoreProducts` tidak filter status (`api-client.ts:1026-1059`); backend `getProductById`/`getStoreById` juga tidak (`catalog.service.ts:187-370`). Produk `hidden/suspended` (`prod-10`, `prod-20`) dan toko `inactive` (`store-04`) + `prod-18` bocor via link. Fix: 404 / sembunyikan untuk publik, kecuali pemilik/admin.
- **Varian `is_active` mati di UI.** Flutter model tanpa field itu (`products_mock.dart:2-8`); web selector + `addToCart` mock tidak cek itu (`ProductDetailPage.tsx:301-339`, `api-client.ts:1155-1169`) padahal backend tolak (`cart-checkout.service.ts:111`). Fix: disable varian nonaktif, cek di `detailLine`/`addToCart`.

### Cart → checkout

- **Merge guest over-stok.** Jumlahkan tanpa clamp (`mock-auth.ts:77-87`, Flutter `api_client.dart:739-758`). Fix: clamp ke stok + toast.
- **Cascade hapus varian.** `CartItem.variant onDelete: Cascade` (`schema.prisma:258`) bikin cart menyusut diam-diam; mock tampilkan blocked (`api-client.ts:591-596`). Fix: `Restrict` + status blocked.
- **Voucher limit di mock.** Mock abaikan `usage_limit/used_count` (`api-client.ts:633-644`, Flutter `860-872`); backend cek (`cart-checkout.service.ts:308`). Fix: mock simulasikan limit.
- **Voucher persen Flutter.** Model hanya `fixed_amount` (`vouchers_mock.dart:2-23`), hitung flat (`api_client.dart:860-872`). Web + backend dukung persen + `maximum_discount` + `round100`. Fix: tambah field + rumus parity.
- **Kode checkout.** Backend random 4 char tanpa retry (`cart-checkout.service.ts:432-435`); mock seq panjang array (`api-client.ts:1338`). Fix: retry unique / UUID + kode human readable terpisah.
- **Catatan per-toko.** UI satu `buyer_note` untuk semua toko (`CheckoutPage.tsx:311-319`); backend satu nilai untuk semua order. Fix: input catatan per-toko bila perlu, atau dokumentasikan satu catatan global.

### Order, review, chat

- **History `PENDING→PENDING`.** Backend tulis self-transition (`cart-checkout.service.ts:523-531`); mock `created→pending`. Fix: `CREATED→PENDING` atau tanpa baris awal.
- **Review dari snapshot rapuh.** Backend tolak jika `productId` null (`extra.service.ts:139-141`) walau snapshot ada. Setelah hard-delete produk, pembeli completed kehilangan hak ulas. Fix: izinkan review dari snapshot + `productId` nullable.
- **Chat merchant putus di real.** `POST /conversations` hanya terima `store_id` (`extra.routes.ts:103-118`), tapi UI merchant kirim `store_id+buyerId` (`ChatContext.tsx:101-102`, `api-client.ts:1925-1934`). Fix: tambah endpoint merchant-initiated atau pakai thread existing.
- **Read receipt lokal.** `isRead` tidak pernah ditulis server; web pakai `localStorage`, Flutter in-memory (`api-client.ts:2013-2019`, Flutter `1409-1414`). Fix: endpoint `POST /conversations/:id/read` + hitung unread server.
- **Purge preview vs isi.** `getConversations` ambil latest tanpa filter 7 hari (`extra.service.ts:199-205`), `getMessages` filter (`295-300`). Thread lama tampil preview tapi kosong saat dibuka. Fix: filter latest juga + placeholder "pesan lama terhapus".

### Merchant & admin

- **Pendapatan 3 definisi.** Merchant `completed+paid` (`MerchantDashboardPage.tsx:65-67`), admin mock `completed` (`api-client.ts:2229-2230`), backend `COMPLETED` (`admin.service.ts:9-22`). Fix: satu definisi `completed + paid`.
- **Hapus user mock dangkal.** Mock hanya anonimkan override (`api-client.ts:2274-2282`); backend suspend toko + revoke refresh (`admin.service.ts:149-197`). Sesi mock lama masih valid. Fix: mock ikut suspend toko + hapus cart/sesi.
- **Wishlist N+1.** Loop `getProduct` per item (`WishlistPage.tsx:26-29`); backend sudah return lengkap tapi web real buang datanya (`api-client.ts:1807-1815`). Fix: pakai payload wishlist langsung.
- **Fee antar basi.** Backend tidak nol-kan `deliveryFee` saat `deliveryAvailable=false` (`merchant.service.ts:121-132`); web mock nol-kan (`api-client.ts:1600`). Fix: samakan backend.
- **Produk default live.** Backend default `PUBLISHED` (`merchant.service.ts:242`, `schema.prisma:193`); web mock default `draft` (`api-client.ts:1645`). Fix: default `DRAFT`.

## 4. P2 — UX logic menyesatkan

- Checkout buta total: ganti metode/lokasi/voucher → `setPreview(null)`, tombol confirm tetap aktif (`CheckoutPage.tsx:213-269,386-393`). Fix: auto-recalc atau disable sampai preview valid; sembunyikan opsi antar jika `delivery_available=false`.
- Cart all-or-nothing: 1 item blocked → semua gagal (`CartPage.tsx:66-67`, `CheckoutPage.tsx:159-167`). Fix: exclude blocked + checkout item valid.
- `Beli Sekarang` hanya `addToCart` → `/cart` (`ProductDetailPage.tsx:411-419`). Fix: buy-now langsung checkout item itu atau ganti label.
- Label `Lanjut ke Pembayaran` (`CartPage.tsx:340`) untuk COD. Fix: `Lanjut ke Checkout COD`.
- `BecomeMerchantPage.tsx:85` koersi `Number(fee)||0` ubah input invalid jadi gratis ongkir. Fix: validasi string mentah.
- `SearchPage` izinkan `minPrice` negatif via ketik manual; chip tampil `Rp -5.000`. Fix: clamp `>=0`.
- Dashboard real hardcode `activeVouchers:2, reviews:0, conversations:0` + hitung status dari 1 halaman (`api-client.ts:2202-2212`). Fix: pakai agregat backend.
- Mapping status real `ready→ready_for_handover` (tipe tidak ada) + hilang `received_by_buyer` (`api-client.ts:216-247`). Fix: samakan enum + stepper.

## 5. Parity web↔Flutter yang pecah

- Persistensi: cart/stok/sesi web persist, Flutter hilang restart (lihat A3).
- Voucher persen/max/limit hanya web (lihat C).
- `is_active` varian tidak ada di Flutter (lihat B7).
- `attachStore`/role admin: web preservasi admin (`mock-auth.ts:331`), Flutter `attachStore` ubah merchant kecuali admin? Sudah preservasi (`mock_auth.dart:318`) tapi tidak persist — tetap bug restart.

## 6. Rencana tindak lanjut

Masuk `TODO.md` M19 (P0 dulu, lalu P1, lalu P2). Setiap fix wajib bukti: `cd backend && bun run verify`, `cd frontend && bun run verify`, `./scripts/demo-e2e.sh`, plus skenario manual tercantum di tabel.
