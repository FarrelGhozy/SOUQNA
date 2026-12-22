[← Kembali ke README Root](../README.md)

# `docs/` — Dokumentasi Teknis SOUQNA

<p>
  <img src="https://img.shields.io/badge/Docs-Markdown-0F3557?style=for-the-badge&logo=markdown&logoColor=white" alt="Markdown Docs">
  <img src="https://img.shields.io/badge/OpenAPI-3.1.0-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white" alt="OpenAPI 3.1.0">
  <img src="https://img.shields.io/badge/Tema-Biru_UNIDA_Gontor-1B4D7A?style=for-the-badge" alt="Tema Biru UNIDA Gontor">
  <img src="https://img.shields.io/badge/Bahasa-Indonesia-D4AF37?style=for-the-badge&labelColor=0F3557" alt="Bahasa Indonesia">
</p>

Modularisasi dari [../SOUQNA_MVP.md](../SOUQNA_MVP.md) (baseline terkunci, jangan dihapus). Folder ini menjadi acuan kerja harian seluruh platform (`frontend/`, `flutter/`, `backend/`, `db/`). Jika dokumen berbeda dengan kode aktual, catat di [implementation-audit.md](implementation-audit.md) dan perbaiki lewat issue.

---

## 1. Hierarki Sumber Kebenaran

1. [../SOUQNA_MVP.md](../SOUQNA_MVP.md) — baseline produk/arsitektur yang dikunci.
2. [../TODO.md](../TODO.md) — status pekerjaan aktif, riwayat milestone, dan gap terbuka.
3. [../api-spec/README.md](../api-spec/README.md) — Single Source of Truth kontrak REST API `/api/v1`.
4. [design-system.md](design-system.md) — acuan visual/komponen web & Flutter (Biru UNIDA Gontor).
5. [implementation-audit.md](implementation-audit.md) — audit aktif gap dokumen vs kode.

---

## 2. Index Dokumen Aktif

| File | Isi & Lingkup | Status |
|---|---|---|
| [product.md](product.md) | Ringkasan produk, stack aktual (Better Auth + S3 WebP), keputusan terkunci | Aktif (pasca-M26) |
| [roles-flows.md](roles-flows.md) | Peran, guard `useAuthStore`, alur browsing → checkout COD → pembukuan | Aktif |
| [architecture.md](architecture.md) | Arsitektur dual-mode Web, Flutter, Backend Elysia + Better Auth + S3 WebP | Aktif (pasca-M26) |
| [database-mysql-prisma.md](database-mysql-prisma.md) | Definisi schema Prisma aktual, enum 9 status order, Better Auth, seeding | Aktif |
| [storage-strategy.md](storage-strategy.md) | Pipeline kompresi WebP client-side & storage S3-only terstruktur + media proxy | Aktif (M26) |
| [docker-mysql-guide.md](docker-mysql-guide.md) | Panduan Docker Compose MySQL (port `3307`), env `MYSQL_*`, backup/restore | Aktif |
| [repo-structure.md](repo-structure.md) | Struktur aktual `frontend/`, `flutter/`, `backend/`, `db/`, `api-spec/` | Aktif |
| [data-model.md](data-model.md) | Ringkasan tabel inti, Better Auth, dan matriks otorisasi | Aktif |
| [ERD.md](ERD.md) | ERD visual & atribut kunci MySQL 8.0 (selaras `schema.prisma`) | Aktif |
| [business-rules.md](business-rules.md) | Harga, stok, voucher `round100`, ownership, status COD, metrik pendapatan | Aktif |
| [api-contract.md](api-contract.md) | Ringkasan endpoint REST `/api/v1` (merujuk SSOT `../api-spec/`) | Disinkronkan |
| [auth-security-spec.md](auth-security-spec.md) | Better Auth, Argon2id, Google Sign-In hybrid, RBAC & anti-IDOR | Aktif |
| [openapi.yaml](openapi.yaml) | Mirror spesifikasi OpenAPI 3.1.0 (SSOT di `../api-spec/openapi.yaml`) | Disinkronkan |
| [backend-testing-strategy.md](backend-testing-strategy.md) | Strategi uji Bun Test backend, struktur `tests/`, `bun run verify` | Aktif |
| [pages-ux.md](pages-ux.md) | Route map web & layar Flutter aktual (tanpa `/categories` publik) | Aktif |
| [design-system.md](design-system.md) | Token Biru UNIDA Gontor, UI bersih tanpa pill/kotak ikon/stripe, responsif | Aktif (M25) |
| [implementation-audit.md](implementation-audit.md) | Audit aktif gap dokumen vs kode & kontrak API terbuka | Aktif |
| [acceptance-roadmap.md](acceptance-roadmap.md) | Status kapabilitas mock vs backend & roadmap lanjutan | Aktif |
| [testing-deploy.md](testing-deploy.md) | Status verifikasi, env var aktual, CI GitHub Actions, panduan deploy | Aktif |
| [frontend-mock.md](frontend-mock.md) | Arsitektur dual-mode web, `services/`, Zustand, & kompresor WebP | Aktif |
| [flutter-mock.md](flutter-mock.md) | Arsitektur dual-mode Flutter, 9 services, OAuth native, & kompresor WebP | Aktif |
| [parity-audit.md](parity-audit.md) | Audit parity data & fitur web ↔ Flutter (24 produk, 42 varian) | Aktif |
| [accessibility-audit.md](accessibility-audit.md) | Audit aksesibilitas WCAG 2.2 AA & responsif web/Flutter | Aktif |
| [uat-checklist.md](uat-checklist.md) | Checklist UAT alur pembeli, merchant, dan admin (mock & live) | Aktif |
| [demo-e2e.md](demo-e2e.md) | Skenario demo manual + `./scripts/demo-e2e.sh` | Aktif |
| [demo-accounts.md](demo-accounts.md) | Daftar akun & kredensial demo seeder (terpisah dari `README.md`) | Aktif |

---

## 3. Arsip Historis (`archive/`)

Dokumen perencanaan/audit lama yang sudah digantikan atau diselesaikan disimpan di `archive/` untuk referensi riwayat:

- [archive/logic-bugs-audit-2026-11-14.md](archive/logic-bugs-audit-2026-11-14.md) — audit bug P0–P2 (sudah diselesaikan M19–M24).
- [archive/auth-issues-and-google-login-design.md](archive/auth-issues-and-google-login-design.md) — rancangan awal auth pra-Better Auth M23.
- [archive/fe-be-integration-plan.md](archive/fe-be-integration-plan.md) — rencana migrasi awal mock → backend pra-M18.
- [archive/release-notes-v1.0.0-demo.md](archive/release-notes-v1.0.0-demo.md) — snapshot catatan rilis demo M12.

---

## 4. Konvensi Sistem

- **Bahasa UI**: Indonesia. **Mata Uang**: IDR (Rupiah). **Zona Waktu**: Asia/Jakarta (`+07:00`).
- **Backend Stack**: Bun `1.5`, Elysia.js, Better Auth, Prisma ORM, MySQL 8.0.
- **Media Storage**: **S3-only, WebP-only** (kompresi client-side di Web & Flutter, validasi magic bytes di server, proxy media privat `/api/v1/media/*`, struktur key per user/toko/tahun-bulan).
- **Database Portability**: Docker (`docker-compose.mysql.yml` port `3307` untuk dev, `docker-compose.yml` untuk produksi), MySQL lokal, atau VPS remote via `MYSQL_*` / `DATABASE_URL`.
- **Metode Pembayaran**: COD Kampus (tunai fisik), tanpa payment gateway eksternal.
