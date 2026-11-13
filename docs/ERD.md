# ERD — SOUQNA (Prisma & MySQL 8.0)

Status: **Spesifikasi Final MySQL & Prisma ORM**. Skema lengkap didefinisikan di `docs/database-mysql-prisma.md` dan akan dimuat di `backend/prisma/schema.prisma`. Mock `frontend/src/mocks/*` ↔ `flutter/lib/mocks/*` memakai nama field `snake_case` yang konsisten.

```mermaid
erDiagram
    USERS ||--o| PROFILES : has
    USERS ||--o{ USER_ROLES : assigned
    USERS ||--o{ REFRESH_TOKENS : manages
    USERS ||--o| STORES : owns
    STORES ||--o{ PRODUCTS : lists
    CATEGORIES ||--o{ PRODUCTS : classifies
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    USERS ||--o{ CART_ITEMS : owns
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : selected
    USERS ||--o{ CHECKOUTS : places
    CHECKOUTS ||--o{ ORDERS : splits_into
    STORES ||--o{ ORDERS : fulfills
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_STATUS_HISTORY : records
    VOUCHERS ||--o{ VOUCHER_REDEMPTIONS : redeemed
    CHECKOUTS ||--o| VOUCHER_REDEMPTIONS : applies
    USERS ||--o{ WISHLIST_ITEMS : saves
    PRODUCTS ||--o{ WISHLIST_ITEMS : wished
    STORES ||--o{ CONVERSATIONS : receives
    CONVERSATIONS ||--o{ MESSAGES : contains
    ORDER_ITEMS ||--o| REVIEWS : reviewed_by
    USERS ||--o{ ADMIN_AUDIT_LOGS : writes
```

## Daftar Tabel & Atribut Kunci (MySQL 8.0)

| Tabel | Primary Key / Unique | Atribut Kunci & Tipe Data |
|---|---|---|
| `users` | PK `id` (UUID) | `email` (unique), `password_hash` (Argon2id), `is_active`, `created_at`, `updated_at` |
| `profiles` | PK `id` (UUID), unique `user_id` | `full_name`, `phone`, `avatar_url`, `default_location`, `created_at`, `updated_at` |
| `user_roles` | PK `id`, unique (`user_id`, `role`) | `role` (`ADMIN`), `created_at` |
| `refresh_tokens` | PK `id`, unique `token_hash` | `user_id`, `expires_at`, `revoked_at`, `created_at` |
| `categories` | PK `id`, unique `slug` | `name`, `description`, `is_active`, `created_at`, `updated_at` |
| `stores` | PK `id`, unique `owner_id`, unique `slug` | `owner_id`, `name`, `description`, `logo_url`, `pickup_location`, `delivery_available`, `delivery_fee`, `status` (`ACTIVE`/`INACTIVE`/`SUSPENDED`) |
| `products` | PK `id`, unique `slug` | `store_id`, `category_id`, `name`, `description`, `status` (`DRAFT`/`PUBLISHED`/`HIDDEN`/`SUSPENDED`) |
| `product_images` | PK `id` | `product_id`, `image_url` (path lokal/S3), `sort_order` |
| `product_variants` | PK `id` | `product_id`, `sku`, `label`, `options_json`, `price` (DECIMAL 12,2), `stock_quantity`, `is_active` |
| `cart_items` | PK `id`, unique (`user_id`, `product_variant_id`) | `user_id`, `product_variant_id`, `quantity`, `created_at`, `updated_at` |
| `checkouts` | PK `id`, unique `checkout_code` | `buyer_id` (nullable), `subtotal`, `discount_total`, `grand_total` (DECIMAL 12,2) |
| `orders` | PK `id`, unique (`checkout_id`, `store_id`) | `checkout_id`, `store_id`, `buyer_id`, `status`, `payment_method` (`COD`), `payment_status` (`UNPAID`/`PAID`), `delivery_method`, `delivery_fee`, `subtotal`, `discount_amount`, `grand_total`, snapshot pembeli & lokasi |
| `order_items` | PK `id` | `order_id`, `product_id` (nullable), `product_variant_id` (nullable), `product_name_snapshot`, `variant_label_snapshot`, `unit_price_snapshot`, `quantity`, `line_total` |
| `order_status_history` | PK `id` | `order_id`, `from_status`, `to_status`, `changed_by`, `note`, `created_at` |
| `vouchers` | PK `id`, unique `code` | `description`, `discount_type` (`PERCENTAGE`/`FIXED_AMOUNT`), `discount_value`, `minimum_subtotal`, `maximum_discount`, `starts_at`, `ends_at`, `usage_limit`, `used_count`, `is_active` |
| `voucher_redemptions` | PK `id`, unique `checkout_id` | `voucher_id`, `checkout_id`, `user_id`, `discount_amount` |
| `wishlist_items` | PK `id`, unique (`user_id`, `product_id`) | `user_id`, `product_id`, `created_at` |
| `conversations` | PK `id`, unique (`buyer_id`, `store_id`) | `buyer_id`, `store_id`, `created_at`, `updated_at` |
| `messages` | PK `id` | `conversation_id`, `sender_id`, `body` (VARCHAR 2000), `is_read`, `created_at` (index purge 7 hari) |
| `reviews` | PK `id`, unique `order_item_id` | `order_item_id`, `product_id`, `buyer_id`, `rating` (1–5), `review_text`, `display_name_snapshot` |
| `admin_audit_logs` | PK `id` | `admin_user_id`, `action`, `target_type`, `target_id`, `metadata` JSON, `created_at` |

## Catatan Integritas & Relasi
1. **Preservasi Snapshot Tanpa Cascade Delete**: Item pesanan (`order_items`) mempertahankan nama, variasi, dan harga riil saat pembelian. Relasi ke katalog menggunakan `onDelete: SetNull` agar riwayat pembukuan dan order tidak hilang jika produk diubah/dihapus seller.
2. **Kalkulasi Akurat**: Seluruh kalkulasi harga, potongan diskon voucher COD multi-toko (pembulatan kelipatan Rp 100), dan grand total menggunakan tipe data `DECIMAL(12,2)`.
3. **Pembersihan Otomatis Pesan**: Index pada `messages(created_at)` dirancang untuk query pembersihan otomatis pesan berusia lebih dari 7 hari tanpa menghapus riwayat thread percakapan (`conversations`).
