# Aturan Bisnis Inti: COD 4 Tahap, Split Order, Voucher & Chat

## 1. Split Order Multi-Toko (`1 Checkout -> N Orders`)

- Satu keranjang dapat berisi item dari beberapa toko merchant berbeda.
- `POST /checkout` berjalan dalam satu `prisma.$transaction` atomik:
  1. Memvalidasi seluruh varian (`is_active = true`), produk (`PUBLISHED`), toko (`ACTIVE`), dan kecukupan stok.
  2. Memotong stok varian secara kondisional (`stock_quantity >= qty` di query update) untuk mencegah race condition.
  3. Memecah item berdasarkan `store_id` menjadi $N$ record `Order` di bawah 1 induk `Checkout`.
  4. Membuat snapshot historis pada `Order` dan `OrderItem` (`product_name_snapshot`, `variant_label_snapshot`, `unit_price_snapshot`, `handover_location_snapshot`).
  5. Mencatat history awal `CREATED -> PENDING_MERCHANT_CONFIRMATION` dan mengosongkan keranjang pembeli.
- Jika salah satu validasi gagal, seluruh transaksi rollback penuh.

## 2. Voucher Diskon & Pembulatan `round100`

- Maksimal 1 kode voucher per checkout (`case-insensitive`, dinormalisasi uppercase).
- Validasi: `is_active`, rentang `starts_at..ends_at`, `usage_limit`, dan `minimum_subtotal`.
- Perhitungan nilai diskon:
  - `FIXED_AMOUNT`: `round100(discount_value)`
  - `PERCENTAGE`: `round100(min(subtotal * discount_value / 100, maximum_discount))`
  - Tidak boleh melebihi `subtotal`.
- Alokasi ke masing-masing toko menggunakan proporsi `store_subtotal / subtotal` dibulatkan kelipatan Rp 100 (`round100`), dengan sisa selisih diberikan ke toko terakhir agar total diskon per toko identik dengan `discount_total`.
- `delivery_fee = 0` jika metode pemenuhan `PICKUP`.

## 3. State Machine COD 4 Tahap

- **Status Order**:
  - `PENDING_MERCHANT_CONFIRMATION` -> `ACCEPTED` (`POST /merchant/orders/:id/accept`)
  - `PENDING_MERCHANT_CONFIRMATION` -> `REJECTED` (`POST /merchant/orders/:id/reject`, mengembalikan stok secara atomik)
  - `PENDING_MERCHANT_CONFIRMATION` -> `CANCELLED` (`POST /orders/:id/cancel` oleh pembeli, mengembalikan stok secara atomik)
  - `ACCEPTED` -> `READY_FOR_PICKUP` (hanya jika `delivery_method = PICKUP`)
  - `ACCEPTED` -> `OUT_FOR_DELIVERY` (hanya jika `delivery_method = MERCHANT_DELIVERY`)
  - `READY_FOR_PICKUP` / `OUT_FOR_DELIVERY` -> `RECEIVED_BY_BUYER` (jika `payment_status = UNPAID`) atau `COMPLETED` (jika `payment_status = PAID`) via `POST /orders/:id/confirm-received`.
  - Merchant menandai pelunasan tunai via `POST /merchant/orders/:id/mark-paid`: mengubah `payment_status = PAID`, dan otomatis `COMPLETED` bila order sudah `RECEIVED_BY_BUYER`.
- **Pendapatan Terverifikasi**: hanya order dengan `status = COMPLETED` dan `payment_status = PAID`.

## 4. Ulasan & Obrolan Kampus

- **Review**: hanya untuk `order_item` milik sendiri pada order berstatus `COMPLETED`, maksimal 1 review per item.
- **Chat 7 Hari**:
  - Pesan berusia lebih dari 7 hari disembunyikan dari endpoint `GET /conversations` dan `GET /conversations/:id/messages` serta dibersihkan secara berkala oleh job `purgeOldMessages`.
  - Panjang pesan teks dibatasi 1–2000 karakter.
  - Baik pembeli maupun merchant (via `buyer_id`) dapat memulai thread obrolan.
