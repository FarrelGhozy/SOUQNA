# 8. Halaman, Route & UX

> Disarikan dari §11–§12, dilengkapi route aktual dan target M10–M12.
> Acuan visual: `docs/design-system.md`.

## 8.1 Route web aktual

| Route | Layout | Guard | Halaman | Status |
|---|---|---|---|---|
| `/` | Public | — | Beranda | Ada |
| `/search` | Public | — | Pencarian + filter | Ada |
| `/categories` | Public | — | Redirect `<Navigate to="/search" replace />` | Dihapus → Search |
| `/products/:productId` | Public | — | Detail produk | Ada |
| `/stores/:storeId` | Public | — | Detail toko | Ada |
| `/login` | Auth | — | Login dummy | Ada |
| `/register` | Auth | — | Register dummy | Ada |
| `/cart` | Account | login | Keranjang | Ada |
| `/checkout` | Account | login | Checkout | Ada |
| `/checkout/success/:checkoutId` | Account | login | Sukses checkout | Ada |
| `/orders` | Account | login | Pesanan pembeli | Ada |
| `/orders/:orderId` | Account | login | Detail pesanan | Ada |
| `/wishlist` | Account | login | Wishlist | Ada |
| `/chat` | Account | login | Chat | Ada |
| `/me` | Account | login | Profil | Ada |
| `/become-merchant` | Account | login | Jadi merchant | Ada |
| `/merchant` | Merchant | punya toko | Dashboard merchant | Ada |
| `/merchant/store` | Merchant | punya toko | Profil toko | Ada |
| `/merchant/products` | Merchant | punya toko | Daftar produk | Ada |
| `/merchant/products/new` | Merchant | punya toko | Form produk | Ada |
| `/merchant/products/:productId/edit` | Merchant | punya toko | Edit produk | Ada |
| `/merchant/orders` | Merchant | punya toko | Order toko | Ada |
| `/merchant/orders/:orderId` | Merchant | punya toko | Detail order toko | Ada |
| `/admin` | Admin | admin | Dashboard admin | Ada |
| `/admin/users` | Admin | admin | Users | Ada |
| `/admin/categories` | Admin | admin | Kategori | Ada |
| `/admin/stores` | Admin | admin | Moderasi toko merchant | Ada |
| `/admin/products` | Admin | admin | Moderasi produk | Ada |
| `/admin/orders` | Admin | admin | Semua order | Ada |
| `/admin/vouchers` | Admin | admin | Voucher | Ada |
| `/admin/audit-logs` | Admin | admin | Audit log | Ada |
| `*` | Public | — | 404 (Halaman tidak ditemukan) | Ada |
| `/reset-password` | Auth | — | Reset password demo | Ada |

Aturan: semua route tetap di `frontend/src/routes/router.tsx`; `pages/` tidak
mengatur routing.

### 8.1a Mode navbar & Navigasi Peran

- Pembeli (default): Header desktop memuat Beranda, Cari, Keranjang, Pesanan, dan Profil Pengguna (dengan avatar dinamis) di sisi kanan; menu aktif memakai teks emas + garis bawah `2px` tanpa pill. Mobile: Beranda, Cari, Keranjang, Pesanan, Akun (`/me`).
- **Peralihan Peran Terpusat di Profil**: Tautan langsung "Toko Saya" dan "Admin"
  tidak berada di navbar pembeli, melainkan dialihkan secara terpusat melalui
  halaman profil (`/me`) sesuai dengan hak akses sesi (`hasStore` untuk merchant
  dan `role === 'admin'` untuk administrator). Hal ini menjaga antarmuka belanja
  pembeli tetap bersih, terfokus, dan bebas polusi navigasi administratif.
- Penjual (`seller_mode` + `hasStore`): header top bar & mobile bottom-nav ganti fokus
  jualan — Ringkasan, Produk, Pesanan Masuk, Pengaturan Toko, plus tombol
  persisten `Kembali ke Pasar` / `Ke Pembeli`. Sidebar merchant desktop dihilangkan
  karena navigasi sudah terpusat di top bar dan memberikan ruang penuh pada tabel
  serta formulir produk. Navbar pembeli disembunyikan total agar tidak campur
  konteks (rekomendasi Seller Centre).
- Masuk `/merchant*` otomatis aktifkan mode; keluar hapus flag per-user.
  Guard `RequireMerchant` tetap cek `hasStore`, mode tidak membuka akses.

### 8.1b Card produk

- `ProductCard` wajib tampilkan nama toko di bawah nama produk, link ke
  `/stores/:storeId` (web) / detail toko (Flutter). Fallback `-` bila toko
  tidak ketemu, truncate 1 baris.
- Parent resolve sekali via `api.getStores()` → map `store_id → name`, oper
  sebagai prop `storeName`. Dilarang import mock langsung dari komponen.

## 8.2 Halaman web target

### Publik & auth

- **Beranda:** hero slider `translate3d`, pencarian cepat (tanpa label `"Pencarian Cepat:"`), `BenefitHighlights` (disembunyikan di `<= 640px`), pill kategori cepat, produk terbaru & tersedia.
- **Pencarian:** search, filter kategori/harga/rating/metode, sort, pagination; filter sticky di desktop, drawer di mobile.
- **Detail produk:** 2 kolom desktop; gambar, varian, stok, harga, kartu toko (dengan logo S3 WebP & fallback inisial), wishlist/chat, ulasan.
- **Detail toko:** header toko (dengan logo S3 WebP & fallback inisial), status teks berwarna tanpa pill, metode pemenuhan, produk toko.
- **Login/register:** split-screen brand + form (email/password + Google OAuth Better Auth).

### Akun & transaksi

- **Profil Pengguna (`/me`):**
  - Pengelolaan foto profil dinamis: pemilihan avatar mock civitas akademika UNIDA Gontor (6 varian SVG resmi), unggah foto kustom terkompresi **WebP (`512×512`, `<= 150 KB`) ke S3** via `uploadService`, dan pemulihan inisial.
  - Kartu peralihan Merchant Centre (bagi akun yang memiliki toko) dengan tombol "Masuk ke Panel Merchant" (`setSellerMode(true)`) dan tautan cepat produk/pesanan toko.
  - Kartu promosi buka toko gratis bagi civitas yang belum memiliki toko.
  - Kartu peralihan Administrator (khusus akun `admin`) dengan akses langsung ke seluruh modul admin.
  - Formulir informasi pribadi (nama, nomor WhatsApp, lokasi default pengiriman) dan tombol keluar akun.
- Profil, cart, checkout, sukses checkout, pesanan, detail pesanan, wishlist,
  chat, jadi merchant.
- Cart dikelompokkan per toko; status blokir item terlihat.
- Checkout punya ringkasan sticky di desktop.
- Pesanan memakai badge status + timeline.

### Merchant

- Dashboard ringkas, profil toko (upload logo WebP S3), daftar/form produk (upload foto WebP S3), order toko.
- Navigasi terpusat di top bar (tanpa sidebar desktop).

### Admin

- Dashboard, users, kategori, produk, order, voucher, audit.
- Tabel desktop; card list mobile.
- Aksi sensitif memakai konfirmasi.

## 8.3 Android

Bottom nav / NavigationRail 5 tab: Beranda, Cari, Keranjang, Pesanan, Akun (HP landscape `height < 520px` otomatis memakai `BottomNavigationBar` + `AppBar` `48px`).
Merchant via menu Akun jika punya toko. Admin disembunyikan (prioritas web).

Layar aktual: `splash_screen`, `home_screen`, `search_screen`,
`product_detail_screen`, `store_detail_screen`, `cart_screen`,
`checkout_screen`, `checkout_success_screen`, `orders_screen`,
`order_detail_screen`, `become_merchant_screen`, `merchant_dashboard_screen`,
`product_list_screen`, `product_form_screen`, `store_profile_screen`,
`merchant_orders_screen`, `wishlist_screen`, `chat_list_screen`,
`thread_screen`, `login_screen`, `register_screen`, `reset_password_screen`,
`profile_screen`.

## 8.4 State wajib

Setiap halaman yang memuat data wajib punya:

1. **Loading:** skeleton untuk daftar/card; spinner untuk submit.
2. **Empty:** pesan + CTA bila relevan.
3. **Error:** pesan manusiawi + “Coba lagi”.
4. **Success:** feedback toast/inline, bukan `alert()`.
5. **Forbidden:** pesan jelas bila bukan pemilik/role.

## 8.5 Label status

Gunakan label bahasa Indonesia, bukan enum mentah:

| Status | Label |
|---|---|
| `pending_merchant_confirmation` | Menunggu konfirmasi |
| `accepted` | Diterima merchant |
| `ready_for_pickup` | Siap diambil |
| `out_for_delivery` | Sedang diantar |
| `received_by_buyer` | Diterima, menunggu pelunasan |
| `completed` | Selesai |
| `rejected` | Ditolak |
| `cancelled` | Dibatalkan |

Pembayaran: `unpaid` → “Belum dibayar”, `paid` → “Lunas (COD)”.
Pemenuhan: `pickup` → “Ambil sendiri”, `merchant_delivery` → “Diantar merchant”.

## 8.6 Nonfungsional

- Bahasa Indonesia, IDR, WIB.
- Responsif web desktop+mobile; Android multi-ukuran.
- Kontras AA, fokus keyboard, touch target 44 px.
- Pagination katalog/pesan/order/admin.
- Jangan fetch tanpa batas; gambar punya fallback.
- Keamanan backend nanti: validasi, parameterized, rate limit, CORS ketat,
  tanpa secret di log, batas upload, cegah IDOR, audit, backup.
- Transaksi nanti: checkout atomik, cegah oversell, cancel/reject idempotent,
  catat histori, total dari server.
