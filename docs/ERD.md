# ERD — SOUQNA (MySQL 8.0 / Prisma)

Diagram relasi entitas aktual sesuai [../backend/prisma/schema.prisma](../backend/prisma/schema.prisma).
Data mock JSON parity berada di `frontend/src/mocks/*.json` dan `flutter/assets/mocks/*.json` (persistensi mock Flutter di `flutter/lib/core/mocks/mock_store.dart`).

```mermaid
erDiagram
  users ||--o| profiles : "1:1"
  users ||--o{ user_roles : "RBAC"
  users ||--o{ sessions : "Better Auth"
  users ||--o{ accounts : "credential/google"
  users ||--o| stores : "1 user max 1 store"
  users ||--o{ cart_items : "per user"
  users ||--o{ checkouts : "SetNull"
  users ||--o{ orders : "SetNull"
  users ||--o{ wishlist_items : "wishlist"
  users ||--o{ reviews : "Restrict"
  users ||--o{ conversations : "buyer"
  users ||--o{ messages : "sender"
  users ||--o{ admin_audit_logs : "admin"

  categories ||--o{ products : "Restrict"
  stores ||--o{ products : "Cascade"
  stores ||--o{ orders : "Restrict"
  stores ||--o{ conversations : "Cascade"

  products ||--o{ product_images : "S3 WebP"
  products ||--o{ product_variants : "Cascade"
  products ||--o{ wishlist_items : "Cascade"
  products ||--o{ order_items : "SetNull"
  products ||--o{ reviews : "SetNull"

  product_variants ||--o{ cart_items : "Restrict"
  product_variants ||--o{ order_items : "SetNull"

  checkouts ||--o{ orders : "split N toko"
  checkouts ||--o| voucher_redemptions : "1 checkout max 1 voucher"
  vouchers ||--o{ voucher_redemptions : "Restrict"

  orders ||--o{ order_items : "Cascade"
  orders ||--o{ order_status_history : "Cascade"
  order_items ||--o| reviews : "1 item 1 review"
  conversations ||--o{ messages : "auto-purge 7d"
```

## Ringkasan Atribut & Constraint Penting

- **Autentikasi Better Auth**:
  - `users` (`id`, `name`, `email` unik, `email_verified`, `image`, `is_active`).
  - `sessions` (`token` unik, `expires_at`, `user_id` cascade).
  - `accounts` (`provider_id`, `account_id`, `password` Argon2id, token OAuth).
  - `verifications` (`identifier`, `value`, `expires_at`).
- **Katalog & Media**:
  - `products.status` default `DRAFT` (`DRAFT | PUBLISHED | HIDDEN | SUSPENDED`).
  - `product_images.image_url` menyimpan URL publik **S3 WebP**.
  - `stores.logo_url` menyimpan URL publik **S3 WebP** (opsional).
- **Transaksi & Snapshot Historis**:
  - `cart_items.product_variant_id` memakai `onDelete: Restrict` agar varian dalam keranjang tidak terhapus diam-diam.
  - `orders` memiliki enum `status` 9 nilai (`CREATED`, `PENDING_MERCHANT_CONFIRMATION`, `ACCEPTED`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `RECEIVED_BY_BUYER`, `COMPLETED`, `CANCELLED`, `REJECTED`), `payment_method = COD`, `payment_status = UNPAID | PAID`, `handover_location_snapshot`, dan `UNIQUE(checkout_id, store_id)`.
  - `reviews.product_id` bersifat nullable (`onDelete: SetNull`) agar ulasan tetap aman walau produk dihapus.
