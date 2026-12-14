# Autentikasi Native JWT, Rotasi Token & RBAC — SOUQNA

## 1. Mekanisme Token

- **Access Token**: Native JWT (`HS256`) berdurasi pendek, dikirim pada header `Authorization: Bearer <access_token>`.
- **Refresh Token**: String acak kriptografis berdurasi 30 hari, disimpan sebagai hash di tabel `refresh_tokens`.
- **Single-Flight Refresh & Reuse Detection**:
  - Klien (`frontend` Axios interceptor / `flutter` Dio `QueuedInterceptorsWrapper`) menahan request gagal `401`, memanggil `POST /auth/refresh` sekali dengan `{ refresh_token }`, menyimpan pasangan token baru, lalu mengulang request yang tertunda.
  - Setiap `POST /auth/refresh` mencabut (`revoked_at`) refresh token lama dan menerbitkan pasangan baru (token rotation).
  - Jika refresh token yang sudah dicabut digunakan kembali, server mencabut seluruh token aktif milik user tersebut dan menolak dengan `401 UNAUTHORIZED`.

## 2. Normalisasi Input & Verifikasi Kredensial

- Email selalu dinormalisasi `trim().toLowerCase()`.
- Password minimal 6 karakter dan di-hash dengan **Argon2id** (`Bun.password`).
- User nonaktif (`is_active = false`) ditolak saat login (`403 FORBIDDEN`) dan seluruh refresh token miliknya dicabut oleh admin.

## 3. Otorisasi & Anti-IDOR

- Middleware membaca user, status aktif, `roles`, dan status kepemilikan toko (`has_store = store.status === 'ACTIVE'`) langsung dari database (bukan sekadar mempercayai klaim JWT).
- Guard kepemilikan data wajib berlaku di server:
  - `cart`, `orders` pembeli -> `buyer_id = current_user.id`.
  - `orders/:id`, `checkouts/:id` -> hanya pembeli pemilik, pemilik toko terkait, atau `ADMIN`.
  - `merchant/*` -> wajib memiliki toko dengan `store.owner_id = current_user.id` dan `status = ACTIVE`.
  - `conversations/:id/*` -> hanya `buyer_id = current_user.id` atau `store.owner_id = current_user.id`.
  - `admin/*` -> wajib memiliki role `ADMIN`.
