# frontend/ — SOUQNA Web App

Aplikasi web marketplace kampus SOUQNA berbasis **React 19 + Vite 8 + React Router 7 + TypeScript + Zustand + Axios** dengan runtime **Bun**.

## 1. Fitur Utama

- **Dual-Mode (`VITE_USE_MOCK`)**: berjalan offline memakai adapter mock terisolasi (`src/mocks/adapter/`) atau terhubung ke backend Elysia + Better Auth nyata (`VITE_USE_MOCK=false`).
- **Tema Biru UNIDA Gontor**: token CSS terpusat di `src/styles/tokens.css`, navbar underline emas tanpa pill, status teks murni berwarna tanpa kotak, kartu bersih tanpa garis aksen samping/atas, hero slider `translate3d`, dan layout responsif mobile/tablet/desktop.
- **Kompresi WebP Client-Side**: `src/utils/image-compressor.ts` (API browser `createImageBitmap` + `canvas.toBlob`, zero extra dependency) & `src/components/common/ImageUploadField.tsx` untuk logo toko, foto produk, dan foto profil kustom langsung ke S3.
- **Alur Lengkap Multi-Role**: katalog publik, pencarian + filter harga/rating/metode, detail produk/toko (dengan logo toko), keranjang per-user, checkout split multi-toko COD, tracking order 4 tahap, chat mengambang, panel merchant, dan 8 halaman panel admin.

## 2. Setup & Perintah

```sh
cd frontend
bun install
cp .env.example .env
```

Variabel di `frontend/.env` (hanya konfigurasi publik klien — dilarang menaruh secret):
- `VITE_API_BASE_URL` (default `http://localhost:3000/api/v1`)
- `VITE_USE_MOCK` (`true` untuk demo offline, `false` untuk backend nyata)
- `VITE_GOOGLE_CLIENT_ID` (opsional, Web Client ID publik)

```sh
bun run dev              # http://localhost:5173
bun run lint             # oxlint --deny-warnings src
bun run typecheck        # tsc --noEmit
bun run test             # bun test src/tests/*.test.ts (66 unit tests)
bun run build            # Vite production build -> dist/
bun run verify           # lint + typecheck + test + build
bun run test:integration # Integration test ke backend nyata (manual)
```

## 3. Struktur Direktori (`src/`)

```text
frontend/src/
├── components/
│   ├── common/          # ErrorBoundary, ImageUploadField, SafeImage, StatusBadges
│   └── ui/              # Primitives (Avatar, Button, HeroBannerCarousel, Input, Modal, dll.)
├── features/            # Domain modules (auth, cart, catalog, chat, checkout, merchant, orders, profile)
├── layouts/             # AppShell, Header, Footer, MobileBottomNav + role layouts
├── mocks/               # Seed JSON (*.json) & adapter simulasi (adapter/*.adapter.ts)
├── pages/               # public, auth, buyer, merchant, admin (merchant/admin lazy-loaded)
├── routes/              # router.tsx (/categories -> redirect /search), guards.tsx
├── services/            # Layer API modular (http/, mappers/, *.service.ts)
├── stores/              # Zustand stores (auth, cart, checkout, chat, wishlist, ui)
├── styles/              # tokens.css, base.css, components.css, layouts.css, index.css
├── tests/               # Unit tests (13 file) + integration/
├── types/               # Tipe domain snake_case
└── utils/               # format.ts, image-compressor.ts, pricing.ts, storage.ts
```

## 4. Dokumen Acuan

- **Aturan agen frontend**: [AGENTS.md](AGENTS.md)
- **Arsitektur mock & dual-mode web**: [../docs/frontend-mock.md](../docs/frontend-mock.md)
- **Design System Biru UNIDA**: [../docs/design-system.md](../docs/design-system.md)
- **Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)
- **Kontrak API SSOT**: [../api-spec/README.md](../api-spec/README.md)
