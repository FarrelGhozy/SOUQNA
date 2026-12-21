# db/ — Database SOUQNA (MySQL 8.0 & Prisma)

Direktori ini menyimpan panduan dan acuan konfigurasi database MySQL SOUQNA. Definisi schema, migrasi SQL, dan script seeding aktual berada di `../backend/prisma/`, sedangkan inisialisasi container Docker berada di `../docker-compose.mysql.yml` dan `../docker/mysql/init/`.

## 1. Ringkasan Teknis

- **Engine**: MySQL 8.0 Community Server (`utf8mb4` / `utf8mb4_unicode_ci`, zona waktu `+07:00`).
- **ORM**: Prisma ORM (`../backend/prisma/schema.prisma`).
- **Portabilitas**: mendukung Docker container (default port `3307` agar tidak bentrok dengan MySQL lokal `3306`), MySQL native di laptop, maupun VPS remote via variabel `MYSQL_*` atau `DATABASE_URL` di `backend/.env`.
- **Integritas Historis**: pesanan (`orders`), item (`order_items`), dan riwayat status menyimpan snapshot mandiri; `cart_items.variant` memakai `onDelete: Restrict`; `reviews.product` memakai `onDelete: SetNull` agar riwayat ulasan & pembukuan tetap utuh.

## 2. Lokasi Berkas Terkait Database

```text
SOUQNA/
├── docker-compose.mysql.yml      # Konfigurasi Docker MySQL 8.0 (default port 3307)
├── docker/mysql/init/
│   └── 01-init.sql               # Inisialisasi charset utf8mb4 & grant hak akses user
├── backend/prisma/
│   ├── schema.prisma             # Sumber kebenaran schema & relasi Prisma
│   ├── migrations/               # Riwayat migrasi SQL formal
│   ├── seed.ts                   # Seed Admin dari backend/.env
│   ├── seed-admin.ts             # Helper upsert Admin + clearAllTables
│   └── seed-demo.ts              # Seed data demo lengkap + upload aset S3
└── db/
    └── README.md                 # Dokumen ini
```

## 3. Dokumen Acuan

- **Spesifikasi Skema & Relasi Prisma**: [../docs/database-mysql-prisma.md](../docs/database-mysql-prisma.md)
- **Diagram Relasi Entitas**: [../docs/ERD.md](../docs/ERD.md)
- **Model Data & Aturan Akses**: [../docs/data-model.md](../docs/data-model.md)
- **Panduan Menjalankan Docker MySQL**: [../docs/docker-mysql-guide.md](../docs/docker-mysql-guide.md)
- **Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)
