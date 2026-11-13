# Spesifikasi Autentikasi & Keamanan — SOUQNA Backend

> Dokumen spesifikasi mekanisme autentikasi pengguna, manajemen token JWT, hashing kata sandi Argon2id, otorisasi berbasis peran (RBAC), dan perlindungan kepemilikan data (Ownership Guards) pada framework Elysia.js.

---

## 1. Arsitektur Autentikasi Mandiri (Native JWT + MySQL)

Sistem autentikasi SOUQNA berjalan mandiri tanpa ketergantungan pihak ketiga (seperti Firebase atau Supabase). Seluruh kredensial dan sesi dikelola di MySQL melalui Prisma ORM.

```mermaid
sequenceDiagram
    autonumber
    actor Client as Web / Flutter Client
    participant API as Elysia Backend (/api/v1)
    participant Hash as Bun.password (Argon2id)
    participant DB as MySQL (Prisma)

    %% Flow Registrasi / Login
    Note over Client,DB: Alur Login Pengguna
    Client->>API: POST /auth/login { email, password }
    API->>DB: Cari User by Email
    DB-->>API: Data User (password_hash)
    API->>Hash: Bun.password.verify(password, password_hash)
    Hash-->>API: Valid (True)
    API->>API: Generate Access Token (15m) & Refresh Token (30d)
    API->>DB: Simpan HASH Refresh Token di tabel refresh_tokens
    API-->>Client: 200 OK { access_token, refresh_token, user, profile }

    %% Flow Akses Terproteksi
    Note over Client,DB: Akses Endpoint Terproteksi
    Client->>API: GET /orders [Authorization: Bearer <access_token>]
    API->>API: Verifikasi JWT Signature & Expiry
    API->>DB: Query Order WHERE buyer_id = jwt.sub
    DB-->>API: List Order
    API-->>Client: 200 OK { data: [...] }

    %% Flow Refresh Token
    Note over Client,DB: Rotasi Refresh Token
    Client->>API: POST /auth/refresh { refresh_token }
    API->>DB: Verifikasi Token Hash & Expiry
    API->>DB: Revoke Old Token (revoked_at = NOW())
    API->>API: Generate New Token Pair
    API->>DB: Simpan HASH Refresh Token Baru
    API-->>Client: 200 OK { access_token, refresh_token }
```

---

## 2. Hashing Kata Sandi: Native Argon2id

Pengamanan kata sandi menggunakan fungsi native runtime **Bun** (`Bun.password`), algoritma **Argon2id** (pemenang Password Hashing Competition):
- Tahan terhadap serangan brute-force berbasis GPU dan ASIC memory attacks.
- Nol dependensi library C++/Python eksternal (mengeliminasi masalah instalasi `node-gyp`).

```typescript
// Registrasi / Ganti Password
const passwordHash = await Bun.password.hash(plainPassword, {
  algorithm: "argon2id",
  memoryCost: 65536, // 64 MB
  timeCost: 3,
});

// Verifikasi saat Login
const isPasswordValid = await Bun.password.verify(plainPassword, user.passwordHash);
```

---

## 3. Spesifikasi Token JWT

### 3.1 Access Token (Masa Berlaku Pendek)
- **Masa Berlaku**: 15 Menit (dapat diatur via `JWT_ACCESS_EXPIRES_IN=15m`).
- **Tujuan**: Diikutsertakan pada setiap permintaan HTTP di header `Authorization: Bearer <token>`.
- **Payload Claims**:
  ```json
  {
    "sub": "c4a1b2c3-d4e5-4f6a-8b9c-0d1e2f3a4b5c",
    "email": "budi@unida.gontor.ac.id",
    "roles": ["ADMIN"], 
    "has_store": true,
    "store_id": "store-01-uuid",
    "iat": 1731513600,
    "exp": 1731514500
  }
  ```

### 3.2 Refresh Token & Token Rotation (Masa Berlaku Panjang)
- **Masa Berlaku**: 30 Hari (`JWT_REFRESH_EXPIRES_IN=30d`).
- **Penyimpanan**: Disimpan di database dalam bentuk **SHA-256 Hash** pada tabel `refresh_tokens`. Klien menyimpan token mentah di Secure Storage (Flutter) atau Storage Web.
- **Deteksi Serangan Pembajakan Token (Reuse Detection)**:
  - Jika refresh token yang sudah berstatus `revoked_at != null` digunakan kembali untuk meminta token baru, sistem mendeteksi potensi pembajakan sesi.
  - Sistem secara otomatis mencabut **seluruh** refresh token milik `user_id` tersebut demi keamanan akun.

---

## 4. Otorisasi & Guard Middleware Elysia.js

Sistem otorisasi diimplementasikan menggunakan Elysia Macro & Plugin:

### 4.1 Macro Autentikasi (`isAuthenticated`)
- Memvalidasi bearer token dari header request.
- Menyuntikkan entitas `user` ke dalam context controller.
- Jika token kadaluarsa atau tidak valid, mengembalikan respon `401 Unauthorized`.

### 4.2 Guard Role Admin (`isAdmin`)
- Memeriksa apakah `user.roles` memuat `RoleType.ADMIN`.
- Menolak akses dengan respon `403 Forbidden` jika pengguna bukan administrator kampus.

### 4.3 Guard Merchant (`isMerchant`)
- Memeriksa apakah pengguna memiliki gerai toko aktif (`Store.owner_id == user.id && Store.status == 'ACTIVE'`).
- Menginjeksi `store` ke context request untuk menghindari query duplikat.

### 4.4 Data Ownership Guard (Anti IDOR)
Backend mewajibkan verifikasi kepemilikan objek pada seluruh aksi kritis:
- **Keranjang Belanja**: Query item keranjang selalu terikat `WHERE user_id = ctx.user.id`.
- **Pesanan Pembeli**: Detail pesanan hanya dapat diakses jika `order.buyer_id === ctx.user.id` atau oleh pemilik toko terkait (`order.store.owner_id === ctx.user.id`) atau Admin.
- **Produk Toko**: Pembaruan produk/varian hanya diizinkan jika `product.store.owner_id === ctx.user.id`.

---

## 5. Konfigurasi Variabel Lingkungan Keamanan (`.env`)

```env
# ==============================================================================
# KEAMANAN & AUTENTIKASI JWT
# ==============================================================================
JWT_SECRET=super_secret_souqna_unida_key_min_32_characters_long
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=30d

# Konfigurasi CORS Origin (Pisahkan dengan koma jika multi-domain)
CORS_ORIGIN=http://localhost:5173,http://localhost:3000,https://souqna.unida.ac.id
```
