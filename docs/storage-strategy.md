# Strategi Media & Storage — SOUQNA (S3-Only, WebP-Only)

Seluruh berkas media pengguna (foto profil kustom, logo toko, dan foto produk) **wajib dikompres di klien menjadi `image/webp`** sebelum diunggah melalui `POST /api/v1/uploads` ke bucket **S3-compatible** (`S3StorageDriver`). Tidak ada lagi driver local disk `./uploads/`, env `STORAGE_DRIVER`, maupun input URL teks manual di UI.

## 1. Alur Pipeline Upload

```mermaid
flowchart LR
  A["Pilih / Ambil Gambar (JPEG, PNG, WebP <= 15 MB)"] --> B["Client Compressor (Web Canvas / Flutter Bitmap)"]
  B --> C["Resize + Auto-Orient + Encode WebP (0.82 -> 0.55)"]
  C --> D["POST /api/v1/uploads (multipart/form-data, image/webp)"]
  D --> E["Validasi Folder + MIME + Size + Magic Bytes RIFF..WEBP"]
  E --> F["PutObject S3 (Cache-Control: immutable)"]
  F --> G["URL Publik S3 Disimpan di DB"]
```

## 2. Preset Kompresi Client-Side (Web & Flutter)

| Preset | Folder S3 | Dimensi Maks | Crop Rasio | Loop Kualitas | Target Klien | Batas Server |
|---|---|---|---|---|---|---|
| `avatar` | `avatars` | `512 × 512 px` | `1:1` (Web center-crop) | `0.82 → 0.55` (+ scale `0.8×` bila perlu) | `<= 150 KB` | `1 MB` |
| `storeLogo` | `stores` | `512 × 512 px` | `1:1` (Web center-crop) | `0.82 → 0.55` (+ scale `0.8×` bila perlu) | `<= 150 KB` | `1 MB` |
| `product` | `products` | `1200 px` (sisi terpanjang) | Jaga rasio asli | `0.82 → 0.55` (+ scale `0.8×` bila perlu) | `<= 300 KB` | `2 MB` |

Implementasi klien:
- **Web**: [../frontend/src/utils/image-compressor.ts](../frontend/src/utils/image-compressor.ts) (native `createImageBitmap` + `canvas.toBlob`, zero extra dependency) & [../frontend/src/components/common/ImageUploadField.tsx](../frontend/src/components/common/ImageUploadField.tsx).
- **Flutter**: [../flutter/lib/core/utils/image_compressor.dart](../flutter/lib/core/utils/image_compressor.dart) (`image_picker` + `flutter_image_compress`, tanpa NDK) & [../flutter/lib/shared/widgets/image_upload_field.dart](../flutter/lib/shared/widgets/image_upload_field.dart).

## 3. Struktur Folder Bucket S3

Disusun oleh `buildStructuredObjectKey()` di [../backend/src/modules/upload/upload.service.ts](../backend/src/modules/upload/upload.service.ts):

| Kategori | Pola Object Key S3 |
|---|---|
| Avatar pengguna | `avatars/<userId>/<uuid>.webp` |
| Logo toko terdaftar | `stores/<storeId>/logo-<uuid>.webp` |
| Logo toko (saat daftar baru) | `stores/pending-<userId>/logo-<uuid>.webp` |
| Foto produk | `products/<storeId>/<yyyy>/<mm>/<uuid>.webp` |

## 4. Hardening & Konfigurasi Server

- **Driver tunggal**: [../backend/src/services/storage/index.ts](../backend/src/services/storage/index.ts) selalu menginstansiasi `S3StorageDriver` (`s3.driver.ts`).
- **Validasi server** (`upload.service.ts`):
  - Folder yang diizinkan: `avatars`, `stores`, `products` (khusus `products`, user wajib memiliki toko — `403`).
  - MIME wajib `image/webp`.
  - Validasi magic bytes `RIFF` (byte `0–3`) dan `WEBP` (byte `8–11`) anti-spoofing MIME.
  - Header S3: `CacheControl: 'public, max-age=31536000, immutable'` (aman karena setiap key memakai UUID baru).
- **Variabel `backend/.env`**: `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL_PREFIX`, `S3_FORCE_PATH_STYLE`.
- **Aset demo seed**: `bun run seed:demo` mengunggah aset dari `frontend/public/` dengan key deterministik (`options.key`) agar re-seed tidak menduplikasi objek.
- **Catatan kontrak terbuka**: `S3StorageDriver.upload()` saat ini mengembalikan `{ key, url, mimeType, sizeBytes }`, sedangkan `api-spec/` dan `frontend/src/types/api.ts` mendefinisikan `{ key, url, mime_type, size }` — tercatat di [implementation-audit.md](implementation-audit.md).
