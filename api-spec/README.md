[← Kembali ke README Root](../README.md)

# `api-spec/` — SOUQNA API Specification

<p>
  <img src="https://img.shields.io/badge/OpenAPI_3.1.0-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white" alt="OpenAPI 3.1.0">
  <img src="https://img.shields.io/badge/Bruno_OpenCollection-F4AA41?style=for-the-badge&logo=bruno&logoColor=black" alt="Bruno OpenCollection">
  <img src="https://img.shields.io/badge/Swagger_UI-85EA2D?style=for-the-badge&logo=swagger&logoColor=black" alt="Swagger UI">
  <img src="https://img.shields.io/badge/Bun_Scripts-000000?style=for-the-badge&logo=bun&logoColor=white" alt="Bun Scripts">
  <img src="https://img.shields.io/badge/Endpoints-72_OpenAPI_%7C_74_Bruno-0F3557?style=for-the-badge" alt="72 OpenAPI | 74 Bruno">
</p>

Folder ini merupakan **Single Source of Truth (SSOT)** kontrak REST API `/api/v1` antara **Frontend Web ([`../frontend/`](../frontend/README.md))**, **Backend ([`../backend/`](../backend/README.md))**, dan **Mobile Android/Web ([`../flutter/`](../flutter/README.md))**.

---

## 1. Struktur Direktori

```text
api-spec/
├── README.md                          # Panduan penggunaan, OpenAPI & Bruno
├── openapi.yaml                       # Bundled OpenAPI 3.1.0 (siap import Bruno & Swagger UI)
├── bruno/                             # Koleksi Bruno OpenCollection siap pakai (lengkap native examples[])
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
    ├── generate-bruno.ts              # Sinkronisasi examples[], docs & assertions ke bruno/
    └── validate.ts                    # Validasi konsistensi openapi.yaml & bruno/
```

---

## 2. Cara Membuka & Menguji di Bruno

Ada dua cara memakai `api-spec/` di **Bruno**:

1. **Buka Koleksi Langsung (Direkomendasikan — Lengkap dengan Examples per Status Code, Assertions & Docs)**:
   - Di Bruno, pilih **Open Collection** → arahkan ke folder `api-spec/bruno/`.
   - Pilih environment **Local** (`http://localhost:3000/api/v1`).
   - Jalankan `02 Authentication / Login (Buyer)` (atau Merchant/Admin) — `accessToken` Bearer dari header `set-auth-token` Better Auth otomatis tersimpan ke environment Bruno.
   - Buka bagian **Examples** di setiap request untuk melihat contoh payload sukses (`200`) beserta seluruh skenario error beserta HTTP status code (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`) sebagai acuan baku format response.
   - Buka tab **Docs** untuk ringkasan aturan bisnis + tabel kode response, dan tab **Assert** / **Tests** untuk memverifikasi status dan envelope response saat pengujian ke server aktif.

2. **Import dari OpenAPI (`api-spec/openapi.yaml`)**:
   - Di Bruno, pilih **Import Collection → OpenAPI** → pilih file `api-spec/openapi.yaml`.
   - Karena `openapi.yaml` sudah di-bundle ke satu file mandiri tanpa `$ref` eksternal, Bruno dapat mengimpor seluruh 72 endpoint beserta skema dan contoh response secara langsung.

---

## 3. Perintah Pemeliharaan (Bun)

```sh
# Rebuild single-file openapi.yaml setelah mengedit api-spec/src/*
bun run api-spec/scripts/bundle-openapi.ts

# Generate/sinkronkan koleksi Bruno di api-spec/bruno/ (examples[] + docs + assertions)
bun run api-spec/scripts/generate-bruno.ts

# Validasi integritas openapi.yaml dan kelengkapan examples bruno/
bun run api-spec/scripts/validate.ts
```
