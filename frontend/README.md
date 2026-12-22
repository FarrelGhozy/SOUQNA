[← Kembali ke README Root](../README.md)

# `frontend/` — SOUQNA Web App

<p>
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/TypeScript_7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React_Router_7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" alt="React Router 7">
  <img src="https://img.shields.io/badge/Zustand_5-443E38?style=for-the-badge" alt="Zustand 5">
  <img src="https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white" alt="Axios">
  <img src="https://img.shields.io/badge/Bun_1.5-000000?style=for-the-badge&logo=bun&logoColor=white" alt="Bun">
  <img src="https://img.shields.io/badge/Nginx-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx">
</p>

Aplikasi web marketplace kampus SOUQNA yang dikembangkan untuk mata kuliah **Web Lanjutan** (fokus utama pengembangan antarmuka web). Berbagi satu backend (`../backend/`) dan satu kontrak API (`../api-spec/`) yang sama dengan aplikasi mobile [`../flutter/`](../flutter/README.md).

---

## 1. Fitur Utama

- **Dual-Mode (`VITE_USE_MOCK`)**: berjalan offline memakai adapter mock terisolasi (`src/mocks/adapter/`) atau terhubung ke backend Elysia + Better Auth nyata (`VITE_USE_MOCK=false`).
- **Tema Biru UNIDA Gontor**: token CSS terpusat di `src/styles/tokens.css`, top bar minimalis (tombol tamu `Mulai`, konfirmasi logout Ya/Tidak di Profil), navbar underline emas tanpa pill, status teks murni berwarna tanpa kotak, kartu bersih tanpa garis aksen samping/atas, hero slider `translate3d`, dan layout responsif mobile/tablet/desktop.
- **Kompresi WebP Client-Side**: `src/utils/image-compressor.ts` (API browser `createImageBitmap` + `canvas.toBlob`, zero extra dependency) & `src/components/common/ImageUploadField.tsx` untuk logo toko, foto produk, dan foto profil kustom langsung ke S3 via backend.
- **Alur Lengkap Multi-Role**: katalog publik, pencarian + filter harga/rating/metode, detail produk/toko, keranjang per-user, checkout split multi-toko COD, tracking order 4 tahap, identitas pemesan & tautan `Chat WA` di panel merchant, floating chat pembeli/penjual, dan 8 halaman panel admin.
- **Auto-Recovery Chunk Deployment**: `ErrorBoundary` + `RouteErrorFallback` serta header `no-cache` di `nginx.conf` untuk menangani pembaruan bundle pasca-deploy.

---

## 2. Setup & Perintah

```sh
cd frontend
bun install
cp .env.example .env
```

Variabel di `frontend/.env` (hanya konfigurasi publik klien — dilarang menaruh secret):

| Variabel | Keterangan |
|---|---|
| `VITE_API_BASE_URL` | Base URL REST API (default `http://localhost:3000/api/v1`) |
| `VITE_USE_MOCK` | `true` untuk demo offline, `false` untuk backend nyata |
| `VITE_GOOGLE_CLIENT_ID` | Opsional, Web Client ID publik Google OAuth |

```sh
bun run dev              # Development server (http://localhost:5173)
bun run lint             # oxlint --deny-warnings src
bun run typecheck        # tsc --noEmit
bun run test             # bun test src/tests/*.test.ts (76 unit tests)
bun run build            # Vite production build -> dist/
bun run verify           # lint + typecheck + test + build
bun run test:integration # Integration test ke backend nyata (manual)
```

---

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
├── tests/               # Unit tests (15 file, 76 tests) + integration/
├── types/               # Tipe domain snake_case
└── utils/               # format.ts, image-compressor.ts, pricing.ts, storage.ts
```

---

## 4. Dokumen Acuan

- **Aturan agen frontend**: [AGENTS.md](AGENTS.md)
- **Arsitektur mock & dual-mode web**: [../docs/frontend-mock.md](../docs/frontend-mock.md)
- **Design System Biru UNIDA**: [../docs/design-system.md](../docs/design-system.md)
- **Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)
- **Kontrak API SSOT**: [../api-spec/README.md](../api-spec/README.md)
