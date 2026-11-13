# db/ — Database SOUQNA (MySQL & Prisma)

Direktori ini menjadi acuan konfigurasi database MySQL, migrasi, dan skrip inisialisasi kontainer.

## 1. Konsep Utama

- **Engine**: MySQL 8.0 Community Server.
- **ORM**: Prisma ORM (`backend/prisma/schema.prisma`).
- **Portabilitas**: Database dapat dijalankan dengan mudah via Docker container khusus (`docker-compose.mysql.yml` di root proyek), MySQL lokal di laptop developer, maupun VPS remote hanya dengan mengganti variabel `DATABASE_URL` di file `.env`.
- **Integritas Historis**: Seluruh pesanan, rincian item, dan status memiliki snapshot mandiri tanpa cascade delete untuk menjaga keutuhan riwayat pembukuan saat akun atau produk dihapus.

## 2. Struktur Direktori Database

```text
db/
├── init/                    # Skrip SQL inisialisasi awal container MySQL
│   └── 01-init-charset.sql  # Set utf8mb4_unicode_ci & timezone Asia/Jakarta
├── docker-compose.mysql.yml # Konfigurasi Docker Compose khusus MySQL (di-symlink/ditaruh di root)
└── README.md                # Dokumen ini
```

## 3. Dokumen Acuan

- **Spesifikasi Skema & Relasi Prisma**: [docs/database-mysql-prisma.md](file:///home/fazy/projek/SOUQNA/docs/database-mysql-prisma.md)
- **Diagram Relasi Entitas**: [docs/ERD.md](file:///home/fazy/projek/SOUQNA/docs/ERD.md)
- **Model Data & Aturan Validasi**: [docs/data-model.md](file:///home/fazy/projek/SOUQNA/docs/data-model.md)
- **Panduan Menjalankan Docker MySQL**: [docs/docker-mysql-guide.md](file:///home/fazy/projek/SOUQNA/docs/docker-mysql-guide.md)
