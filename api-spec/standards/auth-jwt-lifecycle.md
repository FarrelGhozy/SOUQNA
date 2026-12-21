# Autentikasi Better Auth, Session/Bearer Lifecycle & RBAC — SOUQNA

## 1. Arsitektur Autentikasi (Better Auth + Prisma MySQL)

Backend SOUQNA menggunakan **Better Auth** dengan `prismaAdapter(prisma, { provider: "mysql" })` yang di-mount di `/api/v1/auth/*` dan mengaktifkan plugin `bearer()` serta `openAPI()`.

- **Session Cookie & Bearer Token**:
  - Client Web dapat memakai session cookie (`credentials: true`) maupun header `Authorization: Bearer <session_token>` dari header respons `set-auth-token` / field `token`.
  - Client Mobile Flutter (Dio) memakai header `Authorization: Bearer <session_token>`.
- **Tabel Persisten**: `users`, `sessions`, `accounts`, `verifications` (menggantikan tabel custom JWT `refresh_tokens` & `password_reset_tokens`).
- **Siklus Login, Registrasi & Logout**:
  - `POST /api/v1/auth/sign-up/email`: mendaftarkan akun (`name`, `email`, `password`), melakukan hashing Argon2id, otomatis membuat record `Profile` lewat `databaseHooks.user.create.after`, dan menerbitkan sesi aktif.
  - `POST /api/v1/auth/sign-in/email`: memverifikasi email + password (`databaseHooks.session.create.before` menolak `isActive === false` dengan `403 FORBIDDEN`), mengembalikan `{ redirect, token, user }` + header `set-auth-token`.
  - `GET /api/v1/auth/get-session`: memeriksa sesi aktif Better Auth.
  - `POST /api/v1/auth/sign-out`: menghapus record pada tabel `sessions` sehingga token Bearer maupun cookie langsung tidak berlaku.
  - `POST /api/v1/auth/request-password-reset` & `POST /api/v1/auth/reset-password`: alur reset kata sandi berbasis token verifikasi sekali pakai.
  - `POST /api/v1/auth/change-password`: mengganti kata sandi user yang sedang login (memvalidasi `currentPassword` dan mendukung `revokeOtherSessions`).
  - `POST /api/v1/auth/sign-in/social`: Google OAuth Web maupun verifikasi `idToken` native Android (`google_sign_in` v7.2 / Credential Manager, aktif secara kondisional bila `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` non-placeholder terisi di environment server).
  - `GET /api/v1/mobile/oauth-callback`: jembatan fallback OAuth mobile yang hanya mengizinkan redirect ke `souqna://auth/callback` (anti open-redirect).

## 2. Normalisasi Input & Hashing Password

- Email dinormalisasi lowercase sebelum pencocokan.
- Password minimal 6 karakter dan di-hash dengan **Argon2id** (`Bun.password`, konfigurasi `memoryCost: 65536, timeCost: 3`).
- Pengguna nonaktif (`is_active = false`) ditolak saat login (`403 FORBIDDEN`), dan seluruh record `sessions` miliknya dihapus oleh admin saat penonaktifan / penghapusan akun.

## 3. Otorisasi, Live DB Roles & Anti-IDOR

- Middleware `authContext` (`backend/src/middlewares/auth.middleware.ts`) membaca sesi via `auth.api.getSession({ headers, query: { disableCookieCache: true } })`, lalu melakukan query langsung ke database untuk memeriksa `isActive`, `roles` (`ADMIN`), dan kepemilikan toko (`hasStore = store.status === 'ACTIVE'`).
- Tidak ada fallback role dari klaim token lama; perubahan atau pencabutan role berlaku instan pada request berikutnya.
- Profil bisnis pengguna diakses terpisah lewat `GET /api/v1/me` dan `PATCH /api/v1/me`.
- Guard kepemilikan data wajib berlaku di server:
  - `cart`, `orders` pembeli -> `buyer_id = current_user.id`.
  - `orders/:id`, `checkouts/:id` -> hanya pembeli pemilik, pemilik toko terkait, atau `ADMIN`.
  - `merchant/*` -> wajib memiliki toko milik user (`owner_id = current_user.id`) dan untuk operasi aktif (`requireMerchant` / `status = ACTIVE`).
  - `conversations/:id/*` -> hanya `buyer_id = current_user.id` atau `store.owner_id = current_user.id`.
  - `admin/*` -> wajib memiliki role `ADMIN` di tabel `user_roles`.
