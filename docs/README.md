# SOUQNA Docs

Modularisasi dari `../SOUQNA_MVP.md` (baseline terkunci, jangan dihapus).
Folder ini adalah acuan kerja harian. Jika dokumen berbeda dengan code, salah
satunya harus diperbaiki lewat issue — lihat `implementation-audit.md`.

## Hierarki Sumber Kebenaran

1. `../SOUQNA_MVP.md` — baseline produk/arsitektur yang dikunci.
2. `../TODO.md` — status pekerjaan aktif dan bukti penyelesaian.
3. `design-system.md` — acuan visual/komponen web & Flutter (Biru UNIDA Gontor).
4. `implementation-audit.md` — gap dokumen vs code yang diketahui.
5. Dokumen spesifikasi teknis di bawah ini — detail per area.

## Index Dokumen

| File | Isi & Lingkup | Status |
|---|---|---|
| `product.md` | Ringkasan, tujuan, batasan, keputusan terkunci | Baseline §1–§3 |
| `roles-flows.md` | Peran + alur utama (browsing → checkout COD → pembukuan) | Baseline §4–§5 |
| `architecture.md` | Arsitektur Bun + Elysia + Prisma + MySQL + Dual Storage | Spesifikasi Final M14 |
| `database-mysql-prisma.md` | Definisi schema Prisma, MySQL types, relasi, index & snapshot | Baru M14 |
| `storage-strategy.md` | Spesifikasi Dual-Driver Storage (Local Filesystem ↔ S3-compatible) | Baru M14 |
| `docker-mysql-guide.md` | Panduan Docker Compose MySQL, portabilitas laptop/VPS, backup/restore | Baru M14 |
| `repo-structure.md` | Struktur repo aktual + target `frontend/`, `flutter/`, `backend/`, `db/` | Diperbarui |
| `data-model.md` | Konvensi data + tabel inti + relasi ringkas | Diperbarui M14 |
| `ERD.md` | ERD visual & atribut kunci MySQL 8.0 | Diperbarui M14 |
| `business-rules.md` | Harga, stok, voucher, metrik, otorisasi, snapshot historis | Baseline §9 |
| `api-contract.md` | Ringkasan endpoint REST `/api/v1` (merujuk ke `../api-spec/`) | Disinkronkan ke `api-spec/` |
| `auth-security-spec.md` | Keamanan, hashing Argon2id, RBAC & anti-IDOR (M14 baseline; auth aktif via Better Auth lihat `../api-spec/standards/auth-jwt-lifecycle.md`) | Diperbarui M23 |
| `auth-issues-and-google-login-design.md` | Audit logika auth mock vs real + rancangan Google OAuth native / recovery / hapus akun (L1–L9, D13–D18) | Baru 2026-11-14 |
| `logic-bugs-audit-2026-11-14.md` | Audit bug logic & flow data vs real usage (P0/P1/P2, auth→checkout→chat→admin, parity web↔Flutter) | Baru 2026-11-14 |
| `openapi.yaml` | Mirror spesifikasi OpenAPI 3.1 (SSOT aktif di `../api-spec/openapi.yaml`) | Disinkronkan ke `api-spec/` |
| `../api-spec/README.md` | Single Source of Truth kontrak API (OpenAPI 3.1 bundled + Bruno OpenCollection + Audit) | Aktif |
| `backend-testing-strategy.md` | Strategi uji Bun Test, integrasi DB, atomic testing & quality gate | Baru M14 |
| `fe-be-integration-plan.md` | Rencana migrasi bertahap frontend & Flutter dari mock ke backend nyata | Baru M14 |
| `pages-ux.md` | Route map, halaman web/Android, state, nonfungsional | Baseline §11–§12 |
| `design-system.md` | Token Biru UNIDA Gontor, tipografi, komponen, aksesibilitas | M9 |
| `implementation-audit.md` | Audit dokumen vs code + matriks status kapabilitas | M9/M14 |
| `acceptance-roadmap.md` | Acceptance, status mock/backend, prioritas pengerjaan | Diperbarui M14 |
| `testing-deploy.md` | Strategi uji frontend, quality gate, env, deployment, risiko | M12 |
| `frontend-mock.md` | Arsitektur dual-mode mock/real web, service layer, Zustand & localStorage | Diperbarui |
| `flutter-mock.md` | Arsitektur mock Android aktual + batasan SDK/persistensi | Baseline M9 |
| `parity-audit.md` | Audit parity data web ↔ Flutter (ID, slug, stok, status) | M8 |
| `accessibility-audit.md` | Audit aksesibilitas WCAG 2.2 AA & responsif web/Flutter | M12 |
| `uat-checklist.md` | UAT checklist final alur pembeli, merchant, dan admin | M12 |
| `release-notes-v1.0.0-demo.md` | Release notes demo v1.0.0-demo ringkasan fitur | M12 |
| `demo-e2e.md` | Skenario demo manual + `./scripts/demo-e2e.sh` | M8 |
| `demo-accounts.md` | Daftar akun & kredensial demo seeder (terpisah dari `README.md`) | Baru 2026-12-21 |
| `../TODO.md` | Checklist kerja aktif per stage + bukti verifikasi | Terpusat |
| `../AGENTS.md` | Aturan agen global repo | Terpusat |

## Konvensi Sistem

- **Bahasa UI**: Indonesia. **Mata Uang**: IDR (Rupiah). **Zona Waktu**: Asia/Jakarta (`+07:00`).
- **Backend Stack**: Bun runtime, Elysia.js framework, Prisma ORM, MySQL 8.0 RDBMS.
- **Dual-Driver Storage**: Local disk filesystem (default) atau S3-compatible (AWS S3, MinIO, Cloudflare R2) via switch satu baris `.env`.
- **Database Portability**: Mendukung Docker Container (`docker-compose.mysql.yml`), MySQL native di laptop, atau VPS remote hanya melalui variabel `DATABASE_URL`.
- **Metode Pembayaran**: COD Kampus (Cash On Delivery fisik), tanpa ketergantungan payment gateway eksternal.
