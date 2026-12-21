# Spesifikasi Database MySQL & Prisma ORM — SOUQNA

> Dokumen spesifikasi teknis skema basis data MySQL 8.0 dan Prisma ORM untuk SOUQNA Marketplace Civitas Kampus UNIDA Gontor. Menggantikan seluruh spesifikasi Drizzle/Supabase sebelumnya.

---

## 1. Konvensi & Prinsip Desain

1. **Database Engine**: MySQL 8.0 dengan default collation `utf8mb4_unicode_ci` dan timezone `+07:00` (Asia/Jakarta).
2. **Primary Key**: String UUID v4 (`@id @default(uuid()) @db.VarChar(36)`).
3. **Mata Uang & Nominal**: Selalu menggunakan `@db.Decimal(12, 2)` (bukan float atau double) untuk mencegah ketidakakuratan floating point desimal.
4. **Waktu**: Selalu menggunakan `@db.DateTime(3)` dengan otomatis `@default(now())` dan `@updatedAt`.
5. **Integritas Historis (Snapshot Preservation)**:
   - Data transaksi (`orders`, `order_items`, `checkouts`) menyimpan **snapshot** nama produk, opsi varian, harga satuan, dan data pemesan pada saat transaksi terjadi.
   - Relasi foreign key pada `order_items` ke `products` dan `product_variants` menggunakan `onDelete: SetNull` atau tanpa cascade, sehingga penghapusan katalog oleh penjual tidak merusak riwayat transaksi yang sah.
6. **Data Parity Mock**: Struktur tabel mencakup seluruh field yang digunakan oleh `frontend/src/mocks/*.json` dan `flutter/assets/mocks/*.json`.

---

## 2. Definisi Lengkap Prisma Schema (`schema.prisma`)

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// =============================================================================
// ENUMS
// =============================================================================

enum RoleType {
  ADMIN
}

enum StoreStatus {
  ACTIVE
  INACTIVE
  SUSPENDED
}

enum ProductStatus {
  DRAFT
  PUBLISHED
  HIDDEN
  SUSPENDED
}

enum OrderStatus {
  CREATED
  PENDING_MERCHANT_CONFIRMATION
  ACCEPTED
  READY_FOR_PICKUP
  OUT_FOR_DELIVERY
  RECEIVED_BY_BUYER
  COMPLETED
  CANCELLED
  REJECTED
}

enum PaymentMethod {
  COD
}

enum PaymentStatus {
  UNPAID
  PAID
}

enum DeliveryMethod {
  PICKUP
  MERCHANT_DELIVERY
}

enum DiscountType {
  PERCENTAGE
  FIXED_AMOUNT
}

// =============================================================================
// 1. AUTHENTICATION & USERS
// =============================================================================

model User {
  id            String   @id @default(uuid()) @db.VarChar(36)
  name          String   @db.VarChar(150)
  email         String   @unique @db.VarChar(255)
  emailVerified Boolean  @default(false) @map("email_verified")
  image         String?  @db.VarChar(500)
  isActive      Boolean  @default(true) @map("is_active")
  createdAt     DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt     DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  profile      Profile?
  roles        UserRole[]
  store        Store?
  sessions     Session[]
  accounts     Account[]
  cartItems    CartItem[]
  checkouts    Checkout[]
  orders       Order[]
  wishlists    WishlistItem[]
  reviews      Review[]
  buyerChats   Conversation[]  @relation("BuyerConversations")
  messages     Message[]
  auditLogs    AdminAuditLog[]

  @@map("users")
}

model Session {
  id        String   @id @default(uuid()) @db.VarChar(36)
  expiresAt DateTime @map("expires_at") @db.DateTime(3)
  token     String   @unique @db.VarChar(255)
  ipAddress String?  @map("ip_address") @db.Text
  userAgent String?  @map("user_agent") @db.Text
  userId    String   @map("user_id") @db.VarChar(36)
  createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("sessions")
}

model Account {
  id                    String    @id @default(uuid()) @db.VarChar(36)
  accountId             String    @map("account_id") @db.VarChar(255)
  providerId            String    @map("provider_id") @db.VarChar(64)
  userId                String    @map("user_id") @db.VarChar(36)
  accessToken           String?   @map("access_token") @db.Text
  refreshToken          String?   @map("refresh_token") @db.Text
  idToken               String?   @map("id_token") @db.Text
  accessTokenExpiresAt  DateTime? @map("access_token_expires_at") @db.DateTime(3)
  refreshTokenExpiresAt DateTime? @map("refresh_token_expires_at") @db.DateTime(3)
  scope                 String?   @db.Text
  password              String?   @db.Text
  createdAt             DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt             DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("accounts")
}

model Verification {
  id         String   @id @default(uuid()) @db.VarChar(36)
  identifier String   @db.VarChar(255)
  value      String   @db.Text
  expiresAt  DateTime @map("expires_at") @db.DateTime(3)
  createdAt  DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt  DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  @@index([identifier])
  @@map("verifications")
}

model Profile {
  id              String   @id @default(uuid()) @db.VarChar(36)
  userId          String   @unique @map("user_id") @db.VarChar(36)
  fullName        String   @map("full_name") @db.VarChar(150)
  phone           String?  @db.VarChar(30)
  avatarUrl       String?  @map("avatar_url") @db.VarChar(500)
  defaultLocation String?  @map("default_location") @db.VarChar(255)
  createdAt       DateTime @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt       DateTime @updatedAt @map("updated_at") @db.DateTime(3)

  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("profiles")
}

model UserRole {
  id        String   @id @default(uuid()) @db.VarChar(36)
  userId    String   @map("user_id") @db.VarChar(36)
  role      RoleType
  createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, role])
  @@map("user_roles")
}

// =============================================================================
// 2. KATALOG & GERAI TOKO
// =============================================================================

model Category {
  id          String    @id @default(uuid()) @db.VarChar(36)
  name        String    @db.VarChar(100)
  slug        String    @unique @db.VarChar(120)
  description String?   @db.Text
  isActive    Boolean   @default(true) @map("is_active")
  createdAt   DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt   DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  products    Product[]

  @@map("categories")
}

model Store {
  id                String         @id @default(uuid()) @db.VarChar(36)
  ownerId           String         @unique @map("owner_id") @db.VarChar(36)
  name              String         @db.VarChar(120)
  slug              String         @unique @db.VarChar(150)
  description       String         @db.Text
  logoUrl           String?        @map("logo_url") @db.VarChar(500)
  pickupLocation    String         @map("pickup_location") @db.VarChar(255)
  deliveryAvailable Boolean        @default(true) @map("delivery_available")
  deliveryFee       Decimal        @default(0.00) @map("delivery_fee") @db.Decimal(12, 2)
  status            StoreStatus    @default(ACTIVE)
  createdAt         DateTime       @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt         DateTime       @updatedAt @map("updated_at") @db.DateTime(3)

  owner             User           @relation(fields: [ownerId], references: [id], onDelete: Restrict)
  products          Product[]
  orders            Order[]
  conversations     Conversation[]

  @@map("stores")
}

model Product {
  id          String         @id @default(uuid()) @db.VarChar(36)
  storeId     String         @map("store_id") @db.VarChar(36)
  categoryId  String         @map("category_id") @db.VarChar(36)
  name        String         @db.VarChar(200)
  slug        String         @unique @db.VarChar(250)
  description String         @db.Text
  status      ProductStatus  @default(DRAFT)
  createdAt   DateTime       @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt   DateTime       @updatedAt @map("updated_at") @db.DateTime(3)

  store       Store          @relation(fields: [storeId], references: [id], onDelete: Cascade)
  category    Category       @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  variants    ProductVariant[]
  images      ProductImage[]
  wishlists   WishlistItem[]
  reviews     Review[]
  orderItems  OrderItem[]

  @@index([storeId])
  @@index([categoryId])
  @@index([status])
  @@map("products")
}

model ProductImage {
  id        String   @id @default(uuid()) @db.VarChar(36)
  productId String   @map("product_id") @db.VarChar(36)
  imageUrl  String   @map("image_url") @db.VarChar(500)
  sortOrder Int      @default(0) @map("sort_order")
  createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)

  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@index([productId, sortOrder])
  @@map("product_images")
}

model ProductVariant {
  id            String     @id @default(uuid()) @db.VarChar(36)
  productId     String     @map("product_id") @db.VarChar(36)
  sku           String?    @db.VarChar(80)
  label         String     @db.VarChar(120)
  optionsJson   String?    @map("options_json") @db.Text
  price         Decimal    @db.Decimal(12, 2)
  stockQuantity Int        @default(0) @map("stock_quantity")
  isActive      Boolean    @default(true) @map("is_active")
  createdAt     DateTime   @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt     DateTime   @updatedAt @map("updated_at") @db.DateTime(3)

  product       Product    @relation(fields: [productId], references: [id], onDelete: Cascade)
  cartItems     CartItem[]
  orderItems    OrderItem[]

  @@index([productId])
  @@map("product_variants")
}

// =============================================================================
// 3. TRANSAKSI & KERANJANG BELANJA
// =============================================================================

model CartItem {
  id               String         @id @default(uuid()) @db.VarChar(36)
  userId           String         @map("user_id") @db.VarChar(36)
  productVariantId String         @map("product_variant_id") @db.VarChar(36)
  quantity         Int            @default(1)
  createdAt        DateTime       @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt        DateTime       @updatedAt @map("updated_at") @db.DateTime(3)

  user             User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  variant          ProductVariant @relation(fields: [productVariantId], references: [id], onDelete: Restrict)

  @@unique([userId, productVariantId])
  @@index([userId])
  @@map("cart_items")
}

model Checkout {
  id            String              @id @default(uuid()) @db.VarChar(36)
  buyerId       String?             @map("buyer_id") @db.VarChar(36)
  checkoutCode  String              @unique @map("checkout_code") @db.VarChar(50)
  subtotal      Decimal             @db.Decimal(12, 2)
  discountTotal Decimal             @default(0.00) @map("discount_total") @db.Decimal(12, 2)
  grandTotal    Decimal             @map("grand_total") @db.Decimal(12, 2)
  createdAt     DateTime            @default(now()) @map("created_at") @db.DateTime(3)

  buyer         User?               @relation(fields: [buyerId], references: [id], onDelete: SetNull)
  orders        Order[]
  redemption    VoucherRedemption?

  @@index([buyerId])
  @@map("checkouts")
}

model Order {
  id                      String               @id @default(uuid()) @db.VarChar(36)
  checkoutId              String               @map("checkout_id") @db.VarChar(36)
  storeId                 String               @map("store_id") @db.VarChar(36)
  buyerId                 String?              @map("buyer_id") @db.VarChar(36)
  status                  OrderStatus          @default(PENDING_MERCHANT_CONFIRMATION)
  paymentMethod           PaymentMethod        @default(COD) @map("payment_method")
  paymentStatus           PaymentStatus        @default(UNPAID) @map("payment_status")
  deliveryMethod          DeliveryMethod       @map("delivery_method")
  deliveryFee             Decimal              @default(0.00) @map("delivery_fee") @db.Decimal(12, 2)
  subtotal                Decimal              @db.Decimal(12, 2)
  discountAmount          Decimal              @default(0.00) @map("discount_amount") @db.Decimal(12, 2)
  grandTotal              Decimal              @map("grand_total") @db.Decimal(12, 2)

  // Snapshot identitas pembeli & lokasi penyerahan COD
  buyerNameSnapshot       String               @map("buyer_name_snapshot") @db.VarChar(150)
  buyerPhoneSnapshot      String               @map("buyer_phone_snapshot") @db.VarChar(30)
  buyerLocationSnapshot   String?              @map("buyer_location_snapshot") @db.VarChar(255)
  handoverLocationSnapshot String              @map("handover_location_snapshot") @db.VarChar(255)
  buyerNote               String?              @map("buyer_note") @db.Text

  createdAt               DateTime             @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt               DateTime             @updatedAt @map("updated_at") @db.DateTime(3)

  checkout                Checkout             @relation(fields: [checkoutId], references: [id], onDelete: Restrict)
  store                   Store                @relation(fields: [storeId], references: [id], onDelete: Restrict)
  buyer                   User?                @relation(fields: [buyerId], references: [id], onDelete: SetNull)
  items                   OrderItem[]
  statusHistory           OrderStatusHistory[]

  @@unique([checkoutId, storeId])
  @@index([buyerId])
  @@index([storeId])
  @@index([status])
  @@map("orders")
}

model OrderItem {
  id                     String          @id @default(uuid()) @db.VarChar(36)
  orderId                String          @map("order_id") @db.VarChar(36)
  productId              String?         @map("product_id") @db.VarChar(36)
  productVariantId       String?         @map("product_variant_id") @db.VarChar(36)

  // Snapshot produk saat transaksi berlangsung
  productNameSnapshot    String          @map("product_name_snapshot") @db.VarChar(200)
  variantLabelSnapshot   String          @map("variant_label_snapshot") @db.VarChar(120)
  unitPriceSnapshot      Decimal         @map("unit_price_snapshot") @db.Decimal(12, 2)
  quantity               Int
  lineTotal              Decimal         @map("line_total") @db.Decimal(12, 2)
  createdAt              DateTime        @default(now()) @map("created_at") @db.DateTime(3)

  order                  Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product                Product?        @relation(fields: [productId], references: [id], onDelete: SetNull)
  variant                ProductVariant? @relation(fields: [productVariantId], references: [id], onDelete: SetNull)
  review                 Review?

  @@index([orderId])
  @@map("order_items")
}

model OrderStatusHistory {
  id         String      @id @default(uuid()) @db.VarChar(36)
  orderId    String      @map("order_id") @db.VarChar(36)
  fromStatus OrderStatus @map("from_status")
  toStatus   OrderStatus @map("to_status")
  changedBy  String?     @map("changed_by") @db.VarChar(36)
  note       String?     @db.Text
  createdAt  DateTime    @default(now()) @map("created_at") @db.DateTime(3)

  order      Order       @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@map("order_status_history")
}

// =============================================================================
// 4. VOUCHER PROMO & DISKON
// =============================================================================

model Voucher {
  id              String              @id @default(uuid()) @db.VarChar(36)
  code            String              @unique @db.VarChar(50)
  description     String              @db.Text
  discountType    DiscountType        @map("discount_type")
  discountValue   Decimal             @map("discount_value") @db.Decimal(12, 2)
  minimumSubtotal Decimal             @default(0.00) @map("minimum_subtotal") @db.Decimal(12, 2)
  maximumDiscount Decimal?            @map("maximum_discount") @db.Decimal(12, 2)
  startsAt        DateTime            @map("starts_at") @db.DateTime(3)
  endsAt          DateTime            @map("ends_at") @db.DateTime(3)
  usageLimit      Int?                @map("usage_limit")
  usedCount       Int                 @default(0) @map("used_count")
  isActive        Boolean             @default(true) @map("is_active")
  createdBy       String?             @map("created_by") @db.VarChar(36)
  createdAt       DateTime            @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt       DateTime            @updatedAt @map("updated_at") @db.DateTime(3)

  redemptions     VoucherRedemption[]

  @@map("vouchers")
}

model VoucherRedemption {
  id             String   @id @default(uuid()) @db.VarChar(36)
  voucherId      String   @map("voucher_id") @db.VarChar(36)
  checkoutId     String   @unique @map("checkout_id") @db.VarChar(36)
  userId         String?  @map("user_id") @db.VarChar(36)
  discountAmount Decimal  @map("discount_amount") @db.Decimal(12, 2)
  createdAt      DateTime @default(now()) @map("created_at") @db.DateTime(3)

  voucher        Voucher  @relation(fields: [voucherId], references: [id], onDelete: Restrict)
  checkout       Checkout @relation(fields: [checkoutId], references: [id], onDelete: Restrict)

  @@index([voucherId])
  @@index([userId])
  @@map("voucher_redemptions")
}

// =============================================================================
// 5. WISHLIST, REVIEW & CHAT
// =============================================================================

model WishlistItem {
  id        String   @id @default(uuid()) @db.VarChar(36)
  userId    String   @map("user_id") @db.VarChar(36)
  productId String   @map("product_id") @db.VarChar(36)
  createdAt DateTime @default(now()) @map("created_at") @db.DateTime(3)

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@unique([userId, productId])
  @@index([userId])
  @@map("wishlist_items")
}

model Review {
  id                  String    @id @default(uuid()) @db.VarChar(36)
  orderItemId         String    @unique @map("order_item_id") @db.VarChar(36)
  productId           String?   @map("product_id") @db.VarChar(36)
  buyerId             String    @map("buyer_id") @db.VarChar(36)
  rating              Int       @db.TinyInt
  reviewText          String?   @map("review_text") @db.Text
  displayNameSnapshot String?   @map("display_name_snapshot") @db.VarChar(150)
  createdAt           DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt           DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  orderItem           OrderItem @relation(fields: [orderItemId], references: [id], onDelete: Restrict)
  product             Product?  @relation(fields: [productId], references: [id], onDelete: SetNull)
  buyer               User      @relation(fields: [buyerId], references: [id], onDelete: Restrict)

  @@index([productId])
  @@index([buyerId])
  @@map("reviews")
}

model Conversation {
  id        String    @id @default(uuid()) @db.VarChar(36)
  buyerId   String    @map("buyer_id") @db.VarChar(36)
  storeId   String    @map("store_id") @db.VarChar(36)
  createdAt DateTime  @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt DateTime  @updatedAt @map("updated_at") @db.DateTime(3)

  buyer     User      @relation("BuyerConversations", fields: [buyerId], references: [id], onDelete: Cascade)
  store     Store     @relation(fields: [storeId], references: [id], onDelete: Cascade)
  messages  Message[]

  @@unique([buyerId, storeId])
  @@map("conversations")
}

model Message {
  id             String       @id @default(uuid()) @db.VarChar(36)
  conversationId String       @map("conversation_id") @db.VarChar(36)
  senderId       String       @map("sender_id") @db.VarChar(36)
  body           String       @db.VarChar(2000)
  isRead         Boolean      @default(false) @map("is_read")
  createdAt      DateTime     @default(now()) @map("created_at") @db.DateTime(3)

  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  sender         User         @relation(fields: [senderId], references: [id], onDelete: Cascade)

  @@index([conversationId])
  @@index([createdAt]) // Untuk percepatan query auto-purge pesan > 7 hari
  @@map("messages")
}

// =============================================================================
// 6. AUDIT LOG ADMIN
// =============================================================================

model AdminAuditLog {
  id          String   @id @default(uuid()) @db.VarChar(36)
  adminUserId String   @map("admin_user_id") @db.VarChar(36)
  action      String   @db.VarChar(80)
  targetType  String   @map("target_type") @db.VarChar(80)
  targetId    String   @map("target_id") @db.VarChar(36)
  metadata    String?  @db.Text
  createdAt   DateTime @default(now()) @map("created_at") @db.DateTime(3)

  adminUser   User     @relation(fields: [adminUserId], references: [id], onDelete: Restrict)

  @@index([adminUserId])
  @@index([createdAt])
  @@map("admin_audit_logs")
}
```

---

## 3. Strategi Migrasi & Seeding Parity

### 3.1 Perintah Migrasi Prisma (Bun)
Selalu jalankan dari folder `backend/` menggunakan skrip `bun run prisma:*` (otomatis memuat `backend/.env` dan merakit `DATABASE_URL` dari `MYSQL_*`):
- Sinkronisasi schema dev: `bun run prisma:push` (atau `bun run prisma:migrate` untuk migrasi SQL formal).
- Generate Prisma Client: `bun run prisma:generate`.
- Seed Admin saja: `bun run seed` (`seed:reset` untuk reset seluruh tabel lalu seed Admin).
- Seed demo lengkap + upload aset ke S3: `bun run seed:demo`.

### 3.2 Seeding Parity Data Mock (`backend/prisma/seed-demo.ts`)
Data demo diambil langsung dari `frontend/src/mocks/*.json` (identik dengan `flutter/assets/mocks/*.json`):
1. **5 Kategori Resmi** (`categories.json`).
2. **4 Gerai Toko Merchant** (`stores.json`): `store-01` Kantin Sehat & Halal UNIDA Gontor (`active`), `store-02` UNIDA Minimarket (`active`), `store-03` UNIDA Gontor Press (`active`), dan `store-04` UEC Merchandise Corner (`inactive`).
3. **24 Produk & 42 Varian** (`products.json`) beserta 24 gambar produk yang diunggah ke bucket S3 dengan key deterministik.
4. **6 Akun Demo Seeder** (Admin dari `backend/.env` + 1 pembeli + 4 merchant). Daftar email, toko, dan catatan password lengkap ada di [demo-accounts.md](demo-accounts.md).

### 3.3 Catatan Kinerja & Indeks Sortir Harga (Rencana Skalabilitas Jangka Panjang)
Pada skala katalog MVP civitas kampus (< 500 produk), pengurutan harga termurah/termahal dihitung secara in-memory global setelah penyaringan status toko/produk agar hasil paginasi akurat.
Untuk pertumbuhan volume data skala besar (> 10.000 produk), pengurutan dioptimasi di tingkat query MySQL:
1. Penambahan kolom denormalisasi `min_price` (`DECIMAL(12, 2)`) pada tabel `products` yang diperbarui secara atomik via trigger/Prisma middleware saat varian berubah, disertai composite index `(status, min_price)`.
2. Alternatif query berbasis subquery join agregat:
   ```sql
   SELECT p.*, MIN(pv.price) AS calculated_min_price
   FROM products p
   JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = TRUE
   JOIN stores s ON s.id = p.store_id AND s.status = 'ACTIVE'
   WHERE p.status = 'PUBLISHED'
   GROUP BY p.id
   ORDER BY calculated_min_price ASC
   LIMIT 12 OFFSET 0;
   ```
3. Indeks pendukung terpasang pada `product_variants`: `@@index([productId, isActive, price])`.
