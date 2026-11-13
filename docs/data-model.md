# 5. Model Data (Ringkas)

> Dokumen ringkasan model data SOUQNA. Skema resmi didefinisikan menggunakan Prisma ORM (`backend/prisma/schema.prisma`) dengan target MySQL 8.0. Detail teknis tipe data dan definisi model lengkap ada di [docs/database-mysql-prisma.md](file:///home/fazy/projek/SOUQNA/docs/database-mysql-prisma.md). ERD visual ada di [docs/ERD.md](file:///home/fazy/projek/SOUQNA/docs/ERD.md).

## Konvensi

- **Primary Key**: String UUID v4 (`VARCHAR(36)`). Waktu `DATETIME(3)`, zona waktu sistem Asia/Jakarta (`+07:00`).
- **Mata Uang & Nominal**: `DECIMAL(12,2)`, dilarang menggunakan floating point. Stok fisik integer non-negatif (`INT >= 0`).
- **Snapshot Historis**: Snapshot rincian produk (nama, opsi, harga saat beli), snapshot pembeli (nama, nomor telepon), dan lokasi penyerahan COD dicatat saat order dibuat.
- **Relasi Order & Riwayat**: Relasi katalog ke `order_items` tanpa cascade delete (`onDelete: SetNull`) agar riwayat pembukuan transaksi tetap abadi meskipun produk/toko diubah atau dihapus.

## Tabel Inti (MySQL 8.0)

- `users(id, email!unik, password_hash, is_active, created_at, updated_at)`
- `profiles(id, user_id!unik, full_name, phone, avatar_url, default_location, created_at, updated_at)`
- `user_roles(id, user_id, role[ADMIN], created_at)` — pembeli = tanpa role tabel; merchant = memiliki relasi toko aktif di `stores`.
- `refresh_tokens(id, user_id, token_hash!unik, expires_at, revoked_at, created_at)`
- `categories(id, name, slug!unik, description, is_active, created_at, updated_at)`
- `stores(id, owner_id!unik-1to1, name, slug!unik, description, logo_url, pickup_location, delivery_available, delivery_fee, status[ACTIVE|INACTIVE|SUSPENDED], created_at, updated_at)`
- `products(id, store_id, category_id, name, slug!unik, description, status[DRAFT|PUBLISHED|HIDDEN|SUSPENDED], created_at, updated_at)`
- `product_images(id, product_id, image_url, sort_order, created_at)`
- `product_variants(id, product_id, sku, label, options_json, price, stock_quantity>=0, is_active, created_at, updated_at)`
- `cart_items(id, user_id, product_variant_id, quantity, created_at, updated_at)` — unik `(user_id, product_variant_id)`. Wajib per-user terisolasi.
- `checkouts(id, buyer_id, checkout_code!unik, subtotal, discount_total, grand_total, created_at)`
- `orders(id, checkout_id, store_id, buyer_id, status, payment_method[COD], payment_status[UNPAID|PAID], delivery_method[PICKUP|MERCHANT_DELIVERY], delivery_fee, subtotal, discount_amount, grand_total, buyer_*_snapshot, handover_location_snapshot, buyer_note, created_at, updated_at)` — unik `(checkout_id, store_id)`.
- `order_items(id, order_id, product_id, product_variant_id, product_name_snapshot, variant_label_snapshot, unit_price_snapshot, quantity, line_total, created_at)`
- `order_status_history(id, order_id, from_status, to_status, changed_by, note, created_at)`
- `vouchers(id, code!unik, description, discount_type[PERCENTAGE|FIXED_AMOUNT], discount_value, minimum_subtotal, maximum_discount, starts_at, ends_at, usage_limit, used_count, is_active, created_by, created_at, updated_at)`
- `voucher_redemptions(id, voucher_id, checkout_id!unik, user_id, discount_amount, created_at)`
- `wishlist_items(id, user_id, product_id, created_at)` — unik `(user_id, product_id)`.
- `conversations(id, buyer_id, store_id, created_at, updated_at)` — unik `(buyer_id, store_id)`.
- `messages(id, conversation_id, sender_id, body<=2000, is_read, created_at)` — auto-purge pesan `created_at <= NOW() - 7 hari`.
- `reviews(id, order_item_id!unik, product_id, buyer_id, rating[1-5], review_text, display_name_snapshot, created_at, updated_at)`
- `admin_audit_logs(id, admin_user_id, action, target_type, target_id, metadata, created_at)`

## Aturan Akses Data & Otorisasi

| Aktor | Hak Baca | Hak Ubah |
|---|---|---|
| **Pengunjung / Publik** | Katalog produk, kategori, gerai toko, ulasan produk terverifikasi | — |
| **Pembeli** | Profil diri, keranjang belanja sendiri, checkout & pesanan sendiri, wishlist, obrolan chat toko | Data akun sendiri, membatalkan pesanan (hanya saat status `PENDING_MERCHANT_CONFIRMATION`), mengirim pesan chat |
| **Merchant** | Profil toko sendiri, katalog produk & varian sendiri, daftar pesanan yang masuk ke tokonya, obrolan toko | Kelola produk & stok sendiri, transisi status pesanan (`ACCEPTED`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`), balas chat |
| **Admin** | Seluruh data sistem (dashboard analitik, users, toko, katalog, pesanan, kupon voucher, audit logs) | Moderasi status toko (suspend/aktifkan), suspend produk melanggar, buat/edit kupon voucher, pantau log audit |
