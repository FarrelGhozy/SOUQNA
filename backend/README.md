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

## 4. Setup Awal (Dari Nol)

### 4.1 Install Dependencies & Siapkan `.env`

```bash
cd backend
bun install
cp .env.example .env
```

Sesuaikan nilai di `backend/.env` (file ini tidak di-commit ke Git):
- Konfigurasi database cukup lewat variabel `MYSQL_*` (`MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`). `DATABASE_URL` untuk Prisma dirakit otomatis oleh `src/config/env.ts`.
- `MYSQL_ROOT_PASSWORD` hanya dipakai container Docker MySQL (boleh kosong bila memakai MySQL langsung di host/VPS).

### 4.2 Jalankan Database MySQL (Docker)

Dari **root repositori**, nyalakan container MySQL 8.0 (port default `3307` agar tidak bentrok dengan MySQL lokal `3306`):

```bash
docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d
```

> Bila memakai MySQL lokal laptop/VPS tanpa Docker, cukup ubah `MYSQL_HOST`, `MYSQL_PORT` (biasanya `3306`), `MYSQL_USER`, `MYSQL_PASSWORD`, dan `MYSQL_DATABASE` di `backend/.env`, lalu buat database kosong `souqna_db`.

## 5. Panduan Prisma ORM & Seeding

> **Penting:** Selalu gunakan skrip `bun run prisma:*` (bukan `bunx prisma` langsung), karena skrip di `package.json` otomatis memuat `backend/.env` dan merakit `DATABASE_URL` dari `MYSQL_*`.

Jalankan urutan berikut di dalam folder `backend/` saat setup pertama kali:

```bash
# 1. Generate Prisma Client berdasarkan prisma/schema.prisma
bun run prisma:generate

# 2. Sinkronkan schema ke database MySQL
#    - Untuk setup cepat dev / sinkronisasi langsung tanpa membuat file migrasi:
bun run prisma:push
#    - ATAU bila ingin membuat & menerapkan riwayat migrasi SQL formal:
bun run prisma:migrate

# 3. Pilih salah satu mode seeding:
#    a) Seed kosong (Admin-only dari backend/.env — aman dijalankan ulang saat ganti ADMIN_*):
bun run seed

#    b) Seed reset (kosongkan seluruh tabel DB, lalu isi hanya akun Admin dari backend/.env):
bun run seed:reset

#    c) Seed demo lengkap (kosongkan tabel, isi Admin dari .env + data demo + upload gambar ke Local/S3):
bun run seed:demo
```

> **Catatan Admin & Upload Gambar Demo:**
> - Kredensial Admin awal diatur di `backend/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME`, `ADMIN_PHONE`, `ADMIN_LOCATION`). Jika diubah di kemudian hari, jalankan ulang `bun run seed` (sesi refresh token admin lama otomatis dicabut).
> - Pada `bun run seed:demo`, seluruh gambar produk & avatar demo otomatis diunggah ke storage aktif sesuai `STORAGE_DRIVER` di `backend/.env` (`s3` → bucket S3, `local` → `backend/uploads/`).

### Perintah Prisma Tambahan

```bash
# Membuka Prisma Studio (GUI browser untuk melihat & mengedit data tabel)
bun run prisma:studio
```

### Akun Demo Hasil `bun run seed:demo`

Seluruh akun demo memakai password `password123` (khusus Admin mengikuti `ADMIN_EMAIL` & `ADMIN_PASSWORD` di `backend/.env`):

| Peran | Email |
|---|---|
| Admin | `admin@souqna.id` *(atau sesuai `ADMIN_EMAIL`)* |
| Merchant (Kantin Berkah Jaya) | `siti@kantin.id` |
| Buyer (Pembeli) | `budi@kampus.ac.id` |

## 6. Menjalankan Server & Uji Endpoint

```bash
# Jalankan server development dengan hot-reload (port 3000)
bun run dev
```

Setelah server berjalan:
- Health check: `http://localhost:3000/health`
- Swagger UI: `http://localhost:3000/swagger`
- **Bruno Collection**: Buka aplikasi **Bruno** → **Open Collection** → pilih folder `backend/bruno-collection` (format OpenCollection YAML, pilih environment `Local`, jalankan `02 Authentication → Login` agar token otomatis tersimpan).

## 7. Perintah Pengujian & Quality Gate

```bash
# Menjalankan seluruh test suite (unit + integration tests)
bun test

# Menjalankan typecheck TypeScript
bun run typecheck

# Menjalankan quality gate backend (typecheck + test suite)
bun run verify
```
