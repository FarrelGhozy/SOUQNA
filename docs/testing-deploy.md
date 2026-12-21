# Testing, Quality Gate, Env, Deploy & Risiko — SOUQNA

## 1. Status Verifikasi Terakhir (2026-12-21)

| Pemeriksaan | Status | Catatan |
|---|---|---|
| `cd backend && bun run verify` | Lolos | `oxlint` 0 warning/error, `tsc --noEmit`, **89/89 tests** |
| `cd frontend && bun run verify` | Lolos | `oxlint` 0 warning/error, `tsc --noEmit`, **66/66 tests**, `vite build` |
| `cd flutter && flutter analyze` | Lolos | **0 issues** (`Flutter 3.47.9 / Dart 3.13.7`) |
| `cd flutter && flutter test` | Lolos | **30/30 tests** (termasuk matriks portrait/landscape & `image_compressor_test.dart`) |
| `cd flutter && flutter build web --dart-define-from-file=.env` | Lolos | Output `flutter/build/web` |
| `cd flutter && flutter build apk --debug --dart-define-from-file=.env` | Lolos | Output `app-debug.apk`, zero NDK *(warning non-blocking KGP — G8)* |
| `./scripts/demo-e2e.sh` | Lolos | Parity mock (`42 varian sama`), zero secrets, `api-spec validate` (**71 endpoint**, **73 Bruno**) |
| GitHub Actions CI | Aktif | `.github/workflows/ci.yml` (`web-quality`, `backend-quality`, `flutter-quality` ketat) |

## 2. Variabel Environment

Jangan pernah commit file `.env` atau menaruh secret server di variabel klien.

### Backend (`backend/.env` — template `backend/.env.example`)
```text
MYSQL_HOST, MYSQL_PORT=3307, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD
S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL_PREFIX, S3_FORCE_PATH_STYLE
PORT=3000, NODE_ENV=development, BETTER_AUTH_SECRET (>=32 chars), BETTER_AUTH_URL, CORS_ORIGIN
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (opsional)
ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME, ADMIN_PHONE, ADMIN_LOCATION
```
*(Bila `DATABASE_URL` kosong, `backend/src/config/env.ts` merakitnya otomatis dari `MYSQL_*`.)*

### Frontend Web (`frontend/.env` — template `frontend/.env.example`)
```text
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_USE_MOCK=true
VITE_GOOGLE_CLIENT_ID=<web-client-id-publik>
```

### Flutter (`flutter/.env` — template `flutter/.env.example`)
```text
API_BASE_URL=http://localhost:3000/api/v1
USE_MOCK=false
OAUTH_SCHEME=souqna
GOOGLE_WEB_CLIENT_ID=<web-client-id-publik>
```
Dijalankan dengan `--dart-define-from-file=.env` (bukan hardcode di source).

## 3. Panduan Build & Deploy

- **Web (`frontend/`)**: Root Directory `frontend`, Install `bun install`, Build `bun run build`, Output `dist`, SPA rewrite `/* → /index.html` (`frontend/vercel.json`).
- **Backend (`backend/`)**: MySQL 8.0 (`docker-compose.mysql.yml` port `3307` atau VPS), `bun run prisma:generate`, `bun run prisma:migrate` (atau `prisma:push` di dev), `bun run seed`, `bun run src/index.ts`.
- **Android (`flutter/`)**:
  - Dev USB: `adb reverse tcp:3000 tcp:3000 && flutter run --dart-define-from-file=.env`
  - Build debug APK: `flutter build apk --debug --dart-define-from-file=.env` *(HTTP cleartext hanya aktif di `src/debug` & `src/profile`; release tetap HTTPS-only)*.
  - Pasang APK USB: `adb reverse tcp:3000 tcp:3000 && adb install -r flutter/build/app/outputs/flutter-apk/app-debug.apk`.

## 4. Mitigasi Risiko Utama

| Risiko | Mitigasi |
|---|---|
| Stok minus / race voucher | Transaksi Prisma atomik + conditional decrement |
| IDOR / akses lintas akun | `authContext` live DB + ownership check di service |
| MIME spoofing & beban S3 | Kompresi WebP client-side + validasi magic bytes `RIFF....WEBP` + batas `1 MB`/`2 MB` |
| DB dev tertimpa test integrasi | `m18_real_api_integration.test.ts` tidak lagi menjalankan `seed:demo` otomatis (opt-in `ALLOW_DESTRUCTIVE_TEST_SEED=true`) |
| Secret bocor di klien/git | `.env` git-ignored, validasi fail-fast `env.ts`, cek grep di `demo-e2e.sh` |
| Chat membengkak | Auto-purge pesan > 7 hari |

## 5. Referensi

- Auth & keamanan: [auth-security-spec.md](auth-security-spec.md)
- Media WebP & S3: [storage-strategy.md](storage-strategy.md)
- Skema Prisma & Docker MySQL: [database-mysql-prisma.md](database-mysql-prisma.md), [docker-mysql-guide.md](docker-mysql-guide.md)
- Akun demo seeder: [demo-accounts.md](demo-accounts.md)
