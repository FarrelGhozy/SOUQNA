> **[ARSIP HISTORIS — PRA-M18]** Rencana migrasi awal ini telah selesai dan digantikan oleh arsitektur dual-mode modular (`frontend/src/services/*`, `flutter/lib/core/services/*`, Better Auth). Lihat [../architecture.md](../architecture.md), [../frontend-mock.md](../frontend-mock.md), dan [../flutter-mock.md](../flutter-mock.md).

# Rencana Integrasi Frontend & Backend (Migration Plan) — SOUQNA

> Dokumen strategi transisi dan migrasi bertahap antarmuka Web React (`frontend/src/lib/api-client.ts`) dan Mobile Flutter (`flutter/lib/core/api/api_client.dart`) dari mock simulasi lokal ke backend REST API Elysia.js.

---

## 1. Prinsip Zero-Breaking-Change

1. **Preservasi Interface & Signature**:
   - Seluruh fungsi di `api-client` (seperti `getProducts()`, `addToCart()`, `checkout()`, `login()`) wajib mempertahankan signature input dan return tipe data TypeScript / Dart yang sudah ada.
   - Komponen halaman (`pages/`, `screens/`) tidak boleh diubah logika tampilannya saat beralih ke backend nyata.
2. **Feature Flag Transport (`VITE_USE_MOCK`)**:
   - Menggunakan konfigurasi environment untuk mengatur perpindahan:
     - `VITE_USE_MOCK=true`: Berjalan menggunakan mock in-memory lokal (untuk dev cepat / offline demo).
     - `VITE_USE_MOCK=false`: Mengirimkan request HTTP nyata melalui Axios/Dio ke `VITE_API_BASE_URL`.
3. **Penyimpanan Token & Auto-Refresh**:
   - Web: Token disimpan di `localStorage` (atau cookie) terenkripsi.
   - Flutter: Token disimpan di `flutter_secure_storage`.
   - Interceptor otomatis menyisipkan `Authorization: Bearer <access_token>` dan menangani error `401 Unauthorized` dengan memanggil endpoint `/auth/refresh` di background sebelum me-retry request awal.

---

## 2. Diagram Alir Interceptor HTTP Klien

```mermaid
sequenceDiagram
    autonumber
    actor UI as Page / Screen Component
    participant Client as api-client (Axios / Dio)
    participant Interceptor as Auth Interceptor
    participant Backend as Elysia API (/api/v1)

    UI->>Client: getOrders()
    Client->>Interceptor: Request Outgoing
    Interceptor->>Interceptor: Ambil access_token dari Storage
    Interceptor->>Backend: GET /api/v1/orders [Bearer <access_token>]

    alt Token Valid (200 OK)
        Backend-->>Client: 200 OK { data: [...] }
        Client-->>UI: Return List<Order>
    else Token Kadaluarsa (401 Unauthorized)
        Backend-->>Interceptor: 401 Unauthorized
        Interceptor->>Backend: POST /api/v1/auth/refresh { refresh_token }
        alt Refresh Berhasil
            Backend-->>Interceptor: 200 OK { access_token_baru }
            Interceptor->>Interceptor: Simpan access_token_baru
            Interceptor->>Backend: Re-try: GET /api/v1/orders [Bearer <access_token_baru>]
            Backend-->>Client: 200 OK { data: [...] }
            Client-->>UI: Return List<Order>
        else Refresh Gagal / Sesi Berakhir
            Interceptor->>UI: Redirect ke /login & Bersihkan Sesi
        end
    end
```

---

## 3. Tahapan Pengerjaan Integrasi (Phased Integration)

```text
Fase 1: Fondasi Transport & Autentikasi
  ├── Setup baseURL Axios & Dio (/api/v1)
  ├── Implementasi HTTP Interceptor (Token Injection & Auto-Refresh)
  └── Integrasi auth: login, register, me, logout

Fase 2: Katalog Publik & Toko
  ├── GET /categories
  ├── GET /products (search, filter, pagination)
  └── GET /stores & /stores/:id

Fase 3: Keranjang Belanja & Checkout Multi-Toko
  ├── GET /cart, POST/PATCH/DELETE /cart/items
  ├── POST /checkout/preview (kalkulasi diskon voucher & ongkir)
  └── POST /checkout (pembuatan transaksi atomik multi-toko)

Fase 4: Manajemen Pesanan & Mode Toko
  ├── GET /orders & GET /orders/:id (pelacakan status COD 4 tahap)
  ├── Aksi pembeli: cancel order, confirm-received
  └── Aksi merchant: GET /merchant/orders, accept, ready, deliver

Fase 5: Fitur Pelengkap & Panel Admin
  ├── Wishlist & Review
  ├── Chat obrolan toko & auto-purge filter
  └── Panel Admin: moderasi toko, suspend produk, kupon voucher
```

---

## 4. Konfigurasi Environment Klien

### Web Frontend (`frontend/.env`)
```env
# URL server backend Elysia
VITE_API_BASE_URL=http://localhost:3000/api/v1

# Flag mode pengujian (set false untuk menggunakan backend nyata)
VITE_USE_MOCK=false
```

### Mobile Flutter (`flutter/.env` atau Environment Config)
```env
API_BASE_URL=http://10.0.2.2:3000/api/v1 # Android Emulator loopback
USE_MOCK=false
```
