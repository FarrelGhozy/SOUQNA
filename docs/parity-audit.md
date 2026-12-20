# Parity Audit — Web ↔ Flutter

Tanggal audit diperbarui: 2026-12-20. Admin (M7) web prioritas; Android opsional —
tidak wajib parity.

## Status klaim

| Klaim | Status | Bukti |
|---|---|---|
| ID kategori/toko/produk/varian sama | Terverifikasi | `./scripts/demo-e2e.sh` (24 prod, 4 store, 5 cat, 42 var) |
| Status & harga varian mock sama | Terverifikasi | `./scripts/demo-e2e.sh` (27 harga varian & status parity) |
| Perilaku cart/checkout/order/voucher | Terverifikasi unit test | Web `bun test` (62/62) & Flutter `flutter test` (19/19) |
| Tema Biru UNIDA & font Plus Jakarta Sans | Terverifikasi | `AppTheme` tanpa raw hex/`withOpacity`, 6 avatar `.png` lokal |
| Auth Better Auth + Google OAuth | Terintegrasi | Web cookie/`set-auth-token`, Flutter `DioClient` + `app_links` bridge `GET /api/v1/mobile/oauth-callback` |
| Responsif HP/tablet/desktop | Terverifikasi widget test | `product_card_test.dart` (`360–1280px`) & `responsive_layout_test.dart` |
| Admin parity | Tidak wajib | Web-only by design |

## Data (wajib sama)

| Aspek | Web | Flutter | Status |
|---|---|---|---|
| Kategori/Toko/Produk/Varian | `frontend/src/mocks/*.json` | `flutter/assets/mocks/*.json` | ID, status, dan harga varian terverifikasi sama oleh `demo-e2e.sh` |
| Gambar produk | `frontend/public/images/products/` | `flutter/assets/images/products/` | 27 file identik + fallback error |
| Avatar civitas | `frontend/public/images/avatars/*.svg` | `flutter/assets/images/avatars/*.png` | 6 avatar identik (konversi 256×256 `.png`) |
| Rating `ProductCard` | Deterministik dari ID produk | `core/utils/rating.dart` (deterministik) | Parity sementara dengan FE; catat sebagai sintetis sampai diganti ulasan riil |

## Layar M1–M6

| Milestone | Web | Flutter | Status |
|---|---|---|---|
| M1 katalog | Home, Search, Category, Product, Store | Home, Search, CategoryList, ProductDetail, StoreDetail | Ada + responsif + filter drawer/modal |
| M2 auth | Login/Register/Reset/Profile + guards | Login/Register/Reset/Profile + guard tab + Google OAuth | Ada + Better Auth + pemilih 6 avatar |
| M3 cart/checkout | Cart, Checkout, Success | Cart, Checkout, Success | Ada + isolasi per-user + auto-recalc + sembunyikan antar jika off |
| M4 orders/COD | Orders, OrderDetail, MerchantOrders | Orders, OrderDetail, MerchantOrders | Ada + stepper 4 tahap + `RECEIVED_BY_BUYER` terpisah dari `markPaid` |
| M5 merchant | Become, Dashboard, Products, Form, Store | Become, Dashboard, ProductList, ProductForm, StoreProfile | Ada + KPI terverifikasi `completed+paid` + toggle `isActive` varian |
| M6 pendukung | Wishlist, Chat, Review, Voucher | Wishlist, Chat (sheet/modal responsif), Review, Voucher | Ada + auto-purge 7 hari + `round100` & `usage_limit` |
| M7 admin | 7 halaman | Tidak ada | By design |

## Gap tersisa

1. Rating pada `ProductCard` masih deterministik (mengikuti FE saat ini); layar detail produk sudah memakai rating ulasan riil.
2. Google OAuth di HP fisik tidak mendukung redirect URI IP privat/Tailscale (`100.64.0.24`), sehingga pengujian OAuth di HP fisik membutuhkan `adb reverse tcp:3000 tcp:3000`.
3. Pengujian visual manual di HP fisik / Web Chrome mode live tetap disarankan saat rilis.

## Verifikasi ulang

```bash
cd backend && bun run verify
cd frontend && bun run verify
cd flutter && flutter analyze && flutter test
cd flutter && flutter build apk --debug --dart-define-from-file=.env
./scripts/demo-e2e.sh
```

Checklist manual minimum:

- [x] Harga, status, dan ID produk/varian parity diverifikasi script.
- [x] Alur cart 2 toko → checkout → 1 checkout N order diuji otomatis (web & Flutter).
- [x] Transisi COD legal/ilegal & pemisahan `RECEIVED_BY_BUYER` vs `markPaid` diuji.
- [x] Label status Bahasa Indonesia (`StatusBadge` / `AppTheme`) dan format IDR/WIB.
- [x] Tidak ada import mock langsung dari UI.
- [x] Tidak ada secret di klien.
- [ ] Uji visual manual interaktif di HP fisik via ADB (build & install siap).
