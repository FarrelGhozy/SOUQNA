<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/images/logo-horizontal-white.png">
  <source media="(prefers-color-scheme: light)" srcset="frontend/public/images/logo-horizontal.png">
  <img alt="SOUQNA — Pasar Kita UNIDA Gontor" src="frontend/public/images/logo-horizontal.png" height="68">
</picture>

### Pasar Digital Civitas Akademika Universitas Darussalam Gontor

Marketplace kampus dan unit usaha civitas akademika UNIDA Gontor berbasis **COD (Bayar di Tempat)** — berjalan **dual-mode** (`mock` offline & `real` API) untuk Web dan Android dalam satu monorepo.

[![Release](https://img.shields.io/github/v/release/FarrelGhozy/SOUQNA?style=for-the-badge&color=0F3557&label=Release)](https://github.com/FarrelGhozy/SOUQNA/releases)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/FarrelGhozy/SOUQNA/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI%2FCD)](https://github.com/FarrelGhozy/SOUQNA/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/Platform-Web%20%2B%20Android%20APK-D4AF37?style=for-the-badge&labelColor=0F3557)](#mengapa-frontend-dan-flutter-dalam-satu-repo)
[![Payment](https://img.shields.io/badge/Pembayaran-COD%20Kampus-1B4D7A?style=for-the-badge)](#fitur-utama)

<br>

**Tech Stack**

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router_7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
<br>
![Flutter](https://img.shields.io/badge/Flutter_3.47-02569B?style=for-the-badge&logo=flutter&logoColor=white)
![Dart](https://img.shields.io/badge/Dart_3.13-0175C2?style=for-the-badge&logo=dart&logoColor=white)
![Android](https://img.shields.io/badge/Android_APK-3DDC84?style=for-the-badge&logo=android&logoColor=black)
<br>
![Bun](https://img.shields.io/badge/Bun_1.5-000000?style=for-the-badge&logo=bun&logoColor=white)
![Elysia](https://img.shields.io/badge/Elysia.js-1E1B4B?style=for-the-badge)
![Better Auth](https://img.shields.io/badge/Better_Auth-0F3557?style=for-the-badge&logo=betterauth&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL_8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![S3 WebP](https://img.shields.io/badge/S3_WebP_Proxy-C72E49?style=for-the-badge&logo=minio&logoColor=white)
<br>
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-009639?style=for-the-badge&logo=nginx&logoColor=white)
![OpenAPI](https://img.shields.io/badge/OpenAPI_3.1-6BA539?style=for-the-badge&logo=openapiinitiative&logoColor=white)
![Bruno](https://img.shields.io/badge/Bruno_YAML-F4AA41?style=for-the-badge&logo=bruno&logoColor=black)

</div>

---

## Mengapa `frontend/` dan `flutter/` dalam Satu Repo?

Di dalam repositori ini terdapat dua aplikasi klien yang terpisah namun saling melengkapi:

| Klien | Folder | Tujuan & Konteks Mata Kuliah | Target Utama |
|---|---|---|---|
| **SOUQNA Web** | [`frontend/`](frontend/README.md) | Dibuat untuk mata kuliah **Web Lanjutan** — menjadi fokus utama pengembangan web karena saya lebih dominan di sisi frontend. | Browser Desktop & Mobile Web (`React 19` + `Vite 8`) |
| **SOUQNA Mobile** | [`flutter/`](flutter/README.md) | Dibuat untuk mata kuliah **Android Lanjutan** sekaligus untuk membangun distribusi aplikasi **Android APK**. | Android APK (`google_sign_in` native) & Flutter Web |

**Alasan diletakkan dalam satu monorepo:**
- **Satu Backend Bersama**: baik `frontend/` maupun `flutter/` mengonsumsi **satu backend (`backend/`)**, satu database MySQL, dan satu sistem autentikasi Better Auth yang sama.
- **Satu Kontrak API & Parity Data**: seluruh endpoint (`/api/v1`) dikunci di [`api-spec/`](api-spec/README.md) sehingga perubahan fitur, status order COD, maupun data mock tetap sinkron antara Web dan Android.
- **Lebih Mudah Dikelola**: pengembangan, pengujian, CI/CD, hingga rilis versi (`v1.2.0`) dapat dikelola dari satu repositori tanpa duplikasi konfigurasi.

```mermaid
flowchart LR
    FE["frontend/ (Web Lanjutan)\nReact 19 + Vite + Zustand"] --> BE
    FL["flutter/ (Android Lanjutan / APK)\nFlutter + Dio + Google Sign-In Native"] --> BE
    BE["backend/ (Shared REST API)\nBun + Elysia + Better Auth + Media Proxy"] --> DB[("MySQL 8.0\nPrisma ORM")]
    BE --> S3[("Private S3 Bucket\nWebP-only")]
    SPEC["api-spec/\nOpenAPI 3.1 + Bruno"] -. kontrak .-> BE
```

---

## Fitur Utama

Seluruh fitur inti tersedia secara konsisten di **Web (`frontend/`)** maupun **Android/Mobile (`flutter/`)**:

### 1. Autentikasi & Profil Civitas
- **Email/Password & Reset Sandi**: registrasi, login, dan lupa/reset kata sandi berbasis Better Auth dengan hashing **Argon2id**.
- **Google Sign-In Hybrid**: login Google OAuth langsung di Web dan **native Android SDK** (`google_sign_in` v7.2) di APK, lengkap dengan sinkronisasi otomatis foto profil Google.
- **Profil & Keamanan Sesi**: pilihan avatar preset atau unggah foto kustom (WebP), pembaruan data lokasi/telepon, isolasi data per akun, serta konfirmasi logout.

### 2. Katalog, Pencarian & Keranjang (Pembeli)
- **Katalog Kampus**: beranda dengan banner slider, kategori pilihan, produk unggulan/terlaris, halaman profil toko, dan **Wishlist**.
- **Pencarian & Filter Lengkap**: filter kategori, rentang harga (berbasis varian), metode layanan (Ambil di Toko / Antar Kampus), serta sortir harga dan terbaru.
- **Detail Produk & Keranjang Multi-Toko**: dukungan multi-varian dengan status stok real-time, validasi varian aktif, dan keranjang terkelompok per toko.

### 3. Checkout COD & Pelacakan Pesanan
- **Split Checkout Multi-Toko**: satu transaksi otomatis dipecah menjadi pesanan per toko dengan metode pembayaran **COD (Bayar di Tempat)**.
- **Opsi Layanan & Voucher**: memilih **Ambil di Toko (Pickup)** atau **Antar Kampus (Delivery)** sesuai pengaturan tiap toko, serta klaim **Voucher Diskon** (nominal maupun persentase dengan batas maksimum & kuota atomik).
- **Pelacakan 4 Tahap & Ulasan**: alur status jelas (*Menunggu Konfirmasi* → *Diproses* → *Siap Diambil / Diantar* → *Diterima & COD Lunas*), pembatalan bersyarat, konfirmasi penerimaan oleh pembeli, serta pemberian **Ulasan & Rating** untuk pesanan selesai.

### 4. Panel Penjual (Merchant)
- **Buka & Kelola Toko**: pendaftaran toko mandiri oleh civitas, unggah logo toko (WebP), pengaturan jam/lokasi ambil dan tarif ongkir antar kampus.
- **Manajemen Produk & Varian**: tambah/ubah produk multi-foto (WebP) dan multi-varian, atur stok, serta arsip/tampilkan produk.
- **Pengelolaan Pesanan Masuk**: ringkasan dashboard omzet & pesanan, tampilan **identitas & kontak pemesan utama** (lengkap dengan tautan cepat **Chat WA**), serta aksi proses pesanan (`Terima` → `Siap Diambil` / `Diantar` → `Tandai COD Lunas`).

### 5. Chat Pembeli ↔ Penjual
- Percakapan dua arah per toko (termasuk *floating chat widget* di Web dan tab khusus di Mobile) dengan pemisahan peran pembeli/penjual, indikator pesan belum dibaca (*unread badge*), *mark-read*, dan pembersihan otomatis riwayat chat > 7 hari.

### 6. Panel Admin & Moderasi
- Dashboard statistik platform, manajemen pengguna (aktif/nonaktif), moderasi toko & produk, monitoring seluruh pesanan, manajemen kategori, manajemen voucher promo, serta **Audit Log** aktivitas admin.

### 7. Media WebP & Arsitektur Dual-Mode
- **Kompresi WebP Client-Side + Private S3 Proxy**: seluruh gambar (avatar, logo toko, foto produk) dikompres otomatis ke WebP di perangkat pengguna, disimpan ke bucket S3 privat dengan struktur folder rapi, dan disajikan aman melalui proxy backend (`/api/v1/media/*`).
- **Dual-Mode (`mock` vs `real`)**: dapat dijalankan secara offline menggunakan data mock parity untuk demo cepat, atau terhubung penuh ke backend produksi.

---

## Status Saat Ini

| Area | Ringkasan & Status |
|---|---|
| **Web ([`frontend/`](frontend/README.md))** | React 19 + Vite 8 + React Router 7 + Zustand + Axios (dual-mode), kompresi WebP client-side, tema Biru UNIDA Gontor (**76 unit test lolos**) |
| **Mobile ([`flutter/`](flutter/README.md))** | Flutter `3.47.9` / Dart `3.13.7` (Android APK & Web), dual-mode, 9 service modular, Google Sign-In hybrid (native v7.2 Android / redirect Better Auth Web), kompresi WebP (**32 test lolos**) |
| **Backend ([`backend/`](backend/README.md))** | Bun 1.5 + Elysia + Prisma + MySQL 8.0, Better Auth (email/password + Google OAuth + reset password), S3-only WebP-only + private media proxy `/api/v1/media/*` (**29 unit test + integration test**) |
| **Kontrak API ([`api-spec/`](api-spec/README.md))** | **Single Source of Truth** OpenAPI 3.1.0 (**72 endpoint**) + Bruno OpenCollection YAML (`opencollection: 1.0.0`, **74 request `.yml`**) |
| **Database ([`db/`](db/README.md))** | MySQL 8.0 via Docker (`docker-compose.mysql.yml` port `3307` untuk dev, `docker-compose.yml` untuk produksi) |
| **Rilis & Distribusi** | GHCR Docker images (`souqna-frontend`, `souqna-backend`) & Android APK di [GitHub Releases](https://github.com/FarrelGhozy/SOUQNA/releases) |
| **Akun Demo & Audit** | Kredensial demo: [docs/demo-accounts.md](docs/demo-accounts.md) · Audit & tugas: [docs/implementation-audit.md](docs/implementation-audit.md) & [TODO.md](TODO.md) |

---

## Peta Dokumentasi

| Modul | README | Deskripsi |
|---|---|---|
| Frontend Web | [frontend/README.md](frontend/README.md) | Web React + Vite (Web Lanjutan), dual-mode, kompresi WebP, testing |
| Flutter Mobile | [flutter/README.md](flutter/README.md) | Aplikasi Android APK & Web (Android Lanjutan), Google Sign-In native v7.2, `adb reverse`, build APK |
| Backend API | [backend/README.md](backend/README.md) | Server Bun + Elysia, Better Auth, Prisma, S3 WebP proxy, seeding, testing |
| Database | [db/README.md](db/README.md) | MySQL 8.0, Docker Compose, init script, migrasi Prisma |
| Kontrak API | [api-spec/README.md](api-spec/README.md) | OpenAPI 3.1 bundled & koleksi Bruno OpenCollection YAML |
| Dokumentasi Teknis | [docs/README.md](docs/README.md) | Index lengkap spesifikasi teknis & arsip historis (`docs/archive/`) |

Dokumen acuan tambahan:
- **Baseline terkunci**: [SOUQNA_MVP.md](SOUQNA_MVP.md) (jangan dihapus/diubah).
- **Aturan agen**: [AGENTS.md](AGENTS.md), [frontend/AGENTS.md](frontend/AGENTS.md), [flutter/AGENTS.md](flutter/AGENTS.md).

---

## Stack & Versi Utama

Mengikuti `frontend/package.json`, `backend/package.json`, dan `flutter/pubspec.yaml` (rilis `v1.2.0`):

| Komponen | Versi |
|---|---|
| Bun | `1.5.0` |
| React / ReactDOM / Vite | `19.3.1` / `19.3.1` / `8.3.5` |
| React Router DOM / Zustand / Axios | `7.18.5` / `5.1.0` / `1.21.0` |
| TypeScript / Oxlint | `7.0.2` / `1.97.0` |
| Elysia / Better Auth / Prisma | `1.4.32` / `1.7.30` / `6.4.1` |
| Flutter / Dart | `3.47.9` / `3.13.7` |
| Dio / `google_sign_in` / `image_picker` / `flutter_image_compress` | `5.11.1` / `7.2.0` / `1.2.4` / `2.5.1` |

---

## Jalan Cepat

### 1. Pengembangan Lokal

```sh
# 1. Database MySQL 8.0 (Docker, default port 3307)
docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d

# 2. Backend (Bun + Elysia + Prisma)
cd backend && cp .env.example .env && bun install
bun run prisma:generate && bun run prisma:push && bun run seed:demo
bun run dev          # http://localhost:3000 (Swagger: /swagger, Health: /health)
bun run verify       # oxlint + tsc + tests

# 3. Frontend Web (Bun + Vite)
cd frontend && cp .env.example .env && bun install
bun run dev          # http://localhost:5173
bun run verify       # oxlint + tsc + 76 unit tests + vite build

# 4. Flutter Android / Web
cd flutter && cp .env.example .env && flutter pub get
flutter analyze && flutter test
flutter run -d web-server --web-port=8080 --dart-define-from-file=.env

# 5. Validasi kontrak & parity end-to-end
bun run api-spec/scripts/validate.ts
./scripts/demo-e2e.sh
```

Reset data demo mock web: hapus key `souqna:*` di `localStorage`. Reset Flutter mock: clear app data / uninstall aplikasi.

### 2. Deploy Produksi / Home Server (`docker-compose.yml`)

```sh
cp .env.prod.example .env     # isi secret, DB, S3, Better Auth, & domain
docker compose pull
docker compose up -d          # Frontend: 127.0.0.1:100 | Backend: 127.0.0.1:110

# Sekali saja saat DB baru (membuat akun Admin dari .env):
docker compose exec backend bun run prisma/seed.ts
```

---

## Struktur Repositori

```text
SOUQNA/
├── api-spec/                  # SSOT OpenAPI 3.1 (72 endpoint) + Bruno OpenCollection YAML
├── backend/                   # Shared API: Bun + Elysia + Better Auth + Prisma + MySQL + S3 Proxy
├── frontend/                  # Web App (Web Lanjutan): React 19 + Vite + Zustand + Axios + WebP
├── flutter/                   # Mobile App (Android Lanjutan / APK): Flutter + Dio + Google Sign-In
├── db/                        # Dokumentasi & acuan database MySQL/Prisma
├── docker/mysql/init/         # Skrip init charset utf8mb4 container MySQL
├── docker-compose.yml         # Compose produksi/home server (GHCR images, port 100 & 110)
├── docker-compose.mysql.yml   # Compose MySQL 8.0 dev lokal (default port 3307)
├── docs/                      # Dokumentasi teknis aktif (+ docs/archive/ historis)
└── scripts/demo-e2e.sh        # Cek parity mock, guard import, kontrak API, & build web
```

---

## Aturan Utama

- UI dilarang mengimpor `mocks/` secara langsung; wajib lewat `services/` (web) atau `core/api/api_client.dart` + `core/services/` (Flutter).
- Seluruh gambar yang diunggah ke S3 wajib dikompres ke **WebP** di klien terlebih dahulu (tanpa input URL teks manual).
- Field kontrak API memakai `snake_case`; label status UI memakai Bahasa Indonesia.
- Jangan pernah commit `.env`, secret server, client secret OAuth, atau token.
