# 7. Kontrak API `/api/v1` — SOUQNA REST API

> **Single Source of Truth:** Kontrak resmi yang berlaku saat ini berada di folder [`../api-spec/`](../api-spec/README.md) (`api-spec/openapi.yaml`, `api-spec/bruno/`, dan `api-spec/standards/`).
> Dokumen ini dipertahankan sebagai ringkasan kompatibilitas; lihat `../api-spec/audit/contract-sync-audit.md` untuk matriks sinkronisasi endpoint aktual vs rencana.

---

## 7.1 Konvensi Umum

1. **Base URL**: `/api/v1`
2. **Format Data**: Request dan Response selalu menggunakan JSON dengan penamaan properti `snake_case`.
3. **Mata Uang & Nominal**: Integer atau desimal numerik dalam Rupiah (IDR), tidak memakai format string formatted di API.
4. **Waktu**: Format ISO-8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`), disajikan dalam zona waktu Asia/Jakarta di klien.
5. **Autentikasi**: Header HTTP `Authorization: Bearer <access_token>`.
6. **Standar Response Envelope**:
   - Respon Berhasil (2xx):
     ```json
     {
       "success": true,
       "message": "Operasi berhasil",
       "data": { ... }
     }
     ```
   - Respon Berhasil Pagination List:
     ```json
     {
       "success": true,
       "message": "Data berhasil dimuat",
       "data": [ ... ],
       "meta": {
         "page": 1,
         "limit": 12,
         "total_items": 48,
         "total_pages": 4
       }
     }
     ```
   - Respon Gagal (4xx / 5xx):
     ```json
     {
       "success": false,
       "message": "Pesan kesalahan dalam Bahasa Indonesia",
       "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | INTERNAL_ERROR",
       "errors": [
         { "field": "email", "message": "Format email kampus tidak valid" }
       ]
     }
     ```

---

## 7.2 Modul Autentikasi (`/api/v1/auth` — Better Auth)

> Rute autentikasi memakai payload native **Better Auth** (`bearer()` + Session Cookie + header `set-auth-token`), tidak dibungkus envelope SOUQNA `{ success, data }`.

| Method | Endpoint | Akses | Deskripsi & Payload |
|---|---|---|---|
| `GET` | `/health` | Publik | Cek status layanan API & koneksi DB (juga tersedia di `/health` root server). |
| `GET` | `/seo/render` | Internal/Nginx | Prerender HTML5 ringan berisi meta Open Graph, Twitter Card, `canonical`, `robots`, dan JSON-LD untuk crawler (membaca header `X-SEO-Original-URI` atau query `path`). Dipasang di root server (sejajar `/health`). |
| `GET` | `/seo/sitemap.xml` | Publik (via Nginx `/sitemap.xml`) | Sitemap XML dinamis (`/`, `/search`, produk `PUBLISHED` di toko `ACTIVE`, dan toko `ACTIVE`) dengan cache in-memory 60 detik. |
| `POST` | `/auth/sign-up/email` | Publik | Registrasi akun baru civitas (`name`, `email`, `password`). Auto-create `Profile`.<br>Return: `{ token, user }` (HTTP `422` bila email duplikat) |
| `POST` | `/auth/sign-in/email` | Publik | Masuk email + password.<br>Return: `{ redirect, token, user }` + header `set-auth-token` |
| `GET` | `/auth/get-session` | Cookie/Bearer | Mengambil `{ session, user }` aktif atau `null` |
| `POST` | `/auth/sign-out` | Login | Mencabut sesi aktif di tabel `sessions`. Body `{}` -> `{ success: true }` |
| `POST` | `/auth/sign-in/social` | Publik | Masuk via Google OAuth Web atau `idToken` native Android (`google_sign_in` v7.2) |
| `GET` | `/mobile/oauth-callback` | Publik (Cookie) | Bridge redirect `302` ke `souqna://auth/callback` khusus fallback OAuth mobile |
| `POST` | `/auth/request-password-reset` | Publik | Meminta token reset password (`{ email, redirectTo }`) |
| `POST` | `/auth/reset-password` | Publik | Mengatur ulang kata sandi dengan `{ token, newPassword }` |
| `POST` | `/auth/change-password` | Login | Mengubah kata sandi akun aktif (`{ currentPassword, newPassword, revokeOtherSessions? }`) |

---

## 7.3 Modul Pengguna & Profil (`/api/v1/me`)

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/me` | Login | Mengambil data sesi pengguna aktif, profil, role live DB, dan informasi toko jika merchant. |
| `PATCH` | `/me` | Login | Memperbarui profil pribadi.<br>Body: `{ full_name?, phone?, default_location?, avatar_url? }` |

---

## 7.4 Modul Media & Upload (`/api/v1/uploads`)

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `POST` | `/uploads` | Login | Mengunggah gambar **WebP (`image/webp`)** terkompresi via Multipart Form-data (`folder`: `avatars` / `stores` / `products`, `file`: binary). Validasi magic bytes `RIFF....WEBP`, batas `1 MB` (`avatars`/`stores`) & `2 MB` (`products`), disimpan ke bucket S3 privat terstruktur (`avatars/<userId>/...`, `stores/<storeId>/logo-...`, `products/<storeId>/<yyyy>/<mm>/...`) dengan `Cache-Control: public, max-age=31536000, immutable`. |
| `GET` | `/media/*` | Publik | Proxy read-only berkas dari bucket S3 privat tanpa ekspos endpoint S3. Allowlist prefix `avatars/`, `stores/`, `products/` (anti traversal), mendukung `ETag`/`If-None-Match` (`304`), `Cache-Control: immutable`, `nosniff`, `Cross-Origin-Resource-Policy: cross-origin`, dan CSP sandbox khusus SVG demo. |

---

## 7.5 Modul Publik: Katalog & Toko

| Method | Endpoint | Akses | Parameter / Deskripsi |
|---|---|---|---|
| `GET` | `/categories` | Publik | Daftar seluruh kategori aktif civitas (di UI web, rute `/categories` dialihkan ke `/search`). |
| `GET` | `/products` | Publik | Query: `q`, `category_id`, `store_id`, `min_price`, `max_price`, `sort` (latest, price_asc, price_desc, rating), `page`, `limit`. Hanya produk dengan status `PUBLISHED` dari toko `ACTIVE`. |
| `GET` | `/products/:id` | Publik | Detail produk lengkap, daftar varian, gambar, dan reputasi toko. |
| `GET` | `/products/:id/reviews`| Publik | Ulasan pembeli terverifikasi dari pesanan selesai. |
| `GET` | `/stores` | Publik | Daftar seluruh gerai toko merchant kampus yang aktif. |
| `GET` | `/stores/:id` | Publik | Profil publik toko, lokasi penyerahan COD gerai, opsi pengantaran & ongkir. |
| `GET` | `/stores/:id/products`| Publik | Katalog produk yang dijual oleh toko tertentu. |

---

## 7.6 Modul Keranjang & Checkout (`/api/v1/cart` & `/api/v1/checkout`)

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/cart` | Pembeli | Mengambil item keranjang pengguna yang login, dikelompokkan per toko penjual. |
| `POST` | `/cart/items` | Pembeli | Menambah varian produk ke keranjang.<br>Body: `{ product_variant_id, quantity }` |
| `PATCH` | `/cart/items/:id` | Pembeli | Mengubah kuantitas item keranjang (`quantity`). Jika 0, otomatis dihapus. |
| `DELETE`| `/cart/items/:id` | Pembeli | Menghapus item dari keranjang. |
| `POST` | `/checkout/preview`| Pembeli | Simulasi perhitungan subtotal, diskon voucher kampus (pembulatan kelipatan 100), ongkir per toko, dan grand total sebelum transaksi dibuat. |
| `POST` | `/checkout` | Pembeli | Mengeksekusi transaksi checkout atomik (`prisma.$transaction`).<br>Body: `{ items, fulfillment_options, handover_location, handover_locations?, buyer_note?, voucher_code? }`<br>Sistem memotong stok varian, mencatat voucher, dan memecah 1 keranjang menjadi $N$ pesanan per toko (`orders`). |
| `GET` | `/checkouts/:id` | Pembeli/Admin | Mengambil detail induk checkout beserta seluruh nomor order toko pecahannya. |

---

## 7.7 Modul Pesanan Pembeli (`/api/v1/orders`)

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/orders` | Pembeli | Mengambil riwayat pesanan milik sendiri (terfilter ketat `buyer_id = req.user.id`). |
| `GET` | `/orders/:id` | Pembeli | Detail lengkap status pesanan, timeline status, lokasi titik temu COD, dan snapshot item belanja. |
| `POST` | `/orders/:id/cancel` | Pembeli | Membatalkan pesanan. **Hanya diizinkan** jika status order masih `PENDING_MERCHANT_CONFIRMATION`. Mengembalikan stok varian. |
| `POST` | `/orders/:id/confirm-received` | Pembeli | Mengonfirmasi barang pesanan telah diterima dengan baik di lokasi COD. Mengubah status menjadi `RECEIVED_BY_BUYER` (jika belum lunas) atau `COMPLETED` (jika sudah lunas). |

---

## 7.8 Modul Merchant (`/api/v1/merchant/*`)

Endpoint baca (`GET /merchant/*`), `reject`, dan `mark-paid` memvalidasi kepemilikan toko (`requireAuth` + `requireOwnedStore` memastikan `store.ownerId = req.user.id`). Seluruh mutasi toko, katalog, varian, dan pemenuhan pesanan (`PATCH /merchant/store`, `POST/PATCH/DELETE /merchant/products*`, `POST/PATCH /merchant/variants*`, `accept`, `ready-for-pickup`, `out-for-delivery`) wajib lolos `requireMerchant` (`store.status === 'ACTIVE'`).

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/merchant/store` | Merchant | Mengambil informasi detail toko milik pengguna yang login. |
| `POST` | `/merchant/store` | User | Mendaftarkan gerai toko baru (1 pengguna = maksimal 1 toko). |
| `PATCH` | `/merchant/store` | Merchant | Memperbarui nama toko, deskripsi, lokasi penyerahan gerai, dan ongkir pengantaran. |
| `GET` | `/merchant/products` | Merchant | Mengambil seluruh katalog produk milik toko sendiri (termasuk status draft/hidden). |
| `POST` | `/merchant/products` | Merchant | Membuat produk baru beserta varian awal dan gambar. |
| `PATCH` | `/merchant/products/:id` | Merchant | Mengubah informasi dasar produk, status tayang, serta gambar (`image_url` / `images`). |
| `DELETE`| `/merchant/products/:id` | Merchant | Menghapus produk jika belum ada transaksi, atau soft-delete/hide jika sudah ada order. |
| `POST` | `/merchant/products/:id/variants` | Merchant | Menambah variasi baru pada produk. |
| `PATCH` | `/merchant/variants/:id` | Merchant | Mengubah harga satuan, label variasi, atau stok fisik varian. |
| `GET` | `/merchant/orders` | Merchant | Mengambil daftar pesanan yang masuk ke toko sendiri. Query filter status: `pending`, `accepted`, `ready`, `completed`, `cancelled`. |
| `POST` | `/merchant/orders/:id/accept` | Merchant | Menerima pesanan masuk (`ACCEPTED`). |
| `POST` | `/merchant/orders/:id/reject` | Merchant | Menolak pesanan dengan alasan penolakan. Mengembalikan kuota stok. |
| `POST` | `/merchant/orders/:id/ready-for-pickup` | Merchant | Menandai barang pesanan siap diambil di gerai toko (`READY_FOR_PICKUP`). |
| `POST` | `/merchant/orders/:id/out-for-delivery` | Merchant | Menandai barang sedang diantar oleh kurir toko ke lokasi pemesan (`OUT_FOR_DELIVERY`). |
| `POST` | `/merchant/orders/:id/mark-paid` | Merchant | Menandai pembayaran tunai COD telah diterima dan lunas. Mengubah status menjadi `COMPLETED` jika barang sudah diterima (`RECEIVED_BY_BUYER`). |

---

## 7.9 Modul Wishlist, Ulasan & Obrolan Kampus

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/wishlist` | Pembeli | Daftar produk yang disimpan pengguna ke wishlist. |
| `POST` | `/wishlist/:product_id` | Pembeli | Menambahkan produk ke wishlist. |
| `DELETE`| `/wishlist/:product_id` | Pembeli | Menghapus produk dari wishlist. |
| `POST` | `/order-items/:id/review` | Pembeli | Memberikan ulasan bintang 1–5 dan review teks. Hanya bisa untuk item pesanan berstatus `COMPLETED` milik akun sendiri (1 ulasan per item). |
| `GET` | `/conversations` | Login | Mengambil daftar thread obrolan aktif pengguna (sebagai pembeli atau penjual). Pesan berusia >7 hari otomatis difilter. |
| `POST` | `/conversations` | Login | Memulai atau mengambil thread obrolan (`{ store_id, buyer_id? }`, mendukung inisiasi pembeli maupun penjual). |
| `GET` | `/conversations/:id/messages` | Login (Peserta) | Mengambil riwayat pesan obrolan. Pesan berusia >7 hari otomatis difilter. |
| `POST` | `/conversations/:id/messages` | Login (Peserta) | Mengirim pesan baru (`{ body }`, maksimal 2000 karakter). |
| `POST` | `/conversations/:id/read` | Login (Peserta) | Menandai seluruh pesan dalam thread obrolan telah dibaca oleh partisipan. |

---

## 7.10 Modul Admin Panel (`/api/v1/admin/*`)

Semua endpoint admin dilindungi guard role `RoleType.ADMIN`.

| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/admin/dashboard` | Admin | Statistik ringkas sistem: total omset COD, jumlah transaksi, pengguna aktif, dan toko terdaftar. |
| `GET` | `/admin/users` | Admin | Daftar seluruh pengguna civitas beserta status aktif. |
| `PATCH` | `/admin/users/:id/status` | Admin | Memblokir atau mengaktifkan kembali akun pengguna (mencabut seluruh sesi aktif bila dinonaktifkan). |
| `DELETE` | `/admin/users/:id` | Admin | Menghapus/menganonimkan user tanpa pesanan COD aktif (admin tidak dapat menghapus diri sendiri). |
| `GET` | `/admin/stores` | Admin | Daftar seluruh gerai toko civitas dengan filter status (`ACTIVE`, `INACTIVE`, `SUSPENDED`). |
| `PATCH` | `/admin/stores/:id/status`| Admin | Memoderasi status gerai toko (misal: suspend toko bermasalah) disertai catatan audit. |
| `GET` | `/admin/products` | Admin | Seluruh produk di pasar kampus dengan pencarian dan filter moderasi. |
| `PATCH` | `/admin/products/:id/status`| Admin | Menangguhkan produk (`SUSPENDED`) yang melanggar kebijakan kampus. |
| `GET` | `/admin/orders` | Admin | Audit transaksi COD kampus secara menyeluruh. |
| `GET` | `/admin/vouchers` | Admin | Daftar kupon promo voucher kampus. |
| `POST` | `/admin/vouchers` | Admin | Membuat kupon voucher diskon baru (persen/nominal, masa berlaku, kuota pemakaian). |
| `PATCH` | `/admin/vouchers/:id` | Admin | Mengubah status aktif atau kuota voucher. |
| `GET` | `/admin/categories` | Admin | Daftar seluruh kategori produk termasuk status nonaktif beserta jumlah produk. |
| `POST` | `/admin/categories` | Admin | Menambah kategori produk baru (slug unik + audit log). |
| `PATCH` | `/admin/categories/:id` | Admin | Memperbarui nama, deskripsi, atau status aktif kategori (+ audit log). |
| `DELETE` | `/admin/categories/:id` | Admin | Menonaktifkan kategori produk (soft delete + audit log). |
| `GET` | `/admin/audit-logs` | Admin | Riwayat rekaman audit aktivitas admin untuk akuntabilitas operasional. |
