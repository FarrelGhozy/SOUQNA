# SOUQNA API Specification (`api-spec/`)

Folder ini merupakan **Single Source of Truth** kontrak REST API `/api/v1` antara **Frontend Web (`frontend/`)**, **Backend (`backend/`)**, dan **Mobile (`flutter/`)**.

## Struktur Direktori

```text
api-spec/
├── README.md                          # Panduan penggunaan, OpenAPI & Bruno
├── openapi.yaml                       # Bundled OpenAPI 3.1.0 (siap import Bruno & Swagger UI)
├── bruno/                             # Koleksi Bruno OpenCollection siap pakai (Open Collection)
│   ├── opencollection.yml
│   ├── environments/Local.yml
│   └── 01-health/ ... 10-admin/
├── src/                               # Sumber OpenAPI modular per domain (diedit developer)
│   ├── base.yaml
│   ├── schemas/*.yaml
│   └── paths/*.yaml
├── standards/
│   ├── response-envelope.md
│   ├── auth-jwt-lifecycle.md
│   └── business-rules-cod.md
├── audit/
│   └── contract-sync-audit.md
└── scripts/
    ├── bundle-openapi.ts              # Menggabungkan src/ -> openapi.yaml (tanpa external $ref)
    ├── generate-bruno.ts              # Sinkronisasi docs + contoh response + assertions ke bruno/
    └── validate.ts                    # Validasi konsistensi openapi.yaml & bruno/
```

## Cara Membuka & Menguji di Bruno

Ada dua cara memakai `api-spec/` di **Bruno**:

1. **Buka Koleksi Langsung (Direkomendasikan — Lengkap dengan Assertions & Docs Contoh Response)**:
   - Di Bruno, pilih **Open Collection** → arahkan ke folder `api-spec/bruno/`.
   - Pilih environment **Local** (`http://localhost:3000/api/v1`).
   - Jalankan `02 Authentication / Login (Buyer)` (atau Merchant/Admin) — `accessToken` dan `refreshToken` otomatis tersimpan ke environment Bruno.
   - Buka tab **Docs** di setiap request untuk melihat skema aturan bisnis beserta contoh JSON response sukses (`200`) maupun error (`4xx`).
   - Buka tab **Assert** / **Tests** untuk memverifikasi status dan envelope response secara otomatis.

2. **Import dari OpenAPI (`api-spec/openapi.yaml`)**:
   - Di Bruno, pilih **Import Collection → OpenAPI** → pilih file `api-spec/openapi.yaml`.
   - Karena `openapi.yaml` sudah di-bundle ke satu file mandiri tanpa `$ref` eksternal, Bruno dapat mengimpor seluruh 67 endpoint beserta contoh request dan response secara langsung.

## Perintah Pemeliharaan (Bun)

```sh
# Rebuild single-file openapi.yaml setelah mengedit api-spec/src/*
bun run api-spec/scripts/bundle-openapi.ts

# Generate/sinkronkan koleksi Bruno di api-spec/bruno/
bun run api-spec/scripts/generate-bruno.ts

# Validasi integritas openapi.yaml dan bruno/
bun run api-spec/scripts/validate.ts
```
