# Strategi Mock & Dual-Mode Web

Web mendukung **dual-mode mock/real** lewat `VITE_USE_MOCK` (`true` sebagai default demo offline, `false` untuk memanggil backend `/api/v1` via Axios). Dokumen ini menjelaskan kondisi aktual setelah modularisasi layer API (`services/`), adapter mock terisolasi (`mocks/adapter/`), dan state management Zustand (`stores/`).

## 1. Lokasi dan tanggung jawab

```text
frontend/src/
├── mocks/
│   ├── categories.json      # 5 kategori
│   ├── stores.json          # 4 toko (3 active, 1 inactive)
│   ├── products.json        # 24 produk + 42 varian + 24 gambar produk (.jpg)
│   ├── users.json           # 3 akun demo preset (buyer, merchant, admin)
│   ├── vouchers.json        # voucher seed
│   ├── extras.json          # cart seed, checkout, order, order item, wishlist, chat, review, audit
│   └── adapter/             # adapter simulasi terisolasi dari kode UI/Axios
│       ├── mock-auth.ts     # sesi, login/register dummy, override profil, mode penjual
│       ├── mock-db.ts       # agregasi state localStorage (read/write + fallback)
│       └── *.adapter.ts     # auth, catalog, cart-checkout, orders, merchant, social, admin
├── services/
│   ├── http/                # axios-instance, api-error, env, token-storage
│   ├── mappers/             # mapper payload snake_case API <-> domain
│   └── *.service.ts         # auth, catalog, cart, checkout, orders, merchant, admin, reviews, chat, upload, wishlist
├── stores/                  # Zustand stores (useAuthStore, useCartStore, useWishlistStore, useCheckoutStore, useChatStore, useUIStore)
├── components/common/       # ErrorBoundary, ImageUploadField, SafeImage, StatusBadges
├── utils/                   # format.ts, image-compressor.ts, pricing.ts, storage.ts
└── types/                   # tipe modular snake_case (auth, catalog, order, social, admin, api, index)
```

Saat `VITE_USE_MOCK !== 'false'`, modul di `services/*.service.ts` mendelegasikan operasi ke `mocks/adapter/*.adapter.ts`. Saat `VITE_USE_MOCK=false`, service memanggil `axiosInstance` (`/api/v1`) dengan **Better Auth** cookie (`withCredentials: true`) dan rotasi Bearer header `set-auth-token`.

## 2. Aturan

- Komponen/page/feature/layout/route/store **dilarang** import `mocks/` langsung. Semua lewat `src/services/`.
- Bentuk field sama dengan `api-spec/` dan `docs/data-model.md` (`snake_case`).
- Harga/stok/total/voucher dihitung helper (`src/utils/pricing.ts` + logika adapter/backend), bukan input komponen.
- Gambar memakai `<SafeImage>` / `<Avatar>` dengan `onError` fallback `/placeholder.svg`.
- Mode penjual: `isSellerMode()` / `setSellerMode()` di `mock-auth.ts` disinkronkan lewat `useAuthStore`; `MerchantLayout` aktif saat `hasStore && sellerMode`.
- Simulasi latency di mock: `delay(...)` agar loading state terlihat.
- Voucher divalidasi: aktif, masa berlaku, minimum subtotal, dan batas pemakaian (`usage_limit`).
- Checkout: hitung ulang, kurangi stok, buat 1 checkout + N order per toko, kosongkan cart user aktif. Gagal validasi = tidak ada mutasi.
- Transisi order hanya legal sesuai `docs/roles-flows.md`; stok kembali sekali secara idempoten saat cancel/reject.
- Chat: pesan lebih dari 7 hari disembunyikan pada adapter mock; thread tetap ada.

## 3. localStorage & Storage Keys

Key berprefix `souqna:`. Dibaca/ditulis aman via `src/utils/storage.ts` (try-catch + fallback in-memory map).

| Key | Isi |
|---|---|
| `souqna:session`, `souqna:auth-ui` | Snapshot sesi mock & persistensi state UI auth (`sellerMode`) |
| `souqna:access_token` | Token Bearer Better Auth (`set-auth-token`) saat mode backend real (`VITE_USE_MOCK=false`) |
| `souqna:extra-users`, `souqna:profile-overrides`, `souqna:mock-passwords`, `souqna:mock-reset-tokens` | Akun tambahan, override profil, kata sandi mock, token reset |
| `souqna:seller-mode` | Record `userId -> mode penjual aktif` |
| `souqna:cart:<userId>`, `souqna:cart:guest` | Cart aktif **terisolasi per user** (serta migrasi legacy `souqna:cart`) |
| `souqna:extra-stores`, `souqna:store-overrides` | Toko merchant baru/ubah |
| `souqna:extra-products`, `souqna:product-overrides` | Produk merchant baru/ubah |
| `souqna:stock-overrides`, `souqna:stock-returned` | Stok dinamis & flag idempotensi pengembalian stok |
| `souqna:extra-checkouts`, `souqna:extra-orders`, `souqna:extra-order-items` | Checkout & order baru |
| `souqna:order-overrides`, `souqna:extra-history` | Perubahan status order & riwayat status |
| `souqna:wishlist`, `souqna:wishlist-deleted` | Wishlist + tombstone |
| `souqna:extra-conversations`, `souqna:extra-messages`, `souqna:chat_read:<convId>:<userId>` | Thread chat, pesan, & status terbaca per user |
| `souqna:extra-reviews` | Ulasan baru |
| `souqna:extra-categories`, `souqna:category-overrides` | Kategori admin |
| `souqna:extra-vouchers`, `souqna:voucher-overrides` | Voucher admin & counter pemakaian |
| `souqna:extra-audit-logs` | Audit log admin |

## 4. Reset data demo

```js
// DevTools console di http://localhost:5173
Object.keys(localStorage)
  .filter((k) => k.startsWith('souqna:'))
  .forEach((k) => localStorage.removeItem(k));
location.reload();
```

## 5. Status scoping & batasan mock

- **Issue #11 scoping per-user selesai**: cart (`souqna:cart:<userId>`), order pembeli (`buyer_id`), wishlist, dan validasi kepemilikan `getOrder`/`getCheckout` sudah dipisah per akun di adapter mock dan disegarkan otomatis oleh `useAuthStore` + `RootApp` saat berganti akun.
- **Batasan mode mock**: login demo preset (`/login`) dan token reset mock hanya mensimulasikan sesi lokal; integrasi DB/Argon2id/**Better Auth**/S3 WebP penuh aktif saat `VITE_USE_MOCK=false` bersama `backend/`.
- **Kompresi WebP**: `uploadService.uploadMedia()` menerima `File` hasil `compressImageToWebp()` (`avatar`/`storeLogo` `512px <= 150 KB`, `product` `1200px <= 300 KB`); di mode mock mengembalikan `data:image/webp;base64,...`.

## 6. Verifikasi

```bash
bun run api-spec/scripts/validate.ts
cd frontend && bun run verify
./scripts/demo-e2e.sh
```
