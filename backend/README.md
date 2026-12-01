# backend/ — SOUQNA Backend Service

Layanan backend REST API SOUQNA dibangun menggunakan **Bun + Elysia.js + TypeScript + Prisma ORM + MySQL 8.0**.

## 1. Standar Arsitektur & Teknologi

- **Runtime**: [Bun](https://bun.sh/) (gunakan `bun run`, `bun test`, `bunx`)
- **Framework**: [Elysia.js](https://elysiajs.com/) dengan skema validasi TypeBox
- **Database ORM**: [Prisma ORM](https://www.prisma.io/) dengan provider `mysql`
- **Database Engine**: MySQL 8.0 (dijalankan via `docker-compose.mysql.yml` di root atau MySQL lokal/VPS)
- **Autentikasi**: Native JWT (`@elysiajs/jwt`) + Argon2id password hashing via native `Bun.password`
- **Storage Engine**: Dual-driver `IStorageService` (Local disk filesystem via `@elysiajs/static` dan S3-compatible via `@aws-sdk/client-s3`)
- **API Documentation**: Otomatis via `@elysiajs/swagger` pada endpoint `/swagger`

## 2. Struktur Modul Backend (`src/`)

```text
backend/
├── prisma/
│   ├── schema.prisma        # Definisi schema Prisma MySQL
│   ├── migrations/          # Riwayat migrasi SQL
│   └── seed.ts              # Script seeding data demo & civitas
├── src/
│   ├── index.ts             # Entrypoint server Elysia & registrasi plugin
│   ├── config/              # Konfigurasi env, database, dan constants
│   ├── common/              # Shared types, custom errors, response helper
│   ├── middleware/          # Auth guard, error handler, rate limiter
│   ├── services/            # Storage service (Local/S3), mailer stub, scheduler
│   └── modules/             # Fitur bisnis modular
│       ├── auth/            # Register, login, refresh token, logout
│       ├── users/           # Profil pengguna, alamat kampus
│       ├── stores/          # Gerai toko merchant, jam buka, lokasi COD
│       ├── products/        # Katalog, varian, gambar, stok
│       ├── cart/            # Keranjang belanja per-user
│       ├── checkout/        # Kalkulasi diskon, split order multi-toko
│       ├── orders/          # Transisi status COD 4 tahap, order items snapshot
│       ├── vouchers/        # Kupon promo admin, validasi klaim
│       ├── reviews/         # Ulasan bintang 1-5 produk selesai
│       ├── chat/            # Thread percakapan & background auto-purge 7 hari
│       └── admin/           # Dashboard analitik, moderasi toko/produk, audit log
└── uploads/                 # Direktori penyimpanan file lokal (git-ignored)
```

## 3. Dokumen Acuan

- **Arsitektur Sistem**: [docs/architecture.md](file:///home/fazy/projek/SOUQNA/docs/architecture.md)
- **Spesifikasi Skema Database**: [docs/database-mysql-prisma.md](file:///home/fazy/projek/SOUQNA/docs/database-mysql-prisma.md)
- **Strategi Storage (Local ↔ S3)**: [docs/storage-strategy.md](file:///home/fazy/projek/SOUQNA/docs/storage-strategy.md)
- **Panduan Docker MySQL**: [docs/docker-mysql-guide.md](file:///home/fazy/projek/SOUQNA/docs/docker-mysql-guide.md)
- **Kontrak API & OpenAPI**: [docs/api-contract.md](file:///home/fazy/projek/SOUQNA/docs/api-contract.md)
- **Strategi Pengujian & Quality Gate**: [docs/backend-testing-strategy.md](file:///home/fazy/projek/SOUQNA/docs/backend-testing-strategy.md)

## 4. Konfigurasi Environment

Salin template `backend/.env.example` menjadi `backend/.env` lalu sesuaikan variabel database, JWT, dan storage. File `.env` tidak di-commit ke Git.

```bash
cp .env.example .env
```

## 5. Perintah Pengujian & Quality Gate

```bash
# Menjalankan seluruh test suite (unit + integration tests)
bun test

# Menjalankan typecheck TypeScript
bun run typecheck

# Menjalankan quality gate backend (typecheck + test suite)
bun run verify
```
