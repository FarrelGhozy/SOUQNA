> **[ARSIP HISTORIS — DIGANTIKAN BETTER AUTH M23]** Dokumen ini adalah rancangan awal pra-M19 (Native JWT). Implementasi aktif sudah memakai Better Auth + Google Sign-In hybrid (`google_sign_in` v7.2 Android & redirect OAuth Web). Lihat [../auth-security-spec.md](../auth-security-spec.md) dan [../../api-spec/standards/auth-jwt-lifecycle.md](../../api-spec/standards/auth-jwt-lifecycle.md).

# Audit Auth & Rancangan Google Login / Recovery — SOUQNA

> Hasil penelusuran 2026-11-14. Fokus: logika auth yang salah/ambigu + tombol Google yang ambigu. Backend/Auth real tetap deferred kecuali user minta eksplisit (lihat `AGENTS.md` §2). Dokumen ini rancangan saja, tanpa perubahan `backend/src`, `db/`, atau flow login real.
>
> **Status D13–D18: diperbaiki 2026-11-14** — `docs/product.md`, `README.md`, `docs/roles-flows.md`, `docs/acceptance-roadmap.md`, `docs/testing-deploy.md`, `docs/repo-structure.md`, `frontend/.env.example`, `flutter/pubspec.yaml` kini merujuk Native JWT + MySQL M14–M18. `SOUQNA_MVP.md` tidak diubah (baseline terkunci).

## 1. Status saat ini (fakta)

- Web mock: `frontend/src/lib/mock-auth.ts`, `frontend/src/lib/api-client.ts:888-912` (mock branch).
- Flutter mock: `flutter/lib/core/auth/mock_auth.dart`, `flutter/lib/features/auth/screens/login_screen.dart`.
- Backend real M16–M18: Bun + Elysia + Prisma + MySQL 8.0, Native JWT + Argon2id (`docs/auth-security-spec.md`, `backend/src/modules/auth/*`, `backend/prisma/schema.prisma:64-127`). Tidak ada endpoint Google/OAuth/recovery/delete-user.
- Tombol Google ada di UI tapi 100% dummy (pesan maintenance).

## 2. Temuan logika salah / ambigu

| # | Temuan | Bukti | Dampak |
|---|---|---|---|
| L1 | Password diabaikan di mock. Web `LoginPage.tsx:49` panggil `loginWithEmail(email)` saja; cek hanya `password.trim()` non-kosong. Flutter `_handleEmailLogin` di `login_screen.dart:45-52` juga tidak kirim password ke `loginWithEmail`. | `frontend/src/pages/LoginPage.tsx:43-49`, `frontend/src/lib/mock-auth.ts:119-137`, `flutter/lib/features/auth/screens/login_screen.dart:45-52` | User bisa masuk dengan password apa saja. Demo menyesatkan soal keamanan. |
| L2 | Register abaikan password + konfirmasi hanya di UI. `register(name,email)` tanpa password; email yang sudah ada malah login diam-diam. Backend malah `409` bila duplikat. | `frontend/src/pages/RegisterPage.tsx:41`, `frontend/src/lib/mock-auth.ts:140-152`, `backend/src/modules/auth/auth.service.ts:25-27` | Perilaku mock ≠ real. Migrasi ke real akan pecah (user kira daftar ulang = login). |
| L3 | Tombol Google ambigu. Web tampilkan `GoogleIcon` + label `Masuk dengan Google` tapi `onClick` hanya `setErr('...pemeliharaan...')`. Flutter sama via `SnackBar`. Tidak ada OAuth, tidak ada disabled state, tidak ada penjelasan target. | `frontend/src/pages/LoginPage.tsx:83-105`, `frontend/src/components/ui/Icons.tsx:199-209`, `flutter/lib/features/auth/screens/login_screen.dart:226-257` | User/colihat mengira SSO rusak, bukan belum diimplementasi. Langgar aturan "jangan klaim backend/Auth/Google selesai" (`AGENTS.md` §8). |
| L4 | Reset password palsu. `ResetPasswordPage.tsx:27-50` pakai `setTimeout` 500ms, langsung ke step reset tanpa token/email. Tidak ada kirim email, tidak ada expiry, tidak ada validasi kepemilikan. | `frontend/src/pages/ResetPasswordPage.tsx:19-51` | Alur recovery tidak bisa dipakai acuan backend. Risiko ditiru sebagai pola real. |
| L5 | Admin recovery hanya audit log. `api.sendPasswordRecovery()` mock hanya `logAdmin + return message`. Backend tidak punya endpoint recovery sama sekali. | `frontend/src/lib/api-client.ts:2213-2220`, `backend/src/modules/admin/admin.routes.ts` (tidak ada route recovery), `backend/src/modules/auth/*` (tidak ada forgot/reset) | Tombol `Reset Password` di `AdminUsersPage.tsx:139-147` memberi kesan email terkirim. |
| L6 | Admin hapus user mock vs real mismatch. Mock: anonimisasi via `profile-overrides` + cek order aktif. Real: `DELETE /admin/users/:id` dipanggil `api-client.ts:2223` tapi backend tidak punya route tersebut (hanya `PATCH /users/:id/status`). | `frontend/src/lib/api-client.ts:2221-2254`, `backend/src/modules/admin/admin.routes.ts:40-59` | Mode real (`VITE_USE_MOCK=false`) akan 404 saat hapus user. |
| L7 | Persistensi Flutter rapuh. `_extras` hanya simpan email CSV (`mock_auth.dart:180`), `ensureLoaded` parsing JSON pakai regex, `loginAs` abaikan override, `attachStore` paksa `role: merchant` (hilangkan kasus admin). | `flutter/lib/core/auth/mock_auth.dart:48-90,146-186,198-204,232-238` | Reload hilangkan user baru/override/hasStore. Sudah dicatat parsial di `implementation-audit.md` C5 tapi belum tuntas. |
| L8 | Duplikat email beda casing. `findByEmail` lower-case tapi simpan `email.trim()` original. `user-local-*` bisa duplikat `Budi@kampus.ac.id` vs `budi@kampus.ac.id`. | `frontend/src/lib/mock-auth.ts:101-116,128-131` | Akun ganda untuk identitas sama. |
| L9 | Token lama tidak dibersihkan saat mock login. `loginWithEmail/register/loginAs` di web tidak panggil `clearTokens()`; token real sebelumnya bisa nyangkut saat bolak-balik mock/real. Flutter `logout` clear tapi `loginWithEmail` tidak clear. | `frontend/src/lib/mock-auth.ts:119-160`, `flutter/lib/core/auth/mock_auth.dart:163-186` | Potensi JWT basi dipakai interceptor Axios/Dio. |

## 3. Kontradiksi dokumen (wajib diluruskan)

| # | Dokumen basi | Seharusnya (acuan M14–M18) |
|---|---|---|
| D13 | `docs/product.md:13-14` masih `Backend ditunda: Bun+Express+Drizzle+Supabase`, `Auth: Supabase Auth (email+Google)`. | Backend sudah ada (Bun+Elysia+Prisma+MySQL, Native JWT, M15–M18 selesai). Supabase tidak dipakai. |
| D14 | `README.md:16,44-45` masih `Backend Express+Drizzle+Supabase deferred stub`, tabel stack sebut `supabase_flutter`. | Sesuaikan: backend Elysia+Prisma+MySQL aktif; `supabase_flutter` di `flutter/pubspec.yaml:16` sisa dependensi tak terpakai — hapus saat M berikutnya. |
| D15 | `docs/roles-flows.md:79` alur `Supabase email/Google → Bearer`. | Alur real: `Native JWT (access 15m + refresh 30d, rotation + reuse detection)` sesuai `auth-security-spec.md`. |
| D16 | `docs/acceptance-roadmap.md:28` kolom backend `Supabase` untuk auth. | Ganti `Native JWT (M16), Google = target M19`. |
| D17 | `frontend/.env.example:2-3` masih `VITE_SUPABASE_URL/KEY dummy`. | Hapus saat implementasi; jangan tambah secret baru ke `VITE_*` (`AGENTS.md` §6). |
| D18 | `SOUQNA_MVP.md` § Supabase (baseline terkunci, jangan diubah). | Pertahankan sebagai baseline; yang diubah hanya docs M14+ dan README. |

## 4. Rancangan (diusulkan, belum diimplementasi)

Prinsip: mock-first, snake_case, `delay`, guard ownership di `api-client`, tanpa secret di klien, parity web↔Flutter, label Indonesia.

### 4.1 Keputusan: tolak Supabase, pakai Google ID-token via backend native

- Alasan: M14–M18 sudah Native JWT + MySQL. Menambah Supabase = dua sumber kebenaran, langgar `product.md` prinsip "backend sumber kebenaran".
- Flow: klien Google Sign-In (web: GIS `accounts.id`; Flutter: `google_sign_in`) → dapat `id_token` → `POST /auth/google { id_token }` → backend verifikasi `aud/client_id` + `exp/iss` via Google certs → cari/linking `users.email` → buat user + profile (full_name/avatar dari Google, `email_verified=true`) → tolak bila `is_active=false` → terbitkan pasangan JWT seperti login biasa + audit `google_login`.
- Tidak ada password untuk akun Google-only (`passwordHash` = random Argon2id, login password ditolak dengan pesan "gunakan Google").
- Linking: email sama + belum ada `google_sub` → tautkan `google_sub` (1 Google = 1 user). `google_sub` unik, email tetap unik lower-case.

### 4.2 Endpoint backend (target M19, belum ada sekarang)

```
POST /api/v1/auth/google            { id_token } -> { access_token, refresh_token, user, profile }
POST /api/v1/auth/forgot-password   { email } -> 200 generik (anti user-enumeration), rate-limit 5/jam/ip
POST /api/v1/auth/reset-password    { token, new_password } -> sukses + revoke semua refresh_tokens
```

- Recovery: tabel `password_reset_tokens { id, user_id, token_hash(SHA-256), expires_at 1 jam, used_at }`, kirim link via SMTP kampus (URL web `/reset-password?token=...`, Flutter deep-link). Token sekali pakai, generic response agar tidak bocor enumerasi.
- Delete user (admin): `DELETE /admin/users/:id` — tolak bila ada order aktif, nonaktifkan toko/produk, anonimisasi profile, revoke token. Ini yang sekarang 404 (L6).
- `PUT /me/password` sudah ada (`me.routes.ts:47-64`), pertahankan + tambah revoke (sudah ada di service).

### 4.3 Perubahan data (Prisma, target saja)

- `User`: tambah `google_sub String? @unique`, `email_verified Boolean @default(false)`.
- Baru: `PasswordResetToken` seperti §4.2.
- `AdminAuditLog`: tambah aksi `google_login`, `send_password_recovery`, `reset_password`, `delete_user`.

### 4.4 Perubahan klien (saat M19 dieksekusi)

- Web `LoginPage`: tombol Google jadi flow real bila `VITE_GOOGLE_CLIENT_ID` ada; bila tidak, tampilkan badge `Segera` + disabled + tooltip, bukan pesan "pemeliharaan". Pisahkan `handleGoogleSuccess(id_token)` → `api.loginWithGoogle(id_token)`.
- Flutter `login_screen`: sama, pakai `google_sign_in`, kirim `idToken` ke `ApiClient.loginWithGoogle`.
- `api-client` (web+flutter): tambah `loginWithGoogle()`, `forgotPassword()`, `resetPassword()` dengan envelope + pesan Indonesia. Mock branch: simulasi linking + expiry tanpa kirim email.
- `ResetPasswordPage` (web) + layar Flutter: baca `?token=`, validasi `min 6`, panggil reset real; request-link panggil forgot real.
- Hapus `VITE_SUPABASE_*` + `supabase_flutter` bila tidak dipakai; pastikan `rel="noreferrer noopener"` untuk link Google eksternal.

### 4.5 Keamanan & edge

- Verifikasi `aud == GOOGLE_CLIENT_ID`, `iss ∈ accounts.google.com`, `exp` valid; tolak token >5 menit skew.
- Rate-limit login/google/forgot; lockout ringan per email+IP.
- `loginWithEmail` mock ke depan: opsional validasi password dummy `password123` agar konsisten, atau beri label `Demo tanpa password` — jangan diam-diam terima apa saja (L1).
- Normalisasi email lower-case di semua tulis/baca (L8). Bersihkan token saat ganti sesi (L9).

## 5. Checklist eksekusi M19 (Selesai 2026-11-14)

- [x] Migrasi Prisma + seed kolom baru, tanpa hapus data (`google_sub`, `email_verified`, tabel `password_reset_tokens`).
- [x] Implementasi endpoint + test Bun (`auth.api.test.ts` & `admin.api.test.ts`: google baru, google linking, forgot generik, reset sekali pakai, delete tolak order aktif).
- [x] Web + Flutter: flow Google, forgot/reset real & mock, hapus dummy maintenance diganti badge Segera non-klik.
- [x] Hapus `supabase_flutter` + env Supabase dummy; update `docs/*`, `README.md`, `TODO.md`. (Selesai 2026-11-14.)
- [x] Verifikasi: `cd backend && bun run verify` (69 tests pass), `cd frontend && bun run verify` (59 tests pass), `./scripts/demo-e2e.sh` lulus 100%.

## 6. Verifikasi audit ini

```sh
rg -n "google|Supabase|supabase" frontend/src/pages/LoginPage.tsx flutter/lib/features/auth/screens/login_screen.dart backend/src/modules/auth docs/product.md README.md
rg -n "sendPasswordRecovery|deleteAdminUser|forgot|reset" frontend/src/lib/api-client.ts backend/src/modules/admin backend/src/modules/auth
./scripts/demo-e2e.sh
```

Rujukan: `docs/auth-security-spec.md`, `docs/api-contract.md`, `docs/implementation-audit.md` §8, `TODO.md` backlog auth.
