# Struktur Repositori — SOUQNA

Struktur direktori aktual repositori (jangan membuat folder `apps/` atau `infra/` baru).

```text
SOUQNA/
├── AGENTS.md                        # Aturan agen global repo
├── README.md                        # Ringkasan proyek, stack, dan jalan cepat
├── SOUQNA_MVP.md                    # Baseline terkunci (jangan diubah/dihapus)
├── TODO.md                          # Status milestone & gap terbuka aktif
├── docker-compose.yml               # Production home server (GHCR, FE :100, BE :110, MySQL internal)
├── docker-compose.mysql.yml         # MySQL 8.0 container dev lokal (default port 3307)
├── .env.prod.example                # Template env produksi untuk docker-compose.yml
├── docker/mysql/init/01-init.sql    # Inisialisasi charset utf8mb4 & grant DB
├── scripts/demo-e2e.sh              # Script cek parity mock, guard import, spec, & build web
├── .github/workflows/ci.yml         # CI/CD GitHub Actions (2 job: test coverage, build+push GHCR)
├── db/
│   └── README.md                    # Pointer & dokumentasi DB MySQL/Prisma
├── api-spec/
│   ├── README.md                    # Panduan OpenAPI & Bruno OpenCollection YAML
│   ├── openapi.yaml                 # Bundled OpenAPI 3.1.0 (71 endpoint)
│   ├── src/                         # Sumber modular OpenAPI (base, schemas, paths)
│   ├── bruno/                       # Koleksi Bruno OpenCollection (73 request .yml)
│   ├── standards/                   # response-envelope, auth-jwt-lifecycle, business-rules-cod
│   ├── audit/contract-sync-audit.md # Catatan sinkronisasi kontrak vs backend
│   └── scripts/                     # bundle-openapi.ts, generate-bruno.ts, validate.ts
├── docs/
│   ├── README.md                    # Index dokumen aktif & arsip
│   ├── archive/                     # Dokumen historis (pra-M20 / snapshot M12)
│   └── *.md, openapi.yaml           # Spesifikasi teknis aktif & mirror OpenAPI
├── frontend/
│   ├── README.md
│   ├── AGENTS.md
│   ├── .env.example
│   ├── public/images/               # 24 foto produk (.jpg) + 6 avatar civitas (.svg) + logo
│   └── src/
│       ├── components/
│       │   ├── common/              # ErrorBoundary, ImageUploadField, SafeImage, StatusBadges
│       │   └── ui/                  # Avatar, Button, HeroBannerCarousel, Input, Modal, DataTable, dll.
│       ├── features/                # auth, cart, catalog, chat, checkout, merchant, orders, profile
│       ├── layouts/                 # AppShell, Header, Footer, MobileBottomNav, role layouts
│       ├── mocks/                   # categories, stores, products, users, vouchers, extras (.json) + adapter/
│       ├── pages/                   # public, auth, buyer, merchant, admin (8 halaman)
│       ├── routes/                  # router.tsx (/categories -> /search), guards.tsx
│       ├── services/                # http/, mappers/, *.service.ts (10 service domain)
│       ├── stores/                  # Zustand stores (auth, cart, checkout, chat, wishlist, ui)
│       ├── styles/                  # tokens.css, base.css, components.css, layouts.css, index.css
│       ├── tests/                   # 13 file unit test (66 test) + integration/
│       ├── types/                   # Tipe domain snake_case
│       └── utils/                   # format.ts, image-compressor.ts, pricing.ts, storage.ts
├── backend/
│   ├── README.md
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma            # Model Better Auth + domain marketplace MySQL 8.0
│   │   ├── migrations/              # Migrasi SQL formal
│   │   ├── seed.ts                  # Seed admin dari .env (--reset opsional)
│   │   ├── seed-admin.ts            # Upsert admin + clearAllTables
│   │   └── seed-demo.ts             # Seed demo lengkap + upload aset ke S3
│   ├── src/
│   │   ├── app.ts                   # Instance Elysia, plugin, mount routes, /health, /swagger
│   │   ├── index.ts                 # HTTP listener + auto-purge chat 7 hari
│   │   ├── config/                  # env.ts, db.ts
│   │   ├── lib/                     # auth.ts (Better Auth), errors.ts, logger.ts
│   │   ├── middlewares/             # auth.middleware.ts, error.middleware.ts
│   │   ├── services/storage/        # storage.interface.ts, s3.driver.ts, index.ts (S3-only)
│   │   ├── utils/                   # response.ts, slug.ts
│   │   └── modules/                 # admin, cart, catalog, chat, checkout, merchant,
│   │                                # mobile, orders, reviews, upload, users, wishlist
│   └── tests/                       # helpers/auth.ts, unit/ (5 file), integration/ (10 file)
└── flutter/
    ├── README.md
    ├── AGENTS.md
    ├── .env.example
    ├── android/                     # Konfigurasi Android + cleartext khusus debug/profile (tanpa NDK)
    ├── web/                         # Entrypoint Flutter Web
    ├── assets/
    │   ├── fonts/                   # Plus Jakarta Sans (OFL)
    │   ├── images/avatars/          # 6 avatar civitas (.png)
    │   ├── images/products/         # 24 foto produk (.jpg, mirror frontend/public/images/products)
    │   └── mocks/                   # Mirror JSON dari frontend/src/mocks/*.json
    ├── lib/
    │   ├── main.dart
    │   ├── app/                     # app.dart, bottom_nav.dart
    │   ├── core/
    │   │   ├── api/api_client.dart  # Facade tipis ke 9 service
    │   │   ├── auth/mock_auth.dart  # Sesi + TokenStorage + persistensi override profil
    │   │   ├── config/app_config.dart
    │   │   ├── mappers/             # auth_mapper.dart, order_mapper.dart
    │   │   ├── mocks/mock_store.dart
    │   │   ├── models/app_models.dart
    │   │   ├── network/             # api_exception, dio_client, token_storage, dio_adapter_*
    │   │   ├── services/            # admin, auth, cart, catalog, checkout, merchant, orders, social, upload
    │   │   ├── state/app_state.dart # CartState, WishlistState, ChatState
    │   │   └── utils/               # chat_helpers, date_id, image_compressor, money, rating
    │   ├── features/                # auth, cart, catalog, chat, merchant, orders, splash, wishlist
    │   └── shared/
    │       ├── theme/app_theme.dart
    │       └── widgets/             # 14 widget reusable (termasuk image_upload_field.dart)
    └── test/                        # 6 file test (30 test)
```
