# 4. Struktur Repo

> Disarikan dari §7. `frontend/` dan `flutter/` dual-mode mock/real (mock
> default); `backend/` Bun + Elysia + Prisma + MySQL aktif M16–M18; `db/`
> hanya pointer ke `backend/prisma`. Struktur di bawah dibagi menjadi
> **aktual** dan **target refactor** agar dokumen tidak mengklaim file yang
> belum ada.

## 4.1 Struktur root aktual

```text
SOUQNA/
├── api-spec/        # Single Source of Truth kontrak API (OpenAPI 3.1 + Bruno + validator)
├── frontend/        # React + Vite + Router + Zustand + Axios (Bun) — dual mock/real
├── flutter/         # Flutter Android — dual mock/real (belum direfactor ke modular)
├── backend/         # Bun + Elysia + Prisma + MySQL (aktif M16–M18)
├── db/              # pointer MySQL/Prisma (lihat backend/prisma)
├── docs/
│   ├── proposal/    # dokumen proposal lama
│   ├── *.md         # modularisasi MVP + design system + audit
│   ├── ERD.md       # ERD final
│   └── openapi.yaml # mirror openapi dari api-spec/openapi.yaml
├── scripts/
│   └── demo-e2e.sh  # cek parity/build
├── SOUQNA_MVP.md    # baseline terkunci (jangan hapus)
├── TODO.md          # checklist aktif
├── AGENTS.md        # aturan agen global
├── README.md
└── .gitignore
```

Jangan buat `apps/` atau `infra/` baru. Pengganti lama: `apps/web→frontend/`,
`apps/api→backend/+db/`, `apps/mobile→flutter/`,
`infra/scripts→backend/src/scripts/ atau db/seed/`.

## 4.2 `frontend/src/` aktual

> Sudah dimodularisasi pada fase refactor web (design tokens, UI primitives,
> service layer Axios + adapter mock, Zustand stores, serta `pages/` terkelompok per peran).

```text
App.tsx
main.tsx
components/
├── common/                  # ErrorBoundary, SafeImage, StatusBadges
└── ui/                      # Button, Input, Select, Card, Modal, DataTable, ToastViewport, dll.
features/                    # komponen domain & helpers per fitur
├── auth/, cart/, catalog/, chat/, checkout/, merchant/, orders/, profile/
layouts/                     # AppShell, Header, Footer, MobileBottomNav + Public/Auth/Account/Merchant/Admin
mocks/
├── *.json                   # categories, stores, products, users, vouchers, extras
└── adapter/                 # mock-auth, mock-db, *.adapter.ts (terisolasi dari UI)
pages/
├── public/, auth/, buyer/, merchant/, admin/
routes/
├── router.tsx               # semua route (termasuk lazy chunks merchant/admin)
└── guards.tsx               # RequireAuth/RequireMerchant/RequireAdmin
services/
├── http/                    # axios-instance, api-error, env, token-storage
├── mappers/                 # mapper snake_case <-> API responses
└── *.service.ts             # auth, catalog, cart, checkout, orders, merchant, admin, reviews, chat, upload, wishlist
stores/                      # Zustand (useAuthStore, useCartStore, useWishlistStore, useCheckoutStore, useChatStore, useUIStore)
styles/                      # tokens.css, base.css, components.css, layouts.css, index.css
tests/                       # unit tests (*.test.ts) + integration/
types/                       # auth, catalog, order, social, admin, api, index (snake_case)
utils/                       # format, pricing, storage
```

Jangan memindahkan semua file sekaligus. Refactor hanya jika memberi manfaat
nyata; struktur flat saat ini masih sah.

## 4.4 `flutter/lib/` aktual

```text
main.dart
app/
├── app.dart                  # MaterialApp + theme
└── bottom_nav.dart           # navigasi 5 tab
core/
├── api/api_client.dart
├── auth/mock_auth.dart
├── models/app_models.dart    # model + fromJson()
└── utils/money.dart, date_id.dart
features/
├── auth/screens/
├── catalog/screens/
├── cart/screens/
├── orders/screens/
├── merchant/screens/
├── wishlist/screens/
├── splash/screens/
└── chat/screens/
shared/widgets/product_card.dart
```

Seed data dummy Flutter berada di `flutter/assets/mocks/*.json` (dimuat via `rootBundle` di `api_client.dart`).

## 4.5 `flutter/lib/` target M11

```text
shared/
├── theme/app_theme.dart      # ColorScheme + ThemeData UNIDA
└── widgets/                  # AppButton, AppCard, StatusBadge, EmptyState, dll.
```

## 4.6 `backend/` dan `db/` (aktif M16–M23)

```text
backend/                     # Bun + Elysia.js + Prisma + Better Auth, /api/v1
├── prisma/
│   ├── schema.prisma        # users/sessions/accounts/verifications + model bisnis SOUQNA
│   ├── migrations/
│   ├── seed.ts
│   ├── seed-admin.ts
│   └── seed-demo.ts
├── src/
│   ├── config/              # db.ts, env.ts (fail-fast config)
│   ├── lib/                 # auth.ts (Better Auth), errors.ts, logger.ts
│   ├── middlewares/         # auth.middleware.ts, error.middleware.ts
│   ├── modules/             # users, upload, catalog, cart, checkout, orders, merchant, wishlist, reviews, chat, admin
│   ├── services/storage/    # Dual-driver LocalDisk & S3
│   └── utils/               # response.ts, slug.ts
└── tests/                   # unit/ & integration/ + helpers/
db/                          # README pointer MySQL/Prisma (lihat backend/prisma)
```

Backend/DB/Auth real aktif (Better Auth + MySQL 8.0) dengan pola modular
`routes -> schema -> service -> repository` dan kontrak terpusat di `api-spec/`.
