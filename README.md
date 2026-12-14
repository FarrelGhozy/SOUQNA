# SOUQNA — Pasar Kita

Marketplace kampus + UMKM sekitar. COD saja, tanpa payment gateway.

Proyek ini adalah **demo mock-first** untuk tugas akhir Web & Android. Web dan
Flutter memakai data dummy yang sama; backend/DB/Auth real sengaja ditunda.
Fokus fase berikutnya adalah mematangkan UI/UX, correctness mock, dan quality
gate — bukan menambah fitur di luar MVP.

## Status

| Area | Status |
|---|---|
| Web React + Vite + React Router | **Dual-mode (Mock & Real API)** — modular, Zustand + Axios + UI primitives (M0–M22) |
| Kontrak API (`api-spec/`) | **Single Source of Truth** OpenAPI 3.1 (67 endpoint) + Bruno OpenCollection (69 request `.yml`) |
| Flutter Android | Struktur + layar mock M1–M6; SDK siap di CI & workstation |
| Backend Bun + Elysia + Prisma + MySQL 8.0 | **Aktif M16–M18** — Native JWT, dual-mode mock/real |
| Auth/DB/Storage real | **Aktif M16–M18** (Google OAuth + recovery email masih target M19) |
| Tema Biru UNIDA Gontor | Selesai & aktif di web & Flutter (`docs/design-system.md`) |
| Quality Gates & Test Suite | **Oxlint (0 warning/error), tsc --noEmit, 61 unit tests lolos**, CI GitHub Actions aktif |

Rincian gap dan status per kapabilitas: `docs/implementation-audit.md`.
Pekerjaan aktif: `TODO.md`. Issue: GitHub #9–#21.

## Dokumen

- Baseline terkunci: `SOUQNA_MVP.md` (jangan hapus).
- Kontrak API SSOT: `api-spec/README.md` (`api-spec/openapi.yaml` + `api-spec/bruno/`), disinkronkan ke `docs/api-contract.md` + `docs/openapi.yaml`.
- Index kerja: `docs/README.md`.
- Design system: `docs/design-system.md`.
- Aturan agen: `AGENTS.md`, `frontend/AGENTS.md`, `flutter/AGENTS.md`.

## Stack

Versi aktual mengikuti `frontend/package.json` (`frontend/bun.lock`) dan `flutter/pubspec.yaml`.

| Komponen | Versi |
|---|---|
| Bun | 1.4.4 |
| React / ReactDOM | 19.3.1 |
| Vite / plugin React | 8.3.5 / 6.1.2 |
| React Router DOM | 7.18.5 |
| Zustand | 5.1.0 |
| Axios (Web) | 1.21.0 |
| TypeScript / Oxlint | 7.0.2 / 1.97.0 |
| Flutter / Dart | target 3.47.8 / 3.13.7 (belum terpasang di mesin ini) |
| Dio / intl / shared_preferences | 5.11.1 / 0.20.3 / 2.5.6 |
| Backend | Bun + Elysia.js + Prisma ORM + MySQL 8.0 (aktif M15–M18) |

Axios (web) dan Dio (Flutter) adalah transport HTTP real; mode mock vs real
via `VITE_USE_MOCK` / `useMock` (mock tetap default untuk demo).

## Jalan cepat

```sh
# Validasi kontrak API Single Source of Truth (OpenAPI + Bruno)
bun run api-spec/scripts/validate.ts

# Web (Bun)
cd frontend
bun install
bun run dev         # http://localhost:5173
bun run verify      # Jalankan oxlint + tsc --noEmit + 61 unit tests + vite build

# Cek parity & quality gate E2E lengkap
./scripts/demo-e2e.sh

# Android (setelah Flutter SDK terpasang)
cd flutter
flutter pub get
flutter run
flutter analyze
flutter test
```

Login demo web: buka `/login`, masukkan email apa saja atau pilih akun preset
buyer/merchant/admin. Ini bukan Supabase Auth.

Reset data demo web: hapus key `souqna:*` di localStorage lewat DevTools.
Reset Flutter: clear app data / uninstall aplikasi.

## Struktur

`api-spec/` SSOT kontrak API + Bruno · `frontend/` React+Vite+Router+Zustand+Axios · `flutter/` Android · `backend/` Elysia+Prisma · `db/` pointer MySQL · `docs/` modular.

```text
api-spec/
├── openapi.yaml         # Spesifikasi OpenAPI 3.1 terbundel (67 endpoint)
├── bruno/               # Bruno OpenCollection (69 request + contoh response)
└── scripts/             # Bundler & validator kontrak OpenAPI <-> Bruno

frontend/src/
├── components/          # ui/ (primitives reusable) + common/ (SafeImage, StatusBadges, ErrorBoundary)
├── features/            # Komponen & helper per domain (auth, cart, catalog, chat, checkout, merchant, orders, profile)
├── layouts/             # AppShell, Header, Footer, MobileBottomNav + Public/Auth/Account/Merchant/Admin
├── mocks/               # Seed JSON (*.json) & adapter simulasi terisolasi (adapter/*.adapter.ts)
├── pages/               # Terkelompok per peran (public, auth, buyer, merchant, admin)
├── routes/              # router.tsx (lazy merchant/admin) + guards.tsx
├── services/            # Layer API modular (http/, mappers/, *.service.ts)
├── stores/              # Zustand stores (useAuthStore, useCartStore, useWishlistStore, useCheckoutStore, useChatStore, useUIStore)
├── styles/              # tokens.css, base.css, components.css, layouts.css
├── types/               # Tipe domain & API (snake_case)
└── utils/               # format, pricing, storage

flutter/lib/
├── app/                 # app.dart + bottom_nav.dart
├── core/                # api, auth, utils
├── features/            # layar per fitur
├── mocks/               # mirror data web
└── shared/widgets/      # ProductCard + widget bersama
```

## Aturan penting

- UI **tidak boleh** import `mocks/` langsung; semua lewat `services/`.
- Field memakai snake_case seperti kontrak API.
- Harga/total/voucher dihitung helper, bukan input komponen.
- Gambar remote wajib punya fallback.
- Jangan commit secret, `.env`, service-role key, atau token.
- Backend/DB/Auth real tidak dikerjakan sebelum M9–M12 stabil.
