# Produk & Keputusan Terkunci — SOUQNA

## 1. Ringkasan Produk

SOUQNA adalah marketplace kampus dan UMKM civitas akademika Universitas Darussalam Gontor. Seluruh transaksi menggunakan **COD Kampus** (uang tunai saat serah terima di area kampus atau diantar merchant), tanpa payment gateway atau kurir pihak ketiga.

## 2. Stack Aktif (Pasca-M26)

| Lapisan | Teknologi |
|---|---|
| Web Frontend | React `19.3.1`, Vite `8.3.5`, React Router `7.18.5`, TypeScript `7.0.2`, Zustand `5.1.0`, Axios `1.21.0`, Bun `1.5.0` |
| Mobile & Web App | Flutter `3.47.9` / Dart `3.13.7`, Dio `5.11.1`, `google_sign_in` `7.2.0`, `image_picker` `1.2.4`, `flutter_image_compress` `2.5.1` |
| Backend REST API | Bun `1.5.0`, Elysia.js `1.4.32`, TypeBox, Prisma ORM `6.4.1`, MySQL `8.0` |
| Autentikasi | **Better Auth** `1.7.30` (Argon2id via `Bun.password`, cookie sesi + Bearer `set-auth-token`, Google OAuth Web & native `idToken` Android, reset password mandiri `/auth/request-password-reset`) |
| Media Storage | **S3-only, WebP-only** (`@aws-sdk/client-s3`) dengan kompresi client-side Web & Flutter dan validasi magic bytes di server |
| Kontrak API | Single Source of Truth di [../api-spec/README.md](../api-spec/README.md) (OpenAPI 3.1.0 + Bruno OpenCollection YAML) |
| Tema Visual | Biru UNIDA Gontor (`#0B2A4A`, `#1E6091`, `#D4AF37`) — [design-system.md](design-system.md) |

## 3. Keputusan Produk yang Dikunci

1. **COD saja**: metode bayar tunggal `COD`; status pelunasan terpisah (`unpaid` / `paid`). Penyelesaian pesanan membutuhkan 2 langkah eksplisit (`confirm-received` oleh pembeli → `mark-paid` oleh penjual).
2. **1 akun maksimal 1 toko**: setiap pengguna dapat bertindak sebagai pembeli sekaligus membuka satu gerai merchant (peralihan mode terpusat di halaman profil `/me`).
3. **Multi-toko split checkout**: 1 checkout dengan keranjang dari N toko otomatis dipecah menjadi N pesanan per toko dengan alokasi diskon voucher proporsional dibulatkan `round100`.
4. **Reset password mandiri**: pengguna mengajukan reset password melalui `POST /api/v1/auth/request-password-reset` (token diverifikasi via `POST /api/v1/auth/reset-password`).
5. **Seluruh unggahan gambar WebP-only ke S3**: logo toko, foto produk, dan foto profil kustom dikompres di klien menjadi `image/webp` dan diunggah langsung ke `POST /api/v1/uploads` tanpa input URL teks manual.
6. **Tanpa elemen visual bernuansa AI**: tidak ada logo/ikon AI, pill status/tag hero, kotak pembungkus ikon, atau garis aksen warna samping/atas pada kartu.
7. **Data historis immutable**: item order dan identitas serah terima disimpan sebagai snapshot; penghapusan produk yang sudah memiliki order berubah menjadi `HIDDEN`.

## 4. Di Luar Scope Saat Ini

- Payment gateway digital (QRIS/VA/e-wallet), kurir pihak ketiga, push notification real-time, fitur AI, multi-toko per akun, dan migrasi `admin/categories` / `sendPasswordRecovery` live (tercatat di [implementation-audit.md](implementation-audit.md)).
