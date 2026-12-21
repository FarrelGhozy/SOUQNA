# backend/ — SOUQNA Backend Service

Layanan REST API SOUQNA dibangun menggunakan **Bun 1.5 + Elysia.js + TypeScript + Prisma ORM + MySQL 8.0 + Better Auth + S3 WebP Storage**.

## 1. Teknologi & Arsitektur

- **Runtime**: [Bun](https://bun.sh/) (`bun run`, `bun test`, `bunx`).
- **Framework**: [Elysia.js](https://elysiajs.com/) dengan validasi skema TypeBox.
- **Database ORM**: [Prisma ORM](https://www.prisma.io/) (`mysql`, MySQL 8.0).
- **Autentikasi**: **Better Auth** (`src/lib/auth.ts`) + password hashing Argon2id via `Bun.password` (`memoryCost: 65536, timeCost: 3`), cookie sesi + Bearer (`set-auth-token`), Google OAuth Web & native `idToken` Android.
- **Media & Storage**: **S3-only, WebP-only** (`S3StorageDriver` via `@aws-sdk/client-s3`), validasi magic bytes `RIFF....WEBP`, `Cache-Control: public, max-age=31536000, immutable`, struktur key terkelompok.
- **API Docs**: `@elysiajs/swagger` di `/swagger` dan SSOT OpenAPI 3.1 + Bruno di [../api-spec/README.md](../api-spec/README.md).

## 2. Struktur Modul (`backend/`)

```text
backend/
├── prisma/
│   ├── schema.prisma          # Skema Prisma MySQL (Better Auth + domain SOUQNA)
│   ├── migrations/            # Riwayat migrasi SQL
│   ├── seed.ts                # Entrypoint seed Admin dari .env (--reset opsional)
│   ├── seed-admin.ts          # Upsert admin + helper clearAllTables
│   └── seed-demo.ts           # Seed data demo lengkap + upload aset ke S3
├── src/
│   ├── app.ts                 # Instance Elysia, plugin, route mount, /health & /swagger
│   ├── index.ts               # Start server HTTP + scheduler auto-purge chat 7 hari
│   ├── config/                # env.ts (fail-fast + rakit DATABASE_URL), db.ts
│   ├── lib/                   # auth.ts (Better Auth), errors.ts, logger.ts
│   ├── middlewares/           # auth.middleware.ts, error.middleware.ts
│   ├── services/storage/      # storage.interface.ts, s3.driver.ts, index.ts (S3-only)
│   ├── utils/                 # response.ts (ok/okPage), slug.ts
│   └── modules/
│       ├── admin/             # Dashboard, moderasi user/toko/produk, voucher, audit log
│       ├── cart/              # Keranjang per-user
│       ├── catalog/           # Kategori, produk, pencarian, sortir, detail toko
│       ├── chat/              # Percakapan, mark-read, auto-purge 7 hari
│       ├── checkout/          # Preview, split order multi-toko, voucher atomik
│       ├── merchant/          # Toko, produk (+ update gambar), varian, pesanan & mark-paid
│       ├── mobile/            # Bridge deep-link Google OAuth mobile (/mobile/oauth-callback)
│       ├── orders/            # Daftar/detail pesanan pembeli, cancel, confirm-received
│       ├── reviews/           # Ulasan pesanan selesai (aman saat productId null)
│       ├── upload/            # POST /uploads WebP-only + magic bytes + folder S3 terstruktur
│       ├── users/             # GET/PATCH /me
│       └── wishlist/          # Wishlist pengguna
└── tests/
    ├── helpers/auth.ts        # Helper sign-in untuk integration test
    ├── unit/                  # auth, env, errors, storage, voucher
    └── integration/           # admin, auth, cart, catalog, chat, checkout, mobile-oauth, order, swagger, upload
```

## 3. Dokumen Acuan

- **Arsitektur Sistem**: [../docs/architecture.md](../docs/architecture.md)
- **Skema Database & Prisma**: [../docs/database-mysql-prisma.md](../docs/database-mysql-prisma.md)
- **Strategi Storage S3 WebP**: [../docs/storage-strategy.md](../docs/storage-strategy.md)
- **Panduan Docker MySQL**: [../docs/docker-mysql-guide.md](../docs/docker-mysql-guide.md)
- **Kontrak API & SSOT**: [../docs/api-contract.md](../docs/api-contract.md) & [../api-spec/README.md](../api-spec/README.md)
- **Strategi Pengujian Backend**: [../docs/backend-testing-strategy.md](../docs/backend-testing-strategy.md)
- **Daftar Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)

## 4. Setup Awal

```sh
cd backend
bun install
cp .env.example .env
```

Isi variabel penting di `backend/.env` (git-ignored):
- **Database**: `MYSQL_HOST`, `MYSQL_PORT` (default `3307`), `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` (`DATABASE_URL` dirakit otomatis oleh `src/config/env.ts` bila kosong).
- **Auth**: `BETTER_AUTH_SECRET` (wajib min. 32 karakter acak), `BETTER_AUTH_URL`, `CORS_ORIGIN`.
- **S3 Storage**: `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL_PREFIX`, `S3_FORCE_PATH_STYLE`.
- **Google OAuth (opsional)**: `GOOGLE_CLIENT_ID` (Web Client ID) & `GOOGLE_CLIENT_SECRET`.
- **Admin Seed**: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE`, `ADMIN_LOCATION`.

Nyalakan MySQL container dari root repo:

```sh
docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d
```

## 5. Prisma ORM & Seeding

> Gunakan skrip `bun run prisma:*` agar `backend/.env` dan `DATABASE_URL` otomatis dimuat.

```sh
bun run prisma:generate    # Generate Prisma Client
bun run prisma:push        # Sinkronisasi cepat schema ke MySQL dev
# atau: bun run prisma:migrate

bun run seed               # Hanya buat / perbarui akun Admin dari backend/.env
bun run seed:reset         # Kosongkan seluruh tabel + isi ulang Admin saja
bun run seed:demo          # Kosongkan tabel + Admin + data demo lengkap + upload aset ke S3
bun run prisma:studio      # Buka GUI Prisma Studio
```

Daftar lengkap akun demo seeder tersedia di [../docs/demo-accounts.md](../docs/demo-accounts.md).

## 6. Upload Media (WebP-Only & Struktur Bucket S3)

Endpoint `POST /api/v1/uploads` menerima `multipart/form-data` (`folder`, `file`):
- Format wajib `image/webp` dengan validasi magic bytes `RIFF....WEBP`.
- Batas maksimum server: `avatars` `1 MB`, `stores` `1 MB`, `products` `2 MB`.
- Pola key S3 terstruktur:
  - `avatars/<userId>/<uuid>.webp`
  - `stores/<storeId>/logo-<uuid>.webp` (atau `stores/pending-<userId>/logo-<uuid>.webp`)
  - `products/<storeId>/<yyyy>/<mm>/<uuid>.webp`

## 7. Server, Uji, & Quality Gate

```sh
bun run dev         # Development server http://localhost:3000
bun run lint        # oxlint --deny-warnings src tests prisma
bun run typecheck   # tsc --noEmit
bun test            # Unit + integration tests (87 tests)
bun run verify      # lint + typecheck + test
```

Endpoint pendukung saat server aktif:
- Health check: `http://localhost:3000/health` (dan `http://localhost:3000/api/v1/health`)
- Swagger UI: `http://localhost:3000/swagger`
- Koleksi Bruno OpenCollection YAML: buka folder `../api-spec/bruno/` di Bruno, pilih environment **Local**.
