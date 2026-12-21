# Arsitektur Sistem — SOUQNA

SOUQNA adalah platform marketplace civitas akademika Universitas Darussalam Gontor (UNIDA Gontor) dengan metode pembayaran **COD Kampus** (tunai fisik). Arsitektur repositori berjalan **dual-mode** (`mock` offline vs `real` backend live) di Web dan Flutter.

## 1. Gambaran Sistem

```mermaid
flowchart LR
  Web["Web App (React 19 + Vite + Zustand + Axios)"]
  Flt["Flutter App (Android & Web + Dio)"]
  CompW["WebP Compressor (Canvas API)"]
  CompF["WebP Compressor (flutter_image_compress)"]
  API["Backend API (Bun 1.5 + Elysia.js)"]
  BA["Better Auth (Email/Password + Google OAuth)"]
  DB[("MySQL 8.0 (Prisma ORM)")]
  S3[("S3-Compatible Storage (WebP-only)")]

  Web --> CompW --> API
  Flt --> CompF --> API
  Web -->|"VITE_USE_MOCK=false"| API
  Flt -->|"USE_MOCK=false"| API
  API --> BA
  API --> DB
  API --> S3
```

## 2. Lapisan Klien (Dual-Mode)

- **Web (`frontend/`)**:
  - Transport HTTP: Axios (`frontend/src/services/http/axios-instance.ts`) dengan `withCredentials: true`, header `Authorization: Bearer`, dan rotasi header `set-auth-token`.
  - Layer data: `frontend/src/services/*.service.ts` + mapper `snake_case` di `services/mappers/`.
  - State global: Zustand (`useAuthStore`, `useCartStore`, `useCheckoutStore`, `useChatStore`, `useWishlistStore`, `useUIStore`).
  - Mode mock (`VITE_USE_MOCK=true`): `frontend/src/mocks/*.json` + adapter terisolasi `frontend/src/mocks/adapter/*.adapter.ts` dengan persistensi `localStorage` per user.
  - Media klien: `frontend/src/utils/image-compressor.ts` + `frontend/src/components/common/ImageUploadField.tsx`.
- **Flutter (`flutter/`)**:
  - Transport HTTP: Dio (`flutter/lib/core/network/dio_client.dart`) dengan adapter Web (`withCredentials: true`) dan mobile (`Bearer` + `set-auth-token` di `SharedPreferences`).
  - Layer data: 9 service modular di `flutter/lib/core/services/` (`auth`, `catalog`, `cart`, `checkout`, `orders`, `merchant`, `social`, `admin`, `upload`) dibungkus facade `core/api/api_client.dart`.
  - Auth hybrid: `google_sign_in: ^7.2.0` (native Android Credential Manager → `idToken` ke `/auth/sign-in/social`) dan redirect OAuth Better Auth (Web + fallback bridge `GET /api/v1/mobile/oauth-callback`).
  - Mode mock (`USE_MOCK=true`): `flutter/assets/mocks/*.json` + `flutter/lib/core/mocks/mock_store.dart` (`SharedPreferences`).
  - Media klien: `flutter/lib/core/utils/image_compressor.dart` + `flutter/lib/shared/widgets/image_upload_field.dart`.

## 3. Lapisan Backend (`backend/`)

- **Runtime & Framework**: Bun `1.5` + Elysia.js + validasi TypeBox (`src/app.ts` di-mount di `src/index.ts`).
- **Database**: MySQL `8.0` via Prisma ORM (`backend/prisma/schema.prisma`), portabilitas Docker (`3307`) / host / VPS via `MYSQL_*` atau `DATABASE_URL` yang dirakit di `src/config/env.ts`.
- **Autentikasi**: **Better Auth** (`src/lib/auth.ts`) dengan hashing Argon2id via `Bun.password`, tabel `users`, `sessions`, `accounts`, `verifications`, hook `databaseHooks.user.create.after` untuk menyalin avatar Google ke `profiles.avatar_url`, serta middleware `authContext` (`src/middlewares/auth.middleware.ts`).
- **Media Storage**: **S3-only, WebP-only** (`src/services/storage/s3.driver.ts`), validasi magic bytes `RIFF....WEBP`, struktur key per entitas (`avatars/<userId>/`, `stores/<storeId>/`, `products/<storeId>/<yyyy>/<mm>/`), dan `Cache-Control: public, max-age=31536000, immutable`.
- **Background Scheduler**: auto-purge pesan chat > 7 hari (`src/index.ts`).
- **Kontrak API SSOT**: [../api-spec/README.md](../api-spec/README.md) (OpenAPI 3.1.0 + Bruno OpenCollection YAML).
- **Dokumen rinci**: [storage-strategy.md](storage-strategy.md), [auth-security-spec.md](auth-security-spec.md), [database-mysql-prisma.md](database-mysql-prisma.md), [api-contract.md](api-contract.md).
