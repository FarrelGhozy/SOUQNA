# Akun Demo Seeder SOUQNA

Daftar akun hasil seeder backend (`../backend/prisma/seed-demo.ts` & `../backend/prisma/seed-admin.ts`) serta relasi toko dari `../frontend/src/mocks/stores.json`.

> **Peringatan:** Akun di bawah hanya untuk lingkungan development dan demo lokal. Jangan gunakan kata sandi default di environment produksi.

## Daftar Akun Seeder

| Role | ID User | Nama | Email | Password | Toko / Status | Catatan |
|---|---|---|---|---|---|---|
| Admin | `user-admin-1` | `Admin Souqna` | `admin@souqna.id` *(override via `ADMIN_EMAIL`)* | Sesuai `ADMIN_PASSWORD` di `backend/.env` *(default fallback: `password123`)* | — | Dikelola dari [seed-admin.ts](../backend/prisma/seed-admin.ts) & [env.ts](../backend/src/config/env.ts) |
| Pembeli | `user-buyer-1` | `Budi Pembeli` | `budi@kampus.ac.id` | `password123` | — | Lokasi default: Asrama Al-Farabi Kamar 204 |
| Merchant | `user-merchant-1` | `Siti Kantin` | `siti@kantin.id` | `password123` | `store-01` — Kantin Sehat & Halal UNIDA Gontor (`active`) | Delivery tersedia (ongkir Rp3.000) |
| Merchant | `user-merchant-2` | `Pengelola UNIDA Mart` | `unidamart@souqna.id` | `password123` | `store-02` — UNIDA Minimarket (`active`) | Delivery tersedia (ongkir Rp3.000) |
| Merchant | `user-merchant-3` | `Admin UNIDA Gontor Press` | `press@souqna.id` | `password123` | `store-03` — UNIDA Gontor Press (`active`) | Delivery tersedia (ongkir Rp4.000) |
| Merchant | `user-merchant-4` | `Pengelola UEC Merchandise` | `merchant4@souqna.id` | `password123` | `store-04` — UEC Merchandise Corner (`inactive`) | Toko nonaktif sementara untuk uji skenario toko tutup |

## Catatan Kredensial Admin

Nilai akun admin dibaca dari `backend/.env` (lihat template [backend/.env.example](../backend/.env.example)):

- `ADMIN_EMAIL` (default `admin@souqna.id`)
- `ADMIN_PASSWORD` (default fallback `password123` jika tidak di-override di `.env`)
- `ADMIN_FULL_NAME` (default `Admin Souqna`)
- `ADMIN_PHONE` (default `081234567890`)
- `ADMIN_LOCATION` (default `Gedung Rektorat UNIDA`)

Jangan pernah menyimpan nilai `ADMIN_PASSWORD` produksi di repositori git.

## Perintah Seeder

Dijalankan dari folder `backend/` (lihat [package.json](../backend/package.json)):

```bash
# Hanya buat / perbarui akun admin dari backend/.env (aman untuk DB yang sudah terisi)
cd backend && bun run seed

# Reset seluruh tabel lalu isi ulang hanya akun admin
cd backend && bun run seed:reset

# PERINGATAN: Menghapus seluruh tabel lalu mengisi ulang data demo lengkap + upload aset ke S3
cd backend && bun run seed:demo
```

### Di Home Server (Docker Compose Produksi)

Dijalankan dari root repo `SOUQNA/` setelah `docker compose up -d`:

```bash
# Hanya buat / perbarui akun admin dari .env (aman untuk DB yang sudah terisi)
docker compose exec backend bun run prisma/seed.ts

# PERINGATAN: Menghapus seluruh tabel lalu mengisi data demo + upload aset ke S3 privat.
# Image backend sengaja tidak membawa folder frontend/, sehingga perlu bind-mount read-only:
docker compose run --rm \
  -v "$(pwd)/frontend/src/mocks:/frontend/src/mocks:ro" \
  -v "$(pwd)/frontend/public/images:/frontend/public/images:ro" \
  backend bun run prisma/seed-demo.ts
```
