# SOUQNA — Pasar Kita (UNIDA Gontor)

Marketplace kampus dan unit usaha civitas akademika Universitas Darussalam Gontor. Pembayaran menggunakan **COD (Bayar di Tempat)** saja, tanpa payment gateway eksternal.

Seluruh aplikasi berjalan **dual-mode** (`mock` offline untuk demo cepat vs `real` terhubung ke backend Elysia + Better Auth + MySQL 8.0 + S3 WebP).

## Status Saat Ini

| Area | Status |
|---|---|
| Web (`frontend/`) | React 19 + Vite 8 + React Router 7 + Zustand + Axios (dual-mode), kompresi gambar WebP client-side, tema Biru UNIDA Gontor (**66 unit test lolos**) |
| Backend (`backend/`) | Bun 1.5 + Elysia + Prisma + MySQL 8.0, **Better Auth** (email/password + Google OAuth + reset password), **S3-only WebP-only** terstruktur (**87 test lolos**) |
| Flutter (`flutter/`) | Flutter `3.47.9` / Dart `3.13.7` (Android & Web), dual-mode, 9 service modular, Google Sign-In hybrid (native v7.2 Android / redirect Better Auth Web), kompresi WebP (**30 test lolos**) |
| Kontrak API (`api-spec/`) | **Single Source of Truth** OpenAPI 3.1.0 (72 endpoint) + Bruno OpenCollection YAML (`opencollection: 1.0.0`, 74 request `.yml`) |
| Database (`db/` & `docker-compose.mysql.yml`) | MySQL 8.0 via Docker (default port `3307`) atau MySQL host/VPS |
| Akun Demo Seeder | Lihat [docs/demo-accounts.md](docs/demo-accounts.md) |
| Audit & Pekerjaan Aktif | [docs/implementation-audit.md](docs/implementation-audit.md) & [TODO.md](TODO.md) |

## Peta Dokumentasi

- **README per bagian**:
  - [frontend/README.md](frontend/README.md) — web React + Vite, dual-mode, kompresi WebP, testing.
  - [backend/README.md](backend/README.md) — server Elysia, Better Auth, Prisma, S3 WebP, seeding, testing.
  - [flutter/README.md](flutter/README.md) — aplikasi Android & Web, Google Sign-In native v7.2, `adb reverse`/Tailscale, build APK.
  - [db/README.md](db/README.md) — MySQL 8.0, Docker Compose, init script, migrasi Prisma.
  - [api-spec/README.md](api-spec/README.md) — OpenAPI 3.1 bundled & koleksi Bruno OpenCollection YAML.
  - [docs/README.md](docs/README.md) — index seluruh spesifikasi teknis & arsip historis (`docs/archive/`).
- **Baseline terkunci**: [SOUQNA_MVP.md](SOUQNA_MVP.md) (jangan dihapus/diubah).
- **Aturan agen**: [AGENTS.md](AGENTS.md), [frontend/AGENTS.md](frontend/AGENTS.md), [flutter/AGENTS.md](flutter/AGENTS.md).

## Stack & Versi Utama

Mengikuti `frontend/package.json`, `backend/package.json`, dan `flutter/pubspec.yaml`:

| Komponen | Versi |
|---|---|
| Bun | `1.5.0` |
| React / ReactDOM / Vite | `19.3.1` / `19.3.1` / `8.3.5` |
| React Router DOM / Zustand / Axios | `7.18.5` / `5.1.0` / `1.21.0` |
| TypeScript / Oxlint | `7.0.2` / `1.97.0` |
| Elysia / Better Auth / Prisma | `1.4.32` / `1.7.30` / `6.4.1` |
| Flutter / Dart | `3.47.9` / `3.13.7` |
| Dio / `google_sign_in` / `image_picker` / `flutter_image_compress` | `5.11.1` / `7.2.0` / `1.2.4` / `2.5.1` |

## Jalan Cepat

```sh
# 1. Database MySQL 8.0 (Docker, default port 3307)
docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d

# 2. Backend (Bun + Elysia + Prisma)
cd backend && cp .env.example .env && bun install
bun run prisma:generate && bun run prisma:push && bun run seed:demo
bun run dev          # http://localhost:3000 (Swagger: /swagger, Health: /health)
bun run verify       # oxlint + tsc + 96 tests

# 3. Frontend Web (Bun + Vite)
cd frontend && cp .env.example .env && bun install
bun run dev          # http://localhost:5173
bun run verify       # oxlint + tsc + 66 unit tests + vite build

# 4. Flutter Android / Web
cd flutter && cp .env.example .env && flutter pub get
flutter analyze && flutter test
flutter run -d chrome --web-port=8080 --dart-define-from-file=.env

# 5. Validasi kontrak & parity end-to-end
bun run api-spec/scripts/validate.ts
./scripts/demo-e2e.sh
```

Reset data demo mock web: hapus key `souqna:*` di `localStorage`. Reset Flutter mock: clear app data / uninstall aplikasi.

## Struktur Repositori

```text
SOUQNA/
├── api-spec/                  # SSOT OpenAPI 3.1 (72 endpoint) + Bruno OpenCollection YAML
├── backend/                   # Bun + Elysia + Better Auth + Prisma + MySQL + S3 WebP
├── frontend/                  # React 19 + Vite + Zustand + Axios + WebP compressor
├── flutter/                   # Android & Web + Dio + Google Sign-In native v7.2 + WebP
├── db/                        # Dokumentasi & acuan database MySQL/Prisma
├── docker/mysql/init/         # Skrip init charset utf8mb4 container MySQL
├── docker-compose.mysql.yml   # Compose MySQL 8.0 (default port 3307)
├── docs/                      # Dokumentasi teknis aktif (+ docs/archive/ historis)
└── scripts/demo-e2e.sh        # Cek parity mock, guard import, kontrak API, & build web
```

## Aturan Utama

- UI dilarang import `mocks/` langsung; wajib lewat `services/` (web) atau `core/api/api_client.dart` + `core/services/` (Flutter).
- Seluruh gambar yang diunggah ke S3 wajib dikompres ke **WebP** di klien terlebih dahulu (tanpa input URL teks manual).
- Field kontrak API memakai `snake_case`; label status UI memakai Bahasa Indonesia.
- Jangan pernah commit `.env`, secret server, client secret OAuth, atau token.
