[← Kembali ke README Root](../README.md)

# `flutter/` — SOUQNA Android & Web App

<p>
  <img src="https://img.shields.io/badge/Flutter_3.47-02569B?style=for-the-badge&logo=flutter&logoColor=white" alt="Flutter 3.47">
  <img src="https://img.shields.io/badge/Dart_3.13-0175C2?style=for-the-badge&logo=dart&logoColor=white" alt="Dart 3.13">
  <img src="https://img.shields.io/badge/Android_APK-3DDC84?style=for-the-badge&logo=android&logoColor=black" alt="Android APK">
  <img src="https://img.shields.io/badge/Google_Sign--In_v7.2-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Google Sign-In">
  <img src="https://img.shields.io/badge/Dio_5-0F3557?style=for-the-badge" alt="Dio 5">
  <img src="https://img.shields.io/badge/WebP_Compress-569A31?style=for-the-badge" alt="WebP Compress">
</p>

Aplikasi mobile Android & Flutter Web untuk marketplace kampus SOUQNA, dikembangkan untuk mata kuliah **Android Lanjutan** sekaligus membangun distribusi **APK Android**. Terhubung ke satu backend (`../backend/`) dan kontrak API (`../api-spec/`) yang sama dengan versi web [`../frontend/`](../frontend/README.md), tanpa dependensi Supabase maupun NDK.

---

## 1. Environment & Konfigurasi

Salin template `flutter/.env.example` menjadi `flutter/.env` (tidak di-commit ke Git):

```sh
cd flutter
cp .env.example .env
flutter pub get
```

Variabel publik di `flutter/.env` (tanpa secret server):

| Variabel | Keterangan |
|---|---|
| `API_BASE_URL` | `http://localhost:3000/api/v1` (Web Chrome / Android USB + `adb reverse`), `http://10.0.2.2:3000/api/v1` (emulator), atau URL backend produksi (`https://api-souqna.utc.web.id/api/v1`). |
| `USE_MOCK` | `false` untuk backend nyata, `true` untuk mode mock offline (`assets/mocks/*.json` + `SharedPreferences`). Default di kode adalah `true` agar test offline/CI aman. |
| `OAUTH_SCHEME` | Skema deep link fallback OAuth mobile (default `souqna`). |
| `GOOGLE_WEB_CLIENT_ID` | **Web Client ID publik** (sama dengan `GOOGLE_CLIENT_ID` di `backend/.env`) sebagai `serverClientId` untuk `google_sign_in` v7.2 di Android. |

---

## 2. Perintah Pengembangan & Build

```sh
# Analisis statis & seluruh unit/widget test (32 tests)
flutter analyze
flutter test

# Jalankan di browser web-server (memakai cookie withCredentials: true)
flutter run -d web-server --web-port=8080 --dart-define-from-file=.env

# Jalankan di HP fisik via USB (direkomendasikan untuk Google Sign-In & dev)
adb reverse tcp:3000 tcp:3000
flutter run --dart-define-from-file=.env

# Build Web & APK (debug / release)
flutter build web --dart-define-from-file=.env
flutter build apk --debug --dart-define-from-file=.env
flutter build apk --release --dart-define-from-file=.env

# Pasang APK ke HP USB
adb reverse tcp:3000 tcp:3000 && adb install -r build/app/outputs/flutter-apk/app-debug.apk
```

Versi SDK & rilis saat ini: **Flutter `3.47.9` / Dart `3.13.7`**, paket `1.2.0+3`. Rilis APK siap pasang tersedia di [GitHub Releases](https://github.com/FarrelGhozy/SOUQNA/releases).

---

## 3. Arsitektur Singkat

- **9 Service Modular (`lib/core/services/`)**: `auth`, `catalog`, `cart`, `checkout`, `orders`, `merchant`, `social`, `admin`, dan `upload` (diakses lewat facade `lib/core/api/api_client.dart` / state notifiers).
- **Google Sign-In Hybrid**:
  - **Android**: SDK native `google_sign_in: ^7.2.0` (Credential Manager + `GOOGLE_WEB_CLIENT_ID` → `idToken` dikirim ke `POST /api/v1/auth/sign-in/social`).
  - **Web**: redirect OAuth Better Auth (dengan bridge `GET /api/v1/mobile/oauth-callback` sebagai fallback mobile).
- **Kompresi WebP Client-Side**: `lib/core/utils/image_compressor.dart` (`image_picker` + `flutter_image_compress`) + widget `ImageUploadField` untuk upload logo toko, foto produk, dan foto profil kustom langsung ke S3 WebP.
- **Identitas Pemesan & Chat Multi-Peran**: halaman pesanan merchant menampilkan nama & kontak pemesan sebagai info utama (beserta tautan `Chat WA`), dan layar chat membedakan peran pembeli vs penjual dengan label pengirim jelas.
- **Navigasi Adaptif & Landscape Aman**: 5 tab pembeli (`Beranda`, `Cari`, `Keranjang`, `Pesanan`, `Akun`). Menggunakan `BottomNavigationBar` saat `< 768px` atau tinggi `< 520px` (termasuk HP landscape `800×360` / `844×390` dengan `AppBar` `48px`), dan `NavigationRail` underline emas di tablet/desktop.

---

## 4. Dokumen Acuan

- **Aturan agen Flutter**: [AGENTS.md](AGENTS.md)
- **Detail arsitektur mock & dual-mode**: [../docs/flutter-mock.md](../docs/flutter-mock.md)
- **Parity web ↔ Flutter**: [../docs/parity-audit.md](../docs/parity-audit.md)
- **Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)
