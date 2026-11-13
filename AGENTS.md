# AGENTS.md — SOUQNA

Aturan kerja agen di repo ini. Dibaca sebelum mengubah apa pun.

## 1. Bahasa & konteks

- Jawab singkat, teknis, Indonesia bila user Indonesia. Tanpa emoji kecuali diminta.
- Verifikasi dengan baca file + eksekusi (`bun`, tes) bila memungkinkan. Jangan klaim tanpa bukti.
- Jika dokumen dan code berbeda, catat di `docs/implementation-audit.md` lalu perbaiki lewat issue — jangan diam-diam menormalkan bug.

## 2. Prioritas saat ini

- **Fokus: `frontend/` + `flutter/` dengan data dummy.** `backend/` + `db/` stub — jangan implementasi backend/DB/Auth real kecuali user minta eksplisit.
- Fase M9–M12: dokumentasi/design system → correctness mock + UI web → Flutter/UX → quality/release.
- Acuan: `SOUQNA_MVP.md` (baseline) + `docs/*.md`. `TODO.md` adalah status kerja aktif.
- Tema visual: **Biru UNIDA Gontor** di `docs/design-system.md`. Jangan menambah warna brand baru tanpa memperbarui dokumen itu.

## 3. Perintah & runtime

- JS runtime = **Bun** (`bun install`, `bun run dev`, `bunx`). Dilarang campur `npm/npx` untuk `frontend/`/`backend/`.
- Web dev: `bun --bun vite` sesuai MVP. Flutter: `flutter pub get && flutter run` (SDK belum ada di mesin ini — buat struktur manual saja).
- Cek instruksi lokal (README/AGENTS per folder) sebelum perintah generik.
- Quality gate yang tersedia: `cd frontend && bun run build`, `bunx tsc --noEmit`, `./scripts/demo-e2e.sh`.
- Git commit: Lakukan commit lokal git otomatis per tahap/stage pengerjaan yang stabil (setelah lolos verify) dengan commit message deskriptif.

## 4. Struktur & file

- Jangan buat folder `apps/` atau `infra/` baru. Ikuti `docs/repo-structure.md`.
- Utamakan edit file ada daripada buat baru. Jangan buat file kecuali perlu.
- Route web terpusat `frontend/src/routes/router.tsx`; guard baca sesi mock lewat `mock-auth.currentSession()`.
- Parity data: `frontend/src/mocks/*` ↔ `flutter/lib/mocks/*` — ID/slug/harga/stok/status harus sama.
- Dokumentasi baru/berubah wajib masuk index `docs/README.md` dan, bila relevan, `TODO.md`.

## 5. Mock-first (wajib)

- UI dilarang import mock langsung — lewat `api-client` (`frontend/src/lib/api-client.ts`, `flutter/lib/core/api/api_client.dart`) yang return `Promise/Future` + `delay` simulasi.
- Field snake_case sama seperti kontrak API agar ganti ke backend nyata tinggal ganti transport.
- Harga/total/voucher dihitung helper (simulasi server), bukan dari input komponen.
- Gambar remote wajib ada `onError/errorBuilder` fallback.
- Status data mock tidak boleh bocor antar user: order/cart/ownership harus mengikuti aturan di issue #11.

## 6. Larangan

- Dilarang taruh secret di `VITE_*`, source Flutter, atau commit `.env`.
- Dilarang akses tabel bisnis langsung dari klien; semua lewat `api-client`.
- Dilarang perluas scope (push notif, payment digital, kurir, AI) sebelum M9–M12 stabil.
- Dilarang menggunakan logo, ikon, atau elemen visual bernuansa AI (seperti Sparkles/bintang AI, wand magic, robot, dsb.) di seluruh UI; SOUQNA adalah marketplace riil civitas kampus tanpa fitur AI.
- Dilarang mengklaim backend/Auth/DB/Google login selesai selama masih mock.
- Plan mode: jika aktif, diskusi saja, tulis rencana hanya di `/home/fazy/.opencode/plan` bila diminta.

## 7. Gaya kode & UI

- Komentar singkat, tanpa chain-of-thought panjang. Referensi file `path:line` saat tunjuk kode.
- Web: gunakan token di `frontend/src/styles/tokens.css` (target M10); jangan taruh hex langsung di page/component.
- Flutter: gunakan theme di `flutter/lib/shared/theme/app_theme.dart` (target M11), bukan `colorSchemeSeed` acak.
- Status order/pembayaran/pemenuhan memakai label Indonesia, bukan enum mentah.
- Sertakan loading/empty/error/success state untuk halaman yang memuat data.
- Jangan memakai `alert()` untuk feedback utama; gunakan toast/alert komponen.

## 8. Standar Flow & UX Web Frontend (M14)

### 8.1 Alur Kanonik Aplikasi (End-to-End)
1. **Discovery & Katalog**:
   - Header sticky: Brand Biru UNIDA + gradient bar, live search, shortcut kategori, counter badge keranjang live, akses profil pengguna dinamis (peralihan mode penjual/admin terpusat di halaman profil, bukan di navbar pembeli).
   - Home: Hero promo carousel interaktif (banner rotasi & navigasi dot), kategori pill cepat, section "Produk Terlaris & Rekomendasi" dengan badge promo, rating ⭐, wishlist toggle, dan tombol quick-add/pilih varian.
   - Pencarian: Filter drawer/sidebar responsif (kategori, filter harga min-max, rating bintang, metode penyerahan), dismissal chips untuk filter aktif, pagination/infinite list.
2. **Detail Produk & Variasi**:
   - Preview visual produk dengan fallback `onError`.
   - Varian chips interaktif (sinkronisasi harga/stok instan), quantity counter `[-] n [+]`.
   - Card informasi toko penjual + link gerai + shortcut chat.
   - Section ulasan asli civitas kampus dari pesanan `completed`.
3. **Keranjang & Checkout Multi-Toko (COD Kampus)**:
   - Keranjang: Dikelompokkan rapi per toko penjual, inline quantity stepper, indikator stok dinamis, ringkasan subtotal.
   - Checkout terstruktur: Pemilihan metode pemenuhan per toko (ambil di gerai vs diantar merchant), input lokasi kampus, voucher diskon admin terpusat, rincian biaya transparan (1 checkout memecah jadi N order per toko).
4. **Pelacakan Pesanan (Order Tracking Stepper)**:
   - Visual timeline stepper 4 tahap: Menunggu Konfirmasi Toko → Diproses Penjual → Siap Diambil / Diantar → Selesai & Lunas.
   - Rincian serah terima COD: lokasi titik temu di kampus, total uang tunai yang harus disiapkan, tombol aksi kontekstual (Batalkan, Terima Barang, Hubungi Penjual via Chat).
5. **Mode Toko & Manajemen Merchant / Admin**:
   - Peralihan konteks penjual & admin terpusat di Halaman Profil (`/me`) tanpa polusi navbar pembeli, dashboard analitik ringkas, manajemen pesanan dengan filter status cepat (Tab: Menunggu, Diproses, Siap, Selesai), dan toggle stok produk instan.

## 9. Kualitas Kode, Keterbacaan Developer & Keamanan (Wajib)

1. **Tidak Berbelit-belit & Efisien (KISS / YAGNI)**:
   - Hindari over-engineering, abstraksi bertingkat yang tidak perlu, atau wrapping fungsi berlapis tanpa nilai tambah.
   - Gunakan pendekatan langsung dan idiomatik. Logika bisnis harus to-the-point, modular, dan efisien dalam penggunaan memori dan siklus render React.
   - Bersihkan kode mati (dead code), variabel yang tidak dipakai, dan fungsi pembungkus yang redundan.
2. **Keterbacaan Pengembang Manusia (Human-Readable Code)**:
   - Kode harus mudah dibaca, dipahami, dan dipelihara oleh developer manusia, bukan hanya oleh model AI.
   - Beri nama variabel, interface, fungsi, dan state secara jelas dan mencerminkan domain bisnis pasar kampus (contoh: `storeBreakdown`, `handleConfirmCancel`, `isOutOfStock`), hindari singkatan cryptic.
   - Struktur komponen teratur dan konsisten: Imports -> Types/Interfaces -> Deklarasi Komponen -> Hooks/State -> Handlers -> Early Returns (loading/empty/error) -> Render JSX.
3. **Keamanan & Ketahanan (Security & Robustness)**:
   - Sanitasi input: Periksa dan batasi input pengguna sebelum parsing atau perhitungan (cegah NaN, desimal tidak wajar, atau parsing crash).
   - Penanganan Data & Storage: Parsing JSON/storage wajib dibungkus blok try-catch dengan fallback aman untuk mencegah runtime crash.
   - Guard Otorisasi: Validasi kepemilikan data (`owner_id`, `role`, `buyer_id`) harus ditegakkan di layer logika/API simulasi, bukan sekadar menyembunyikan tombol di antarmuka.
   - Pencegahan Memory Leak: Setiap `addEventListener` atau timer wajib di-cleanup di return statement `useEffect`.
   - Tautan eksternal (`target="_blank"`) wajib menyertakan atribut `rel="noreferrer noopener"`.


