# Audit Sinkronisasi Kontrak (`api-spec/` vs Backend, Frontend, Docs)

Dokumen ini merangkum status keselarasan kontrak di `api-spec/` terhadap implementasi `backend/`, `frontend/`, dan `flutter/`.

## 1. Endpoint Lama di `docs/openapi.yaml` yang Dihapus / Diperbaiki

| Path Lama | Status | Tindak Lanjut di `api-spec/` |
|---|---|---|
| `POST /checkout/validate` | Tidak dipakai | Diganti ke `POST /checkout/preview` |
| `POST /me/delete-request` | Tidak ada | Dihilangkan dari OpenAPI |
| `POST /uploads/sign` | Tidak ada | Diganti ke multipart `POST /uploads` |
| `POST /admin/users/{id}/send-password-recovery` | Tidak ada | Diganti alur Better Auth `/auth/request-password-reset` |
| `GET/POST/PATCH/DELETE /admin/categories*` | Belum ada di backend | **Gap Backend** (tetap di luar scope fase M23) |
| `POST /admin/products/{id}/hide` & `/publish` | Tidak ada | Diganti ke `PATCH /admin/products/{id}/status` |
| `DELETE /admin/vouchers/{id}` | Tidak ada | Diganti `PATCH /admin/vouchers/{id}` (`is_active: false`) |

## 2. Perubahan Kontrak Auth pada Migrasi Better Auth (M23)

Migrasi sistem autentikasi `backend/` dari Native JWT manual (`jose`) ke **Better Auth** (`prismaAdapter` MySQL + `bearer()` + `openAPI()`) mengubah endpoint dan format respons khusus rute `/api/v1/auth/*`:

| Kontrak Lama (JWT Manual) | Kontrak Baru (Better Auth) | Catatan Perubahan |
|---|---|---|
| `POST /auth/register` (`full_name`) | `POST /auth/sign-up/email` (`name`, `email`, `password`) | Hook membuat `Profile` otomatis; duplikat mengembalikan HTTP `422` (`USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`) |
| `POST /auth/login` | `POST /auth/sign-in/email` | Return native Better Auth `{ redirect, token, user }` + header `set-auth-token` |
| `POST /auth/refresh` (rotation) | Dihapus (`GET /auth/get-session` untuk cek sesi) | Stateful `sessions` table via Session Cookie atau `Authorization: Bearer <token>` |
| `POST /auth/logout` | `POST /auth/sign-out` | Requires Bearer/Cookie + `{}` -> menghapus record `sessions` |
| `POST /auth/google` (`id_token`) | `POST /auth/sign-in/social` (`provider: "google"`) | Aktif kondisional bila `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` non-placeholder terisi |
| `POST /auth/forgot-password` | `POST /auth/request-password-reset` | Request `{ email, redirectTo }`; response native `{ status, message }` |
| `POST /auth/reset-password` (`new_password`) | `POST /auth/reset-password` (`newPassword`) | Field camelCase `newPassword`; response native `{ status: true }` |
| `PUT /me/password` | `POST /auth/change-password` | Request `{ currentPassword, newPassword, revokeOtherSessions }` |

## 3. Penyelesaian Temuan Backend (M23) & Dampak ke Client

| Area | Status Sekarang |
|---|---|
| **Auth Middleware `roles` & `isActive` (W1)** | Selesai di `backend/src/middlewares/auth.middleware.ts`: selalu baca sesi Better Auth + `isActive`, `roles`, dan `store` langsung dari database tanpa fallback klaim basi. |
| **Audit Trail `markPaid` Awal (W2)** | Selesai di `backend/src/modules/merchant/merchant-order.service.ts`: pelunasan dini sebelum `confirmReceived` tetap menulis `OrderStatusHistory`. |
| **Modularisasi Domain Backend** | Selesai memisahkan `users/`, `upload/`, `catalog/`, `cart/`, `checkout/` (`checkout.pricing.ts`), `orders/`, `merchant/`, `wishlist/`, `reviews/`, `chat/`, `admin/` menjadi pola `routes -> schema -> service -> repository` + `oxlint --deny-warnings`. |
| **Client Frontend & Flutter (M23–M26)** | **Sudah diadaptasi**: `frontend/` dan `flutter/` memakai endpoint Better Auth (`/auth/sign-in/email`, `/auth/sign-up/email`, `/auth/sign-in/social`, `/auth/sign-out`, `/auth/get-session`, `/auth/request-password-reset`, `/auth/reset-password`, `/auth/change-password`) serta Google Sign-In native Android (`google_sign_in` v7.2 `idToken`). |
| **Bridge OAuth Mobile (`GET /api/v1/mobile/oauth-callback`)** | Tersedia di `backend/src/modules/mobile/mobile-oauth.routes.ts` sebagai fallback bridge khusus skema `souqna://auth/callback` (anti open-redirect). Belum dimodelkan sebagai path OpenAPI utama karena di luar alur bisnis CRUD. |
| **Upload WebP-only & Mismatch `UploadResult` (Gap G1)** | Backend (`upload.service.ts`) mewajibkan `image/webp` + magic bytes `RIFF....WEBP` dengan batas `1 MB`/`2 MB` dan struktur key terkelompok (`avatars/`, `stores/`, `products/`). **Gap aktif G1**: `s3.driver.ts:89-94` mengembalikan `{ key, url, mimeType, sizeBytes }`, sedangkan `UploadResult` di `api-spec/src/schemas/auth.yaml:338-353` & `frontend/src/types/api.ts:34` mengharapkan `{ url, key, size, mime_type }`. |
| **Update Gambar Produk Merchant** | `PATCH /merchant/products/{id}` telah disinkronkan agar menerima field opsional `image_url`/`images` dan mengembalikan `images` pada respons `200`. |
