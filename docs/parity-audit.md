# Parity Audit — Web ↔ Flutter

Tanggal audit diperbarui: 2026-12-21. Admin (M7) web-only by design; Android tidak wajib parity admin.

## Status Klaim

| Klaim | Status | Bukti |
|---|---|---|
| ID kategori/toko/produk/varian sama | Terverifikasi | `./scripts/demo-e2e.sh` (24 prod, 4 store, 5 cat, 42 var) |
| Status & harga varian mock sama | Terverifikasi | `./scripts/demo-e2e.sh` |
| Perilaku cart/checkout/order/voucher | Terverifikasi unit test | Web `bun test` (66/66) & Flutter `flutter test` (30/30) |
| Kompresi WebP client-side + upload S3 | Terintegrasi | Web `image-compressor.ts` + `ImageUploadField.tsx`; Flutter `image_compressor.dart` + `image_upload_field.dart` + `upload_service.dart` |
| Logo toko tampil di halaman publik/produk | Terintegrasi | Web `StoreDetailPage`/`ProductDetailPage`; Flutter `store_detail_screen`/`product_detail_screen` |
| Auth Better Auth + Google Sign-In hybrid | Terintegrasi | Web cookie/`set-auth-token` + OAuth; Flutter `google_sign_in` v7.2 Android (`idToken`) + OAuth Web + bridge `/mobile/oauth-callback` |
| UI bersih & responsif portrait/landscape | Terverifikasi | Navbar underline emas, tanpa pill status/kotak ikon/stripe warna, `responsive_layout_test.dart` (`360–1280px` + landscape `800×360`/`844×390`/`915×412`) |
| Admin parity | Tidak wajib | Web-only by design (8 halaman) |

## Data (wajib sama)

| Aspek | Web | Flutter | Status |
|---|---|---|---|
| Kategori/Toko/Produk/Varian | `frontend/src/mocks/*.json` | `flutter/assets/mocks/*.json` | 5 cat, 4 store, 24 prod, 42 var (parity terverifikasi `demo-e2e.sh`) |
| Gambar produk | `frontend/public/images/products/` | `flutter/assets/images/products/` | **24 file `.jpg`** identik + fallback error |
| Avatar civitas | `frontend/public/images/avatars/*.svg` | `flutter/assets/images/avatars/*.png` | 6 avatar identik (konversi 256×256 `.png`) |
| Rating `ProductCard` | Deterministik dari ID produk | `core/utils/rating.dart` (deterministik) | Parity sementara dengan FE; detail produk sudah memakai rating ulasan riil |

## Layar & Fitur M1–M7

| Milestone | Web | Flutter | Status |
|---|---|---|---|
| M1 katalog | Home, Search (`/categories` → redirect `/search`), Product, Store | Home, Search, ProductDetail, StoreDetail | Ada + responsif + logo toko |
| M2 auth | Login/Register/Reset/Profile + guards + Google OAuth | Login/Register/Reset/Profile + guard tab + Google Sign-In native v7.2 | Ada + Better Auth + 6 avatar + upload WebP |
| M3 cart/checkout | Cart, Checkout, Success | Cart, Checkout, Success | Ada + isolasi per-user + auto-recalc + sembunyikan antar jika off |
| M4 orders/COD | Orders, OrderDetail, MerchantOrders | Orders, OrderDetail, MerchantOrders | Ada + stepper 4 tahap + `RECEIVED_BY_BUYER` terpisah dari `markPaid` |
| M5 merchant | Become, Dashboard, Products, Form, Store | Become, Dashboard, ProductList, ProductForm, StoreProfile | Ada + KPI `completed+paid` + toggle `isActive` + upload WebP S3 |
| M6 pendukung | Wishlist, Chat, Review, Voucher | Wishlist, Chat (sheet/modal responsif), Review, Voucher | Ada + auto-purge 7 hari + `round100` & `usage_limit` |
| M7 admin | **8 halaman** (Dashboard, Users, Stores, Categories, Products, Orders, Vouchers, Audit Logs) | Tidak ada | By design |

## Gap Tersisa

1. Rating pada `ProductCard` masih deterministik (mengikuti FE saat ini); detail produk sudah memakai rating ulasan riil.
2. Kontrak `POST /uploads` mismatch (`sizeBytes`/`mimeType` di backend vs `size`/`mime_type` di `api-spec/` & web) — tercatat di [implementation-audit.md](implementation-audit.md).
3. `admin/categories` CRUD dan `adminService.sendPasswordRecovery` belum ada di backend (masih fallback mock).
4. Uji visual/interaktif manual di perangkat Android fisik saat HP tersambung USB (`adb reverse tcp:3000 tcp:3000 && adb install -r flutter/build/app/outputs/flutter-apk/app-debug.apk`).
