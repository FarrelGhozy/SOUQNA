# 6. Aturan Bisnis

> Disarikan dari §9. Backend adalah sumber kebenaran; mock harus meniru hasil
> akhirnya. Gap mock dicatat di `docs/implementation-audit.md`.

## 6.1 Harga & stok

- Harga dari DB (backend real); mock: harga dari `frontend/src/mocks/products.json` / `flutter/assets/mocks/products.json`, bukan input user.
- Stok ≥0. Checkout validasi semua varian dulu, lalu buat order dalam 1 transaksi.
- Strategi: kurangi saat checkout sukses; kembalikan saat reject/cancel
  (atomik, sekali saja).
- Tolakan 1 toko → stok toko itu kembali, order lain jalan terus.
- Gagal → tanpa order setengah jadi / stok terpotong sebagian.

## 6.2 Total order

```text
item_subtotal = SUM(unit_price_snapshot * qty)
order_total   = item_subtotal - allocated_discount + delivery_fee
```

- `delivery_fee = 0` untuk pickup; selain itu ikut config toko saat checkout lalu
  di-snapshot.
- Voucher dialokasikan proporsional per order agar jumlah klop dengan total
  checkout; pembulatan di toko terakhir.
- Pembulatan konsisten IDR, dihitung backend (`checkout.pricing.ts`) dan helper mock (`frontend/src/utils/format.ts`, `frontend/src/utils/pricing.ts`, `flutter/lib/core/utils/money.dart`).

## 6.3 Voucher

- Code case-insensitive (normalisasi upper). Cek aktif, masa berlaku, min
  subtotal, limit, max discount — di backend.
- 1 voucher per checkout, tanpa gabung. User tidak bisa bikin voucher.
- Increment `used_count` dalam transaksi (cegah race).
- Voucher tidak boleh menurunkan total di bawah 0.

## 6.4 Kepemilikan & scoping data

| Data | Aturan |
|---|---|
| Cart | Per user; user A tidak melihat cart user B |
| Order pembeli | Hanya `buyer_id` = user aktif |
| Order merchant | Hanya order untuk toko miliknya |
| Detail order/checkout | Pembeli pemilik, merchant terkait, atau admin |
| Mutasi produk/varian/stok | Hanya pemilik toko |
| Review | Hanya order-item completed milik sendiri |
| Wishlist | Per user, unik `(user_id, product_id)` |
| Chat | Hanya peserta thread |

Aturan di atas sudah diterapkan di backend maupun di adapter mock web (`frontend/src/mocks/adapter/*`) dan Flutter (`flutter/lib/core/services/*`).

## 6.5 Status order & COD

- `pending_merchant_confirmation` → `accepted` → `ready_for_pickup` /
  `out_for_delivery` → `received_by_buyer` → `completed`.
- `rejected`/`cancelled` adalah akhir lain. Cancel hanya saat pending.
- `completed` = `received_by_buyer` + `payment_status=paid`.
- `payment_status`: `unpaid` / `paid`; `payment_method` selalu `cod`.
- Merchant hanya menandai `paid` setelah menerima tunai.
- Stok kembali saat reject/cancel, sekali saja (idempotent).

## 6.6 Metrik dashboard

Agar angka tidak menyesatkan:

- **Pendapatan terverifikasi** = total order `paid`/`completed`.
- **Pending** = order belum lunas, ditampilkan terpisah.
- **GMV** (opsional) = total order non-cancelled, diberi label jelas.
- Jangan mencampur pending ke “pendapatan”.

Dashboard merchant (`MerchantDashboardPage.tsx` & `merchant_dashboard_screen.dart`) sudah menghitung pendapatan hanya dari order `status === 'completed' && payment_status === 'paid'`.

## 6.7 Hapus akun & anonimisasi (backend)

- Jangan cascade hapus order/order-item selesai.
- Urutan: tangani order aktif → tolak hapus bila ada order berjalan → nonaktifkan toko/produk → anonimisasi snapshot PII → cabut `sessions` & hapus akun Better Auth via Prisma (`admin-moderation.service.ts`) → tolak sesi lama.
- Tanpa blacklist email; daftar ulang = identitas baru.
- `ResetPasswordPage.tsx` dan `DELETE /admin/users/:id` (plus `adminMock.deleteAdminUser`) sudah tersedia; alur `adminService.sendPasswordRecovery` masih mock-only (lihat `docs/implementation-audit.md`).
