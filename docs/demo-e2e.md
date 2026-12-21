# Demo E2E — Web + Flutter (Dual-Mode)

Alur wajib: search → login → toko → produk → cart 2 toko → checkout → proses
2 merchant → COD selesai → review/wishlist/chat → voucher → admin.

Untuk daftar akun seeder backend lengkap, lihat [demo-accounts.md](demo-accounts.md).

Reset data demo **mode mock**:
```js
// DevTools console web
Object.keys(localStorage)
  .filter((k) => k.startsWith('souqna:'))
  .forEach((k) => localStorage.removeItem(k));
location.reload();
```
Flutter mock: clear app data / uninstall lalu install ulang.
*(Jangan reset DB MySQL live bila menyimpan akun Google nyata.)*

## 1. Web (`http://localhost:5173`)

```bash
cd frontend && bun install && bun run dev
```

| Langkah | Aksi | Harapan |
|---|---|---|
| 1 Search | Buka `/search`, ketik `geprek`, filter kategori Makanan, sort termurah | `prod-01` muncul, pagination jalan, empty state bila `q=zzzz` |
| 2 Login | `/login` dengan akun demo (contoh `budi@kampus.ac.id` / `password123`) atau Google OAuth (mode real) | Sesi tersimpan, guard `/cart` lolos |
| 3 Toko | `/stores/store-01` aktif (logo tampil bila diunggah); `/stores/store-04` nonaktif | Produk toko tampil; toko nonaktif tidak bisa checkout |
| 4 Produk | `/products/prod-01` pilih varian (`var-01b` stok `0` = habis), cek kartu toko | Harga/stok per varian sinkron, tombol disable bila varian habis/nonaktif |
| 5 Cart 2 toko | Tambah varian dari 2 toko aktif, buka `/cart` ubah qty/hapus | Terkelompok per toko, terisolasi per user, blokir stok kurang |
| 6 Checkout | `/checkout`: toko-01 `merchant_delivery` + lokasi, toko-02 `pickup`, kode `HEMAT5K` → Buat pesanan | 1 checkout → N orders, cart kosong, `handover_location` tersimpan per order |
| 7 Proses merchant | Login `siti@kantin.id` / `password123` → `/merchant/orders` → accept → ready/out-for-delivery → `mark-paid` | Transisi legal saja; upload logo toko / foto produk otomatis terkompres ke **WebP** S3 |
| 8 COD selesai | Login pembeli → `/orders/:id` → Konfirmasi Terima | `completed` hanya bila `received_by_buyer` + `payment_status=paid` |
| 9 Review/wishlist/chat | Order completed → beri ★5 (1/item); produk → wishlist; `/chat` kirim pesan | Validasi 1–5; pesan > 7 hari disembunyikan/dipuge |
| 10 Voucher+admin | Coba `KADALUARSA` (tolak) → login `admin@souqna.id` (password dari `backend/.env` / default `password123` di mock) → `/admin/vouchers` & `/admin/audit-logs` | Validasi kupon & log audit tercatat |

## 2. Flutter (Android & Web)

```bash
cd flutter && cp .env.example .env && flutter pub get
flutter run -d chrome --web-port=8080 --dart-define-from-file=.env
# atau Android USB:
adb reverse tcp:3000 tcp:3000 && flutter run --dart-define-from-file=.env
```

Navigasi 5 tab: **Beranda → Cari (`SearchScreen`) → Keranjang → Pesanan → Akun**.
Ulangi langkah 1–9 (termasuk cek HP landscape `800×360` / `844×390` tanpa overflow kuning-hitam, dan upload foto WebP via `ImageUploadField`).

## 3. Cek Otomatis

```bash
cd backend && bun run verify
cd frontend && bun run verify
cd flutter && flutter analyze && flutter test
./scripts/demo-e2e.sh
```

`./scripts/demo-e2e.sh` memeriksa parity ID, status produk, harga varian mock web↔Flutter, larangan import `mocks/` langsung dari UI, zero secrets di klien, kontrak API `api-spec/`, dan `frontend` `bun run verify`.
