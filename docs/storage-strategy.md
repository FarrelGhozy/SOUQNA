# Strategi Penyimpanan Berkas (Dual-Driver Storage: Local & S3) — SOUQNA

> Dokumen spesifikasi arsitektur abstraksi penyimpanan berkas (media/gambar produk, logo toko, avatar profil) di backend SOUQNA. Sistem mendukung penyimpanan lokal (filesystem disk) secara default dan dapat dialihkan ke S3-compatible storage seketika melalui konfigurasi `.env`.

---

## 1. Prinsip & Konsep Abstraksi

1. **Agnostik Terhadap Penyimpanan**: Layer bisnis (service/controller produk, toko, user) tidak boleh mengetahui apakah berkas disimpan di harddisk lokal atau di cloud bucket.
2. **Strategy / Adapter Pattern**: Menggunakan interface tunggal `IStorageService`. Pemilihan implementasi driver ditentukan saat inisialisasi aplikasi berdasarkan variabel lingkungan `STORAGE_DRIVER`.
3. **Keamanan & Sanitasi Berkas**:
   - Nama berkas asli pengguna tidak pernah digunakan langsung di server. Seluruh berkas disimpan dengan format nama acak UUID v4: `<uuid>.<ext>`.
   - Validasi ketat terhadap tipe MIME (hanya format gambar web modern: `image/jpeg`, `image/png`, `image/webp`).
   - Batasan ukuran berkas: Avatar/Logo maksimal **2 MB**, Gambar Produk maksimal **5 MB**.
   - Mencegah Path Traversal (`../`) dengan isolasi direktori folder target.

---

## 2. Diagram Alir Penyimpanan Berkas

```mermaid
flowchart TD
    Client["Client (Web / Flutter)<br>Multipart Form-Data"] --> Elysia["Elysia Route Validator<br>(t.File, MIME & Size Check)"]
    Elysia --> StorageService["StorageService (IStorageService)"]

    StorageService --> DriverCheck{"STORAGE_DRIVER == 's3'?"}

    DriverCheck -- "Tidak (local)" --> LocalDriver["LocalStorageDriver"]
    LocalDriver --> Disk["Write to ./uploads/<folder>/<uuid>.<ext>"]
    Disk --> ResLocal["Return URL: http://localhost:3000/uploads/..."]

    DriverCheck -- "Ya (s3)" --> S3Driver["S3StorageDriver (@aws-sdk/client-s3)"]
    S3Driver --> Bucket["PutObject to Bucket (AWS / R2 / MinIO)"]
    Bucket --> ResS3["Return URL: https://cdn.souqna.id/..."]
```

---

## 3. Kontrak Interface `IStorageService`

```typescript
export interface StorageUploadResult {
  key: string;       // Path relatif/kunci berkas, contoh: "products/c4a1b2-uuid.webp"
  url: string;       // URL absolut publik yang dapat diakses klien
  mimeType: string;  // image/jpeg, image/png, image/webp
  sizeBytes: number; // Ukuran riil berkas
}

export interface IStorageService {
  /**
   * Mengunggah berkas ke media penyimpanan aktif
   */
  upload(
    file: Blob | Buffer | Uint8Array,
    options: {
      folder: 'avatars' | 'stores' | 'products';
      originalFilename?: string;
      mimeType: string;
    }
  ): Promise<StorageUploadResult>;

  /**
   * Menghapus berkas berdasarkan key/path relatif
   */
  delete(key: string): Promise<boolean>;

  /**
   * Mengambil URL publik absolut dari suatu key berkas
   */
  getUrl(key: string): string;
}
```

---

## 4. Implementasi Driver

### 4.1 Driver Lokal (`LocalStorageDriver`)
- **Penyimpanan**: Direktori lokal `./uploads/` di dalam folder `backend/`.
- **Sub-folder**: `./uploads/avatars/`, `./uploads/stores/`, `./uploads/products/`.
- **Penyajian (Serving)**: Menggunakan plugin resmi `@elysiajs/static`:
  ```typescript
  import { staticPlugin } from '@elysiajs/static';
  app.use(staticPlugin({
    assets: './uploads',
    prefix: '/uploads'
  }));
  ```
- **URL Resolving**: `${BACKEND_BASE_URL}/uploads/${key}`.

### 4.2 Driver S3-Compatible (`S3StorageDriver`)
- **Library**: `@aws-sdk/client-s3` (kompatibel penuh dengan Bun).
- **Target Kompatibel**:
  - **AWS S3**
  - **Cloudflare R2** (tanpa biaya egress bandwidth)
  - **MinIO** (self-hosted S3 container)
  - **Supabase Storage S3-endpoint**
- **Operasi**:
  - Upload menggunakan `PutObjectCommand`.
  - Hapus menggunakan `DeleteObjectCommand`.
- **URL Resolving**:
  - Jika `S3_PUBLIC_URL_PREFIX` diisi: `${S3_PUBLIC_URL_PREFIX}/${key}`.
  - Default: `${S3_ENDPOINT}/${S3_BUCKET}/${key}`.

---

## 5. Konfigurasi Variabel Lingkungan (`.env`)

```env
# ==============================================================================
# KONFIGURASI STORAGE ENGINE
# ==============================================================================
# Pilihan driver: "local" atau "s3"
STORAGE_DRIVER=local

# ------------------------------------------------------------------------------
# 1. Konfigurasi Local Driver (Default Pengembangan)
# ------------------------------------------------------------------------------
STORAGE_LOCAL_DIR=./uploads
STORAGE_PUBLIC_BASE_URL=http://localhost:3000/uploads

# ------------------------------------------------------------------------------
# 2. Konfigurasi S3 Driver (AWS / Cloudflare R2 / MinIO)
# ------------------------------------------------------------------------------
# Untuk AWS resmi: kosongkan S3_ENDPOINT
# Untuk Cloudflare R2: https://<account_id>.r2.cloudflarestorage.com
# Untuk MinIO: http://localhost:9000
S3_ENDPOINT=https://your-account-id.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=souqna-media
S3_ACCESS_KEY_ID=your_access_key_id
S3_SECRET_ACCESS_KEY=your_secret_access_key
S3_PUBLIC_URL_PREFIX=https://cdn.souqna.campus.id
S3_FORCE_PATH_STYLE=false
```

---

## 6. Panduan Transisi Cepat dari Local ke S3

Untuk beralih dari penyimpanan lokal ke S3 tanpa restart arsitektur:
1. Buat bucket baru di provider S3 pilihan (misal: Cloudflare R2 atau AWS S3).
2. Set variabel `S3_*` di file `.env`.
3. Ganti satu baris konfigurasi:
   ```env
   STORAGE_DRIVER=s3
   ```
4. Restart proses backend Bun. Semua unggahan baru akan otomatis masuk ke bucket S3, dan URL yang dihasilkan langsung mengarah ke CDN/S3 publik.
