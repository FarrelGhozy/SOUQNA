# Spesifikasi Autentikasi & Keamanan — SOUQNA

Dokumen ini menjelaskan implementasi keamanan aktif di `backend/` (pasca-M23 Better Auth & M24 Google Sign-In hybrid). Standar ringkas kontrak API tersedia di [../api-spec/standards/auth-jwt-lifecycle.md](../api-spec/standards/auth-jwt-lifecycle.md).

## 1. Mekanisme Autentikasi (Better Auth)

Backend menggunakan **Better Auth** (`backend/src/lib/auth.ts`) — **bukan** JWT custom atau Supabase Auth:
- **Endpoint Auth** (di-mount di `/api/v1/auth/*`):
  - `POST /api/v1/auth/sign-up/email`
  - `POST /api/v1/auth/sign-in/email`
  - `POST /api/v1/auth/sign-in/social` (Google OAuth Web maupun `idToken` native Android)
  - `GET /api/v1/auth/get-session`
  - `POST /api/v1/auth/sign-out`
  - `POST /api/v1/auth/request-password-reset` & `POST /api/v1/auth/reset-password`
  - `POST /api/v1/auth/change-password`
- **Penyimpanan Sesi & Kredensial**: tabel Prisma `users`, `sessions`, `accounts` (`password` hash untuk provider `credential`, token OAuth untuk `google`), dan `verifications` (token reset/verifikasi). Tidak ada tabel `refresh_tokens` maupun kolom `users.password_hash`.
- **Transport Klien**:
  - **Web**: cookie sesi `withCredentials: true` + rotasi Bearer header `set-auth-token` (Axios).
  - **Flutter Mobile**: header `Authorization: Bearer <token>` dari `set-auth-token` yang disimpan di `SharedPreferences` (`TokenStorage`).

## 2. Hashing Password (Argon2id)

Dikonfigurasi di `backend/src/lib/auth.ts` menggunakan API bawaan `Bun.password`:
- Algoritma: `argon2id`
- `memoryCost: 65536` (64 MiB), `timeCost: 3`
- Verifikasi memakai `Bun.password.verify()` yang aman terhadap error hash rusak/kosong.

## 3. Google Sign-In Hybrid (Web & Android)

- **Web (React & Flutter Web)**: redirect OAuth Better Auth ke Google menggunakan `GOOGLE_CLIENT_ID` (Web Client ID) & `GOOGLE_CLIENT_SECRET`.
- **Android (Flutter)**: SDK native `google_sign_in: ^7.2.0` (Credential Manager) dengan `serverClientId = GOOGLE_WEB_CLIENT_ID` menghasilkan `idToken`, lalu dikirim ke `POST /api/v1/auth/sign-in/social` untuk diverifikasi terhadap `GOOGLE_CLIENT_ID`.
- **Fallback Mobile Bridge**: `GET /api/v1/mobile/oauth-callback` (`backend/src/modules/mobile/mobile-oauth.routes.ts`) hanya mengizinkan redirect `souqna://auth/callback` (anti open-redirect).
- **Foto Profil Google**: hook `databaseHooks.user.create.after` otomatis menyalin `user.image` dari Google ke `profiles.avatar_url`.

## 4. Guard Otorisasi & Anti-IDOR

- Middleware `authContext` (`backend/src/middlewares/auth.middleware.ts`) menggunakan Elysia `.derive(...)` untuk membaca sesi Better Auth, lalu melakukan **query live DB** untuk `isActive`, `roles`, dan kepemilikan `store` (tidak bergantung pada snapshot klaim token basi).
- Helper guard: `requireAuth(user)`, `requireAdmin(user)`, dan `requireMerchant(user)`.
  - `merchant.routes.ts` menerapkan `requireMerchant(user)` (`store.status === 'ACTIVE'`) pada seluruh mutasi toko, produk, varian, dan pemenuhan pesanan (`accept`, `ready-for-pickup`, `out-for-delivery`); akses baca + `reject`/`mark-paid` tetap memakai `requireAuth` + kepemilikan toko agar order berjalan tetap dapat dilihat atau diselesaikan. Upload folder `products` juga mensyaratkan toko berstatus `ACTIVE`.
- **Anti-IDOR**: seluruh operasi `cart`, `orders`, `checkout`, `merchant`, `reviews`, `wishlist`, dan `chat` memvalidasi kepemilikan `buyerId` / `ownerId` / partisipan percakapan di layer service.
- **Moderasi & Cabut Sesi**: menonaktifkan user (`PATCH /admin/users/:id/status`) atau menghapus user (`DELETE /admin/users/:id`) segera mencabut baris `sessions` di database.

## 5. Variabel Environment Backend

Divalidasi fail-fast di `backend/src/config/env.ts` (tanpa secret di repo):
- `BETTER_AUTH_SECRET` (wajib >= 32 karakter acak pada non-test, bukan placeholder)
- `BETTER_AUTH_URL` (contoh `http://localhost:3000`)
- `CORS_ORIGIN` (daftar origin comma-separated)
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (opsional; nonaktif bila placeholder/kosong)
