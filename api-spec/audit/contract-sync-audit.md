# Audit Sinkronisasi Kontrak (`api-spec/` vs Backend, Frontend, Docs)

Dokumen ini merangkum ketidaksinkronan yang ditemukan saat konsolidasi `docs/openapi.yaml`, `docs/api-contract.md`, `backend/src/modules/*`, dan `frontend/src/lib/api-client.ts`.
Pada fase refactor frontend ini, `backend/` dan `flutter/` **tidak diubah**; temuan berstatus `Gap Backend` menjadi acuan perbaikan pada fase penyesuaian Backend & Mobile berikutnya.

## 1. Endpoint Lama di `docs/openapi.yaml` yang Dihapus / Diperbaiki

| Path Lama (`docs/openapi.yaml`) | Status di `backend/src/modules/*` | Tindak Lanjut di `api-spec/` |
|---|---|---|
| `POST /checkout/validate` | Tidak ada (aktual: `POST /checkout/preview`) | Diganti ke `POST /checkout/preview` |
| `POST /me/delete-request` | Tidak ada | Dihilangkan dari `openapi.yaml`; dicatat sebagai opsional UX masa depan |
| `POST /uploads/sign` | Tidak ada (aktual: multipart `POST /uploads`) | Diganti ke `POST /uploads` |
| `POST /admin/users/{id}/send-password-recovery` | Tidak ada (diganti alur `POST /auth/forgot-password`) | Dihilangkan dari `openapi.yaml` |
| `GET/POST/PATCH/DELETE /admin/categories*` | Belum ada di `admin.routes.ts` | Dicatat sebagai **Gap Backend** (lihat §3) |
| `POST /admin/products/{id}/hide` & `/publish` | Tidak ada (aktual: `PATCH /admin/products/{id}/status`) | Diganti ke `PATCH /admin/products/{id}/status` |
| `DELETE /admin/vouchers/{id}` | Tidak ada (aktual: `PATCH /admin/vouchers/{id}` dengan `is_active: false`) | Dihilangkan dari `openapi.yaml` |

## 2. Endpoint Aktif di `backend/` yang Kini Lengkap di `api-spec/`

- `POST /auth/google`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `PUT /me/password`
- `GET /stores`
- `GET /admin/dashboard`
- `PATCH /admin/users/{id}/status`
- `GET /admin/stores` dan `PATCH /admin/stores/{id}/status`
- `GET /admin/products` dan `PATCH /admin/products/{id}/status`

## 3. Gap Aktif antara `frontend/` vs `backend/` (Acuan Refactor Service & Fase Backend)

| Area | Kondisi Backend Aktual | Kondisi Frontend Aktual (`api-client.ts`) | Resolusi Fase Ini (Frontend) & Fase Berikutnya (Backend) |
|---|---|---|---|
| **Sort `GET /products`** | `catalog.service.ts` hanya memproses `price_asc`, `price_desc`, `rating`, selain itu fallback `createdAt: desc` | Mengirim `created_desc`, `name_asc`, `price_asc`, `price_desc` | Frontend mapper mengirim `latest \| price_asc \| price_desc \| rating`; dukung `name_asc` ditambahkan di fase Backend. |
| **Login/Register `profile`** | `auth.service.ts` return `{ access_token, refresh_token, user, profile }` | `mapUserFromBackend(data.data.user)` melewatkan `data.data.profile` | **Diperbaiki di `frontend/src/services/mappers/auth.mapper.ts`** (gabungkan `user` + `profile`). |
| **Admin Vouchers** | `admin.service.ts` return `snake_case` (`discount_type`, `discount_value`, `minimum_subtotal`, `starts_at`, `ends_at`, `is_active`) | `api-client.ts` membaca `camelCase` (`v.discountValue`, `v.isActive`) | **Diperbaiki di `frontend/src/services/mappers/admin.mapper.ts`**. |
| **Admin Audit Logs** | `admin.service.ts` return `{ id, admin_name, action, target_type, target_id, metadata, created_at }` | `api-client.ts` membaca `l.adminUserId`, `l.targetType`, `l.createdAt` | **Diperbaiki di `frontend/src/services/mappers/admin.mapper.ts`**. |
| **Admin Stores Filter** | `admin.routes.ts` menerima query `?status=...` | `api-client.ts` mengirim `?q=...` | Frontend `admin.service.ts` mendukung parameter `status` dan melakukan filter pencarian lokal bila `q` diberikan hingga backend mendukung `?q=`. |
| **Admin Categories CRUD** | `admin.routes.ts` belum menyediakan `/admin/categories` | `api-client.ts` memanggil `/admin/categories` saat real mode | `frontend/src/services/admin.service.ts` mendeteksi 404/belum tersedia dengan pesan informatif tanpa crash; implementasi `/admin/categories` masuk agenda fase Backend. |
| **Auth Middleware `roles` Fallback** | `auth.middleware.ts:47` memakai fallback `payload.roles` bila `liveRoles` kosong (W1 di `TODO.md`) | — | Perbaikan `auth.middleware.ts` dilakukan pada fase Backend berikutnya. |
| **Jumlah Kategori Seed** | `categories.json` berisi 5 kategori (`cat-01` s/d `cat-05`) | `m18_real_api_integration.test.ts` assert `>= 6` | Diselaraskan di test integrasi (`>= 5`). |
