[← Kembali ke README Root](../README.md)

# `db/` — Database SOUQNA (MySQL 8.0 & Prisma)

<p>
  <img src="https://img.shields.io/badge/MySQL_8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL 8.0">
  <img src="https://img.shields.io/badge/Prisma_ORM_6-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma ORM">
  <img src="https://img.shields.io/badge/Docker_Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Compose">
  <img src="https://img.shields.io/badge/Charset-utf8mb4-0F3557?style=for-the-badge" alt="utf8mb4">
</p>

Direktori ini menyimpan panduan dan acuan konfigurasi database MySQL bersama untuk backend SOUQNA (dipakai sekaligus oleh klien Web [`../frontend/`](../frontend/README.md) dan Mobile [`../flutter/`](../flutter/README.md)). Definisi schema, migrasi SQL, dan skrip seeding aktual berada di `../backend/prisma/`, sedangkan inisialisasi container Docker berada di `../docker-compose.mysql.yml`, `../docker-compose.yml`, dan `../docker/mysql/init/`.

---

## 1. Ringkasan Teknis

| Aspek | Konfigurasi |
|---|---|
| **Engine** | MySQL 8.0 Community Server (`utf8mb4` / `utf8mb4_unicode_ci`, zona waktu `+07:00`) |
| **ORM** | Prisma ORM (`../backend/prisma/schema.prisma`) |
| **Mode Dev Lokal** | `docker-compose.mysql.yml` (default port `3307` agar tidak bentrok dengan MySQL lokal `3306`) |
| **Mode Produksi** | `docker-compose.yml` (jaringan internal `souqna-internal` dengan healthcheck & volume persisten `mysql_data`) |
| **Integritas Historis** | `orders`, `order_items`, dan riwayat status menyimpan snapshot mandiri; `cart_items.variant` memakai `onDelete: Restrict`; `reviews.product` memakai `onDelete: SetNull` |

---

## 2. Lokasi Berkas Terkait Database

```text
SOUQNA/
├── docker-compose.yml            # Stack produksi lengkap (MySQL 8.0 + Backend + Frontend)
├── docker-compose.mysql.yml      # Konfigurasi Docker MySQL 8.0 dev lokal (default port 3307)
├── docker/mysql/init/
│   └── 01-init.sql               # Inisialisasi charset utf8mb4 & grant hak akses user
├── backend/prisma/
│   ├── schema.prisma             # Sumber kebenaran schema & relasi Prisma
│   ├── migrations/               # Riwayat migrasi SQL formal
│   ├── seed.ts                   # Seed Admin dari backend/.env
│   ├── seed-admin.ts             # Helper upsert Admin + clearAllTables
│   ├── seed-demo.ts              # Seed data demo lengkap + upload aset S3
│   └── rewrite-media-urls.ts     # Migrasi URL media S3 langsung -> proxy backend
└── db/
    └── README.md                 # Dokumen ini
```

---

## 3. Dokumen Acuan

- **Spesifikasi Skema & Relasi Prisma**: [../docs/database-mysql-prisma.md](../docs/database-mysql-prisma.md)
- **Diagram Relasi Entitas**: [../docs/ERD.md](../docs/ERD.md)
- **Model Data & Aturan Akses**: [../docs/data-model.md](../docs/data-model.md)
- **Panduan Menjalankan Docker MySQL**: [../docs/docker-mysql-guide.md](../docs/docker-mysql-guide.md)
- **Akun Demo Seeder**: [../docs/demo-accounts.md](../docs/demo-accounts.md)
