# Standar Response Envelope & Penanganan Error — SOUQNA API v1

Semua endpoint bisnis SOUQNA di bawah prefix `/api/v1` wajib menggunakan format JSON `snake_case` dan membungkus payload dalam struktur envelope seragam (`backend/src/utils/response.ts`).
Terdapat dua pengecualian protokol terstandar:
1. `GET /health` di root server mengembalikan `{ status, app, runtime, framework, timestamp }`.
2. Endpoint autentikasi Better Auth di bawah `/api/v1/auth/*` mengikuti kontrak JSON native Better Auth (sukses berupa `{ token, user }` / `{ status: true }` / `{ success: true }`, serta error berbentuk `{ code, message }`, dengan header token sesi pada `set-auth-token`).

## 1. Response Sukses (Single Resource / Action)

HTTP `200 OK`:

```json
{
  "success": true,
  "message": "Operasi berhasil.",
  "data": {}
}
```

## 2. Response Sukses Paginated List

HTTP `200 OK` (mis. `GET /products`, `GET /stores/{id}/products`):

```json
{
  "success": true,
  "message": "Daftar produk berhasil dimuat.",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 12,
    "total_items": 33,
    "total_pages": 3
  }
}
```

## 3. Response Error (4xx / 5xx)

```json
{
  "success": false,
  "message": "Pesan kesalahan ramah pengguna dalam Bahasa Indonesia",
  "code": "VALIDATION_ERROR",
  "errors": [
    {
      "field": "email",
      "message": "Format email tidak valid"
    }
  ]
}
```

| HTTP Status | `code` | Keterangan |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Gagal validasi skema body/query/parameter |
| `400` | `BAD_REQUEST` | Pelanggaran aturan bisnis (status order tidak valid, toko nonaktif, dsb.) |
| `400` | `INSUFFICIENT_STOCK` | Stok varian tidak mencukupi saat preview/checkout |
| `400` | `INVALID_VOUCHER` | Voucher tidak aktif, kedaluwarsa, atau belum memenuhi minimum subtotal |
| `400` | `VOUCHER_LIMIT_EXCEEDED` | Kuota pemakaian voucher sudah habis saat transaksi atomik |
| `401` | `UNAUTHORIZED` | Token hilang, invalid, kedaluwarsa, atau reuse refresh token terdeteksi |
| `403` | `FORBIDDEN` | Akun dinonaktifkan, role tidak sesuai, atau melanggar kepemilikan data (anti-IDOR) |
| `404` | `NOT_FOUND` | Entitas atau rute tidak ditemukan |
| `409` | `CONFLICT` | Konflik keunikan data (mis. email registrasi sudah terdaftar) |
| `429` | `TOO_MANY_REQUESTS` | Rate limit terlampaui (mis. `POST /auth/forgot-password` max 5/jam per IP+email) |
| `500` | `INTERNAL_ERROR` | Kesalahan internal tak terduga pada server |
