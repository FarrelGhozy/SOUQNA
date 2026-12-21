# flutter/AGENTS.md

## Stack

Flutter Android + Web + Dio (dual-mode mock/real via `--dart-define-from-file=.env`).
Default di kode (`AppConfig.useMock`) adalah `true` agar test offline/CI aman;
konfigurasi lokal di `flutter/.env` (gitignored, template di `flutter/.env.example`)
mengatur `USE_MOCK=false` untuk backend real Bun + Elysia + Prisma + MySQL + **Better Auth**.
Tanpa dependensi Supabase.

## Perintah

```sh
flutter pub get
flutter analyze
flutter test

# Jalankan mode Web (cookie withCredentials: true)
flutter run -d chrome --web-port=8080 --dart-define-from-file=.env

# Build APK Android debug (Tailscale/LAN cleartext diizinkan di src/debug & src/profile)
flutter build apk --debug --dart-define-from-file=.env

# Uji Google OAuth di HP fisik via USB (karena Google menolak redirect IP privat/Tailscale)
adb reverse tcp:3000 tcp:3000
flutter run -d <device_id> --dart-define=USE_MOCK=false \
  --dart-define=API_BASE_URL=http://localhost:3000/api/v1 \
  --dart-define=OAUTH_SCHEME=souqna
```

Versi SDK terpasang di mesin dev: Flutter `3.47.9` / Dart `3.13.7`.
Selalu cantumkan hasil output nyata saat mengklaim `analyze`/`test`/`build` lolos.

## Struktur aktual

```text
lib/
├── main.dart
├── app/
│   ├── app.dart                  # MaterialApp + AppTheme Biru UNIDA
│   └── bottom_nav.dart           # BottomNavigationBar (<768px) / NavigationRail (>=768px) + app_links OAuth
├── core/
│   ├── api/api_client.dart       # Facade tipis yang mendelegasikan ke 8 services
│   ├── auth/mock_auth.dart       # Sesi + TokenStorage + persistensi override profil
│   ├── config/app_config.dart    # Baca --dart-define (USE_MOCK, API_BASE_URL, OAUTH_SCHEME, GOOGLE_WEB_CLIENT_ID)
│   ├── mappers/                  # auth_mapper.dart, order_mapper.dart
│   ├── mocks/mock_store.dart     # Persistensi cart/stock/voucher/wishlist/store lokal
│   ├── models/app_models.dart
│   ├── network/                  # api_exception, dio_client, token_storage, dio_adapter_{stub,web}
│   ├── services/                 # auth, catalog, cart, checkout, orders, merchant, social, admin, upload
│   ├── state/app_state.dart      # CartState, WishlistState, ChatState
│   └── utils/                    # chat_helpers, date_id, image_compressor, money, rating
├── features/
│   ├── auth/screens/             # login, register, reset_password, profile
│   ├── catalog/screens/          # home, search, product_detail, store_detail
│   ├── cart/screens/             # cart, checkout, checkout_success
│   ├── orders/screens/           # orders, order_detail, merchant_orders
│   ├── merchant/screens/         # become_merchant, dashboard, product_list, product_form, store_profile
│   ├── wishlist/screens/         # wishlist
│   ├── splash/screens/           # splash
│   └── chat/                     # screens/ + widgets/ (thread list, message list, floating sheet/modal)
└── shared/
    ├── theme/app_theme.dart      # ColorScheme Biru UNIDA, font Plus Jakarta Sans, label Indonesia
    └── widgets/                  # responsive_layout, product_card, product_image, hero_banner_carousel,
                                  # order_tracking_stepper, status_badge, app_avatar, app_alert, app_toast,
                                  # confirm_dialog, empty_state, image_upload_field, skeleton_box, souqna_logo
```

Seed data dummy Flutter berada di `assets/mocks/*.json` (mirror `frontend/src/mocks/*.json`),
6 avatar civitas `.png` di `assets/images/avatars/`, dan font OFL `Plus Jakarta Sans`
di `assets/fonts/`.

## Aturan

- Parity dengan `frontend/src/mocks/`: id/slug/nama/harga/stok/status sama persis.
- Navigasi 5 tab pembeli: Beranda, Cari, Keranjang, Pesanan, Akun (adaptif:
  `BottomNavigationBar` di `< 768px` atau tinggi `< 520px` seperti HP landscape dengan `AppBar` `48px`,
  dan `NavigationRail` underline emas `2px` tanpa pill di tablet/desktop `>= 768px && height >= 520px`).
  Merchant via menu akun. Admin disembunyikan (prioritas web).
- Media & kompresi: seluruh unggahan logo toko, foto produk, dan foto profil kustom memakai
  `image_picker` + `ImageCompressor` (`flutter_image_compress` → `image/webp`) + `UploadService` +
  `ImageUploadField`. Tanpa input URL teks manual.
- Widget hanya mengakses data lewat `core/api/api_client.dart` / services / state
  notifiers. Dilarang akses mock JSON langsung dari widget.
- Auth lewat `core/auth/mock_auth.dart` + `core/services/auth_service.dart`
  (Better Auth `/auth/sign-in/email`, `/auth/sign-up/email`, `/auth/sign-out`,
  `/auth/request-password-reset`, `/auth/reset-password`, `/auth/change-password`;
  Google Sign-In hybrid: Android memakai SDK native `google_sign_in: ^7.2.0`
  (Credential Manager + `GOOGLE_WEB_CLIENT_ID` → `idToken` ke `/auth/sign-in/social`),
  Web tetap redirect OAuth Better Auth; bridge `souqna://auth/callback` dipertahankan
  sementara sebagai fallback).
- IDR: `NumberFormat.currency(locale: 'id_ID', symbol: 'Rp', decimalDigits: 0)`.
  Tanggal WIB mengikuti helper `date_id.dart`.
- Gambar memakai `ProductImage` / `AppAvatar` dengan fallback error (`errorBuilder`).
- Tanpa secret server di `.env` Flutter, `--dart-define`, atau source klien.

## Dual-Mode (Real vs Mock)

- **Branch Real (`USE_MOCK=false`)**:
  - Terintegrasi ke backend Elysia + Better Auth lewat `DioClient` (header Bearer +
    rotasi `set-auth-token` di mobile; `BrowserHttpClientAdapter(withCredentials: true)` di Web)
    untuk seluruh 9 service (`auth`, `catalog`, `cart`, `checkout`, `orders`,
    `merchant`, `social`, `admin`, `upload`).
  - Android HTTP cleartext hanya diaktifkan pada `android/app/src/debug/` dan
    `src/profile/` (`network_security_config.xml`) agar pengujian via IP Tailscale/LAN
    bebas dilakukan; build `release` tetap HTTPS-only.
- **Branch Mock-First (`USE_MOCK=true`)**:
  - Transaksi keranjang multi-toko, stok, kuota voucher `used_count`, checkout COD,
    timeline order 4-tahap (`RECEIVED_BY_BUYER` terpisah dari `markPaid`), wishlist,
    ulasan, dan chat pesan 7 hari dipersistensikan lokal per-user lewat `MockStore`
    + `SharedPreferences`.

## Tema & UI

- Token warna/tipografi/komponen: `../docs/design-system.md`.
- Gunakan `lib/shared/theme/app_theme.dart`; jangan taruh raw `Color(0x...)` atau
  `withOpacity` (pakai `withValues(alpha:)`).
- Palette: navy `#0B2A4A`, blue `#1E6091`, blue-hover `#164E77`, gold `#D4AF37`,
  bg `#F1F5F9`, text `#0F172A`.
- Dilarang memakai ikon/elemen visual bernuansa AI, pill status/tag, kotak pembungkus ikon, atau garis aksen warna samping/atas kartu.
- Status order/pembayaran/pemenuhan memakai label Indonesia sebagai teks berwarna lewat `AppTheme` / `StatusBadge`, bukan enum mentah.
- Semua layar data wajib punya loading/empty/error/success state dan responsif
  simetris di portrait HP (`360–412px`), landscape HP (`800×360`, `844×390`, `915×412`), tablet (`768–1024px`), dan desktop (`1280px`).
