# Ringkasan Model Data — SOUQNA

> Sumber kebenaran skema adalah [../backend/prisma/schema.prisma](../backend/prisma/schema.prisma) (MySQL 8.0 + Prisma ORM). Detail tipe kolom dan seeding tersedia di [database-mysql-prisma.md](database-mysql-prisma.md) dan diagram visual di [ERD.md](ERD.md).

## 1. Tabel Inti

| Kelompok | Tabel MySQL | Keterangan Kunci |
|---|---|---|
| **Auth & Users (Better Auth)** | `users` | `id`, `name`, `email` (unik), `email_verified`, `image`, `is_active` (tanpa `password_hash`) |
| | `sessions` | `id`, `token` (unik), `expires_at`, `user_id`, `ip_address`, `user_agent` |
| | `accounts` | `id`, `provider_id` (`credential`/`google`), `account_id`, `user_id`, `password` (Argon2id), token OAuth |
| | `verifications` | `id`, `identifier`, `value`, `expires_at` (token reset password / verifikasi) |
| | `profiles` | `id`, `user_id` (unik), `full_name`, `phone`, `avatar_url`, `default_location` |
| | `user_roles` | `id`, `user_id`, `role` (`ADMIN`; pembeli/merchant diturunkan dari akun/relasi `stores`) |
| **Katalog & Toko** | `categories` | `id`, `name`, `slug` (unik), `description`, `is_active` |
| | `stores` | `id`, `owner_id` (unik, `onDelete: Restrict`), `name`, `slug`, `logo_url`, `pickup_location`, `delivery_available`, `delivery_fee`, `status` (`ACTIVE`/`INACTIVE`/`SUSPENDED`) |
| | `products` | `id`, `store_id`, `category_id`, `name`, `slug`, `description`, `status` (`DRAFT` default, `PUBLISHED`, `HIDDEN`, `SUSPENDED`) |
| | `product_images` | `id`, `product_id`, `image_url` (URL S3 WebP), `sort_order` |
| | `product_variants` | `id`, `product_id`, `sku`, `label`, `options_json`, `price`, `stock_quantity`, `is_active` |
| **Transaksi COD** | `cart_items` | `id`, `user_id`, `product_variant_id` (`onDelete: Restrict`), `quantity` (unik `[user_id, product_variant_id]`) |
| | `checkouts` | `id`, `buyer_id` (`SetNull`), `checkout_code` (unik), `subtotal`, `discount_total`, `grand_total` |
| | `orders` | `id`, `checkout_id`, `store_id`, `buyer_id` (`SetNull`), `status` (9 enum), `payment_method` (`COD`), `payment_status` (`UNPAID`/`PAID`), `delivery_method`, snapshot pembeli & `handover_location_snapshot` |
| | `order_items` | `id`, `order_id`, `product_id` (`SetNull`), `product_variant_id` (`SetNull`), snapshot nama/varian/harga, `quantity`, `line_total` |
| | `order_status_history` | `id`, `order_id`, `from_status`, `to_status`, `changed_by`, `note`, `created_at` |
| **Promo** | `vouchers` | `id`, `code` (unik), `discount_type` (`PERCENTAGE`/`FIXED_AMOUNT`), `discount_value`, `minimum_subtotal`, `maximum_discount`, `starts_at`, `ends_at`, `usage_limit`, `used_count`, `is_active` |
| | `voucher_redemptions` | `id`, `voucher_id`, `checkout_id` (unik), `user_id`, `discount_amount` |
| **Interaksi** | `wishlist_items` | `id`, `user_id`, `product_id` (unik `[user_id, product_id]`) |
| | `reviews` | `id`, `order_item_id` (unik), `product_id` (nullable, `onDelete: SetNull`), `buyer_id`, `rating`, `review_text`, `display_name_snapshot` |
| | `conversations` | `id`, `buyer_id`, `store_id` (unik `[buyer_id, store_id]`) |
| | `messages` | `id`, `conversation_id`, `sender_id`, `body` (max 2000), `is_read`, `created_at` (auto-purge 7 hari) |
| **Audit** | `admin_audit_logs` | `id`, `admin_user_id`, `action`, `target_type`, `target_id`, `metadata`, `created_at` |

## 2. Enum `OrderStatus` (9 Nilai)

`CREATED` · `PENDING_MERCHANT_CONFIRMATION` · `ACCEPTED` · `READY_FOR_PICKUP` · `OUT_FOR_DELIVERY` · `RECEIVED_BY_BUYER` · `COMPLETED` · `CANCELLED` · `REJECTED`.

## 3. Matriks Otorisasi Ringkas

| Aktor | Hak Baca | Hak Ubah |
|---|---|---|
| Publik | Kategori aktif, toko `ACTIVE`, produk `PUBLISHED` dari toko `ACTIVE`, ulasan | — |
| Pembeli | Profil sendiri, cart, checkout, order sendiri, wishlist, percakapan sendiri | Edit `/me`, cart, checkout, cancel order (`PENDING_MERCHANT_CONFIRMATION`), `confirm-received`, review order `COMPLETED`, wishlist, chat |
| Merchant | Semua di atas + produk & order toko sendiri | CRUD toko/produk/gambar/varian sendiri, `accept`, `reject`, `ready-for-pickup`, `out-for-delivery`, `mark-paid`, chat |
| Admin | Dashboard, users, stores, products, orders, vouchers, audit logs | Moderasi status user/toko/produk, hapus user (jika tanpa order aktif), CRUD voucher *(CRUD `/admin/categories` masih gap backend)* |
