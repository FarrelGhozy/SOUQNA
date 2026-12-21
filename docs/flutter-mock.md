# Strategi Dual-Mode & Mock Android/Web (Flutter)

Flutter memantulkan web (`frontend/`) untuk data, status, aturan transaksi, dan
tema Biru UNIDA Gontor. Mendukung **dual-mode**: mock-first (`USE_MOCK=true`,
default di kode untuk test offline/CI) dan backend nyata (`USE_MOCK=false`,
Bun + Elysia + Prisma + MySQL + **Better Auth**).

## 1. Lokasi dan tanggung jawab

```text
flutter/lib/
├── main.dart
├── app/
│   ├── app.dart                 # MaterialApp + AppTheme Biru UNIDA
│   └── bottom_nav.dart          # BottomNavigationBar (<768px) / NavigationRail (>=768px) + deep link OAuth
├── core/
│   ├── api/api_client.dart      # Facade tipis yang mempertahankan kontrak lama
│   ├── auth/mock_auth.dart      # Sesi + TokenStorage + persistensi override profil
│   ├── config/app_config.dart   # Konfigurasi --dart-define (USE_MOCK, API_BASE_URL, OAUTH_SCHEME, GOOGLE_WEB_CLIENT_ID)
│   ├── mappers/                 # auth_mapper.dart, order_mapper.dart
│   ├── mocks/mock_store.dart    # Persistensi cart/stock/voucher/wishlist/store lokal
│   ├── models/app_models.dart
│   ├── network/                 # api_exception, dio_client, token_storage, dio_adapter_{stub,web}
│   ├── services/                # auth, catalog, cart, checkout, orders, merchant, social, admin, upload
│   ├── state/app_state.dart     # CartState, WishlistState, ChatState
│   └── utils/                   # chat_helpers, date_id, image_compressor, money, rating
├── features/
│   ├── auth/screens/            # login, register, reset_password, profile
│   ├── catalog/screens/         # home, search, product_detail, store_detail
│   ├── cart/screens/            # cart, checkout, checkout_success
│   ├── orders/screens/          # orders, order_detail, merchant_orders
│   ├── merchant/screens/        # become_merchant, dashboard, product_list, product_form, store_profile
│   ├── wishlist/screens/
│   ├── splash/screens/
│   └── chat/                    # screens/ + widgets/ (thread list, message list, floating sheet/modal)
└── shared/
    ├── theme/app_theme.dart     # Token warna Biru UNIDA, Plus Jakarta Sans, label Indonesia
    └── widgets/                 # responsive_layout, product_card, product_image, hero_banner_carousel,
                                 # order_tracking_stepper, status_badge, app_avatar, app_alert, app_toast,
                                 # confirm_dialog, empty_state, image_upload_field, skeleton_box, souqna_logo
```

Asset lokal berada di `flutter/assets/mocks/*.json` (mirror `frontend/src/mocks/*.json`),
`flutter/assets/images/products/` (**24 gambar produk** `.jpg`), `flutter/assets/images/avatars/`
(6 avatar civitas `.png` 256×256), dan `flutter/assets/fonts/` (`Plus Jakarta Sans` OFL).

## 2. Aturan parity & responsif

- ID/slug/nama/harga/stok/status sama persis dengan `frontend/src/mocks/`.
- Navigasi 5 tab pembeli: Beranda, Cari, Keranjang, Pesanan, Akun. Mode penjual
  (`sellerMode` + `hasStore`) beralih ke Ringkasan, Produk, Pesanan, Toko, Pasar.
- Breakpoint adaptif (`responsive_layout.dart`):
  - `< 768px` atau tinggi `< 520px` (termasuk HP landscape `800×360`, `844×390`, `915×412`): `BottomNavigationBar` (`AppBar` `48px` di landscape pendek), grid produk 2 kolom, filter & chat adaptif/scrollable.
  - `>= 768px && height >= 520px`: `NavigationRail` underline emas `2px` tanpa pill, konten terpusat simetris (`ResponsiveContent`),
    grid 3–5 kolom (`AdaptiveProductGrid`), modal chat terpusat (`maxWidth: 460`).
- `ProductCard` memakai helper `core/utils/rating.dart` untuk menampilkan rating dan jumlah ulasan riil (`rating` & `review_count` dari API/mock), atau `"Belum ada ulasan"` bila belum ada ulasan.
- Widget hanya lewat `api_client.dart` / services / state notifiers.
- Format IDR: `NumberFormat.currency(locale: 'id_ID', symbol: 'Rp', decimalDigits: 0)`.
- Tanggal Asia/Jakarta mengikuti `date_id.dart` (`DateTime.tryParse` aman).
- Gambar: `ProductImage` dan `AppAvatar` selalu punya fallback error (`errorBuilder`).

## 3. Persistensi & Better Auth

| Data | Persist? | Catatan |
|---|---|---|
| Token sesi Better Auth | Ya | `TokenStorage` + rotasi header `set-auth-token` (mobile) atau cookie `withCredentials: true` (Web) |
| Google OAuth / Sign-In | Ya (real) | Android: SDK native `google_sign_in: ^7.2.0` (`GOOGLE_WEB_CLIENT_ID` → `idToken`); Web: redirect OAuth Better Auth; bridge `souqna://auth/callback` disimpan sementara sebagai fallback |
| User baru & override profil | Ya (mock) | JSON map terstruktur di `SharedPreferences` via `MockAuth` |
| `hasStore`/`store_id` & role | Ya | Diperbarui lewat `GET /me` (real) dan JSON override `MockAuth` (mock) |
| `sellerMode` per-user | Ya | `souqna:seller-mode:<userId>` |
| Cart, stock, voucher `used_count`, wishlist, store override | Ya (mock) | Dikelola terpusat oleh `MockStore` per-user di `SharedPreferences` |

Catatan OAuth di HP fisik: Google menolak redirect URI ke IP privat/Tailscale
(`http://100.64.0.24:3000`). Gunakan Tailscale untuk uji API umum, atau
`adb reverse tcp:3000 tcp:3000` dengan `API_BASE_URL=http://localhost:3000/api/v1`
untuk menguji alur Google OAuth di HP fisik.

## 4. Verifikasi & build

```bash
cd flutter && flutter analyze && flutter test
cd flutter && flutter build apk --debug --dart-define-from-file=.env
./scripts/demo-e2e.sh
```

Hasil verifikasi terakhir (2026-12-21):
- `flutter analyze`: **No issues found!**
- `flutter test`: **30/30 All tests passed!** (termasuk matriks portrait/landscape `360–1280px` & `image_compressor_test.dart`)
- `flutter build web --dart-define-from-file=.env`: sukses (`build/web`)
- `flutter build apk --debug --dart-define-from-file=.env`: sukses (`build/app/outputs/flutter-apk/app-debug.apk`, tanpa NDK)
- `./scripts/demo-e2e.sh`: **LOLOS** (parity mock, zero secrets, OpenAPI 71 endpoint)

## 5. Tema UNIDA Gontor

- `lib/shared/theme/app_theme.dart` dengan `ColorScheme` eksplisit + `Plus Jakarta Sans`.
- Palette: navy `#0B2A4A`, blue `#1E6091`, blue-hover `#164E77`, gold `#D4AF37`,
  bg `#F1F5F9`, text `#0F172A`.
- Tanpa raw `Color(0x...)` atau `withOpacity` di luar `app_theme.dart`.
- Detail mapping: `docs/design-system.md`.
