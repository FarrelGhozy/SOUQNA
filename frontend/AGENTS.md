# frontend/AGENTS.md

## Stack

React 19 + Vite + React Router + TypeScript + Zustand + Axios + Oxlint. Runtime Bun.
Axios (`src/services/http/axios-instance.ts`) adalah transport HTTP real dengan mode
mock vs real via `VITE_USE_MOCK` (mock tetap default untuk demo).

## Perintah

```sh
bun install
bun run dev        # vite dev
bun run lint       # oxlint --deny-warnings src
bun run typecheck  # tsc --noEmit
bun run test       # bun test src/tests/*.test.ts
bun run verify     # lint + typecheck + test + vite build
```

## Struktur aktual

```text
src/
├── App.tsx
├── main.tsx
├── components/
│   ├── common/          # ErrorBoundary, ImageUploadField, SafeImage, StatusBadges
│   └── ui/              # Primitives reusable (Avatar, Button, HeroBannerCarousel, Input, Modal, DataTable, dll.)
├── features/            # Komponen & helper per domain (auth, cart, catalog, chat, checkout, merchant, orders, profile)
├── layouts/             # AppShell, Header, Footer, MobileBottomNav + Public/Auth/Account/Merchant/Admin
├── mocks/
│   ├── *.json           # categories, stores, products, users, vouchers, extras
│   └── adapter/         # mock-auth, mock-db, *.adapter.ts (terisolasi dari UI)
├── pages/
│   ├── public/          # Katalog publik, pencarian, detail produk/toko, 404
│   ├── auth/            # Login, register, reset password
│   ├── buyer/           # Keranjang, checkout, pesanan, profil, wishlist, chat, buka gerai
│   ├── merchant/        # Dashboard, toko, produk, pesanan gerai
│   └── admin/           # Dashboard, users, stores, categories, products, orders, vouchers, audit logs
├── routes/
│   ├── router.tsx       # Semua route (/categories -> redirect /search; merchant/admin lazy-loaded)
│   └── guards.tsx       # RequireAuth / RequireMerchant / RequireAdmin via useAuthStore
├── services/
│   ├── http/            # axios-instance, api-error, env, token-storage
│   ├── mappers/         # Mapper response snake_case API
│   └── *.service.ts     # Service domain sesuai api-spec/
├── stores/              # Zustand stores (useAuthStore, useCartStore, useWishlistStore, useCheckoutStore, useChatStore, useUIStore)
├── styles/              # tokens.css, base.css, components.css, layouts.css, index.css
├── tests/               # Unit tests + integration/
├── types/               # Tipe domain & API modular (snake_case)
└── utils/               # format.ts, image-compressor.ts, pricing.ts, storage.ts
```

## Aturan

- Route hanya di `src/routes/router.tsx`; `pages/` tanpa routing logic.
- Layout: `PublicLayout`, `AuthLayout`, `AccountLayout`, `MerchantLayout`, `AdminLayout` + `<Outlet/>`.
- Data: `src/mocks/` hanya boleh diakses dari `src/services/` dan `src/mocks/adapter/`.
  Dilarang import `mocks/` langsung dari `pages/`, `components/`, `features/`, `layouts/`, `routes/`, atau `stores/`.
- Auth & state global: dikelola lewat Zustand (`useAuthStore` + stores domain di `src/stores/`).
  Mode real memakai **Better Auth** (cookie `withCredentials: true` + Bearer `set-auth-token` di `souqna:access_token`), mode mock memakai `localStorage souqna:session`.
- Media & kompresi: seluruh unggahan logo toko, foto produk, dan foto profil kustom memakai
  `src/utils/image-compressor.ts` + `src/components/common/ImageUploadField.tsx` (konversi `image/webp`
  client-side lalu `uploadService.uploadMedia` ke S3 WebP-only). Tidak ada input URL teks manual.
- Format: `src/utils/format.ts` — `formatIDR`, `formatDateWIB`, `delay`. Semua harga IDR numerik.
- Gambar: `<SafeImage>` / `<Avatar>` (`picsum/seed`) dengan `onError` fallback ke `/placeholder.svg`.
- Env: `VITE_API_BASE_URL`, `VITE_USE_MOCK` (`true` default). Tanpa secret server di `VITE_*`.
- Cart/order wajib mengikuti aturan scoping per user (issue #11) di `mock-db` dan `useCartStore`.

## Tema & UI

- Token warna/tipografi/komponen: `../docs/design-system.md`.
- Implementasi: `src/styles/tokens.css` + CSS modular (`styles/`) + komponen di `src/components/ui/`.
- Palette: navy `#0B2A4A`, blue `#1E6091`, blue-hover `#164E77`, gold `#D4AF37`,
  bg `#F1F5F9`, text `#0F172A`.
- Jangan memakai gold untuk teks di atas putih atau teks putih di atas gold.
- Jangan taruh hex langsung di page/component; gunakan token/class CSS.
- Navbar aktif memakai teks emas + garis bawah `2px` tanpa pill; status berupa teks berwarna tanpa pill;
  ikon tanpa kotak pembungkus; kartu polos tanpa garis aksen warna samping/atas; `BenefitHighlights` disembunyikan di `<= 640px`.
- Feedback utama memakai toast/modal komponen (`useUIStore` / `ConfirmModal`), bukan `alert()`, `confirm()`, atau `prompt()`.
- Setiap halaman data wajib punya loading/empty/error/success state.
- Jangan ubah kontrak service (`src/services/*.service.ts`) atau field `snake_case` hanya demi tampilan.

## Standar Kode Bersih, Keterbacaan & Keamanan

- **Tidak berbelit-belit**: Tulis kode langsung, jelas, dan hindari abstraksi tidak perlu.
- **Human-readable**: Penamaan variabel dan fungsi deskriptif (bukan cryptic), mudah dipahami developer tim.
- **Aman**: Validasi input, try-catch pada JSON storage, guard kepemilikan di `services/` dan adapter, `rel="noreferrer noopener"` pada link eksternal, dan cleanup semua event listener di useEffect.
