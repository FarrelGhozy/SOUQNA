# AGENTS.md — SOUQNA

Aturan kerja agen di repo ini. Dibaca sebelum mengubah apa pun.

## 1. Bahasa & konteks

- Jawab singkat, teknis, Indonesia bila user Indonesia. Tanpa emoji kecuali diminta.
- Verifikasi dengan baca file + eksekusi (`bun`, `flutter`, tes) bila memungkinkan. Jangan klaim tanpa bukti.
- Jika dokumen dan code berbeda, catat di `docs/implementation-audit.md` lalu perbaiki lewat issue — jangan diam-diam menormalkan bug.

## 2. Status & arsitektur aktif

- **Seluruh platform (`frontend/`, `backend/`, `flutter/`) aktif dalam mode dual-mode** (mock offline vs backend nyata).
  - **Backend**: Bun `1.5` + Elysia + Prisma + MySQL `8.0` + **Better Auth** (email/password + Google OAuth + reset password) + **S3-only WebP-only** terstruktur (`POST /api/v1/uploads`).
  - **Web (`frontend/`)**: React 19 + Vite 8 + React Router 7 + Zustand + Axios (`src/services/*.service.ts`) + kompresi WebP client-side.
  - **Flutter (`flutter/`)**: Flutter `3.47.9` / Dart `3.13.7` (Android & Web), 9 service modular (`lib/core/services/`), `google_sign_in` v7.2 native Android / redirect Better Auth Web, kompresi WebP client-side.
  - **Kontrak API SSOT**: `api-spec/` (OpenAPI 3.1 + Bruno OpenCollection YAML `.yml`).
- Acuan: `SOUQNA_MVP.md` (baseline terkunci, jangan dihapus) + `docs/README.md` + `TODO.md`.
- Tema visual: **Biru UNIDA Gontor** di `docs/design-system.md`. Jangan menambah warna brand baru tanpa memperbarui dokumen itu.

## 3. Perintah & runtime

- JS runtime = **Bun** (`bun install`, `bun run dev`, `bunx`). Dilarang campur `npm/npx` untuk `frontend/`/`backend/`.
- Web dev: `cd frontend && bun run dev` (`http://localhost:5173`). Quality gate: `cd frontend && bun run verify`.
- Backend dev: `cd backend && bun run dev` (`http://localhost:3000`). Prisma wajib via `bun run prisma:*`. Quality gate: `cd backend && bun run verify`.
- Flutter: `cd flutter && flutter analyze && flutter test`. Build: `flutter build web --dart-define-from-file=.env` & `flutter build apk --debug --dart-define-from-file=.env`.
- Parity & spec gate: `bun run api-spec/scripts/validate.ts` dan `./scripts/demo-e2e.sh`.
- Git commit: lakukan commit lokal per tahap stabil (setelah lolos verify) dengan commit message deskriptif.

## 4. Struktur & file

- Jangan buat folder `apps/` atau `infra/` baru. Ikuti `docs/repo-structure.md`.
- Utamakan edit file ada daripada buat baru. Jangan buat file kecuali perlu.
- Route web terpusat `frontend/src/routes/router.tsx` (`/categories` redirect ke `/search`); guard membaca `useAuthStore` (`guards.tsx`).
- Parity data: `frontend/src/mocks/*.json` ↔ `flutter/assets/mocks/*.json` — ID/slug/harga/stok/status harus sama.
- Dokumentasi baru/berubah wajib masuk index `docs/README.md` dan, bila relevan, `TODO.md`.

## 5. Dual-mode & media (wajib)

- UI dilarang import mock langsung — web lewat `frontend/src/services/*.service.ts`, Flutter lewat `flutter/lib/core/api/api_client.dart` / `core/services/*.dart`.
- Field kontrak API memakai `snake_case`.
- Harga/total/voucher dihitung helper (simulasi server di mock), bukan dari input komponen.
- Seluruh upload gambar (logo toko, foto produk, foto profil kustom) wajib dikompres di klien ke **`image/webp`** sebelum dikirim ke `POST /api/v1/uploads` (tanpa input URL teks manual).
- Gambar remote wajib punya fallback `onError` (`SafeImage`/`Avatar`) atau `errorBuilder` (`ProductImage`/`AppAvatar`).
- Data pengguna harus terisolasi per user (`owner_id`, `role`, `buyer_id`).

## 6. Larangan

- Dilarang taruh secret di `VITE_*`, `flutter/.env`, `--dart-define`, source Flutter/web, atau commit `.env`.
- Dilarang akses tabel bisnis langsung dari klien; semua lewat REST API `/api/v1` atau adapter mock.
- Dilarang menggunakan logo, ikon, atau elemen visual bernuansa AI (Sparkles, wand, robot, dsb.), pill kotak dekoratif pada status/tag hero/subtext logo, kotak pembungkus ikon, atau garis aksen warna samping/atas pada kartu.
- Dilarang menghapus/mereset database produksi atau DB lokal yang berisi akun Google nyata tanpa izin eksplisit user.
- Dilarang mengklaim fitur/tes selesai tanpa output eksekusi nyata.

## 7. Gaya kode & UI

- Komentar singkat, tanpa chain-of-thought panjang. Referensi file `path:line` saat tunjuk kode.
- Web: gunakan token di `frontend/src/styles/tokens.css`; jangan taruh hex langsung di page/component.
- Flutter: gunakan theme di `flutter/lib/shared/theme/app_theme.dart` dan `withValues(alpha:)` (bukan `withOpacity`).
- Navbar aktif memakai warna emas UNIDA (`#D4AF37`) + underline `2px`, tanpa background pill/kotak.
- Status order/pembayaran/pemenuhan memakai label Indonesia sebagai teks berwarna (bukan pill/enum mentah).
- Sertakan loading/empty/error/success state untuk halaman yang memuat data; gunakan toast/modal komponen, bukan `alert()`.

## 8. Standar Kualitas & Keamanan (Wajib)

1. **KISS / YAGNI**: hindari over-engineering dan abstraksi bertingkat tanpa nilai tambah; bersihkan dead code.
2. **Human-Readable Code**: penamaan jelas sesuai domain pasar kampus (`storeBreakdown`, `handleConfirmCancel`, `isOutOfStock`), struktur komponen konsisten.
3. **Security & Robustness**: sanitasi input numerik (cegah NaN/negatif), bungkus JSON/storage parse dalam `try-catch`, tegakkan guard kepemilikan di backend/adapter, cleanup `addEventListener`/timer di `useEffect`, serta `rel="noreferrer noopener"` pada tautan `target="_blank"`.
