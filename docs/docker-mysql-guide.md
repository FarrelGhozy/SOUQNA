# Panduan Docker MySQL & Portabilitas Database — SOUQNA

> Dokumen spesifikasi dan panduan operasional kontainerisasi MySQL 8.0 menggunakan Docker Compose, serta panduan fleksibilitas switching antara Docker Container, Localhost Laptop, dan Server VPS remote.

---

## 1. Rancangan `docker-compose.mysql.yml`

File Docker Compose ditempatkan khusus di **root direktori proyek** (`docker-compose.mysql.yml`) agar mudah diakses tanpa mencemari folder aplikasi lain.

```yaml
services:
  souqna-mysql:
    image: mysql:8.0
    container_name: souqna-mysql-db
    restart: unless-stopped
    command:
      - --character-set-server=utf8mb4
      - --collation-server=utf8mb4_unicode_ci
      - --default-time-zone=+07:00
      - --innodb-buffer-pool-size=256M
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:-souqna_root_secret}
      MYSQL_DATABASE: ${MYSQL_DATABASE:-souqna_db}
      MYSQL_USER: ${MYSQL_USER:-souqna_user}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD:-souqna_password}
    ports:
      - "${MYSQL_PORT:-3307}:3306"
    volumes:
      - ./docker/mysql/data:/var/lib/mysql
      - ./docker/mysql/init:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-u", "root", "-p${MYSQL_ROOT_PASSWORD:-souqna_root_secret}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 20s
    networks:
      - souqna-network

networks:
  souqna-network:
    driver: bridge
```

---

## 2. Struktur Direktori Terkait

```text
SOUQNA/
├── docker-compose.mysql.yml   # File konfigurasi utama Docker Compose
├── backend/.env               # Variabel lingkungan backend & database (tidak di-commit)
├── backend/.env.example       # Template variabel lingkungan backend & database
├── .gitignore                 # Mengabaikan folder data: /docker/mysql/data dan file .env
└── docker/
    └── mysql/
        ├── data/              # Folder fisik volume MySQL (diabaikan Git)
        └── init/              # Skrip SQL otomatis saat container pertama kali dibuat
            └── 01-init.sql    # Konfigurasi charset & privileges
```

---

## 3. Matriks Portabilitas (Switching Database)

Aplikasi SOUQNA (Prisma ORM) membaca `DATABASE_URL`. Bila `DATABASE_URL` tidak diset eksplisit, `backend/src/config/env.ts` **merakitnya otomatis** dari `MYSQL_HOST`, `MYSQL_PORT` (default `3307`), `MYSQL_USER`, `MYSQL_PASSWORD`, dan `MYSQL_DATABASE` di `backend/.env`. Selalu jalankan Prisma lewat skrip `bun run prisma:*` agar `.env` termuat otomatis.

| Skenario | Nilai `DATABASE_URL` di `backend/.env` | Langkah Operasional |
|---|---|---|
| **Skenario A: Docker Container** (Rekomendasi Dev) | `mysql://souqna_user:souqna_password@localhost:3307/souqna_db?sslmode=prefer` | Jalankan `docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d` |
| **Skenario B: MySQL Native Laptop** (XAMPP / System Service) | `mysql://root:password_laptop@localhost:3306/souqna_db` | 1. Matikan container: `docker compose -f docker-compose.mysql.yml down`<br>2. Nyalakan MySQL laptop.<br>3. Sesuaikan user/password di `backend/.env`. |
| **Skenario C: Remote Server / VPS** (Staging / Production) | `mysql://db_user:secret_vps@vps.unida.ac.id:3306/souqna_db?sslmode=prefer` | Ubah host dan kredensial di `backend/.env` ke IP/domain server VPS tujuan. |

---

## 4. Panduan Operasional Perintah CLI

### 4.1 Menjalankan & Menghentikan Container
- **Menyalakan container MySQL di background:**
  ```bash
  docker compose --env-file backend/.env -f docker-compose.mysql.yml up -d
  ```
- **Melihat status dan kesehatan container (Healthcheck):**
  ```bash
  docker compose -f docker-compose.mysql.yml ps
  ```
- **Melihat log container MySQL:**
  ```bash
  docker compose -f docker-compose.mysql.yml logs -f souqna-mysql
  ```
- **Menghentikan container (data tetap aman di `./docker/mysql/data`):**
  ```bash
  docker compose -f docker-compose.mysql.yml down
  ```
- **Mereset database kontainer secara bersih (Hapus container & volume data):**
  ```bash
  docker compose -f docker-compose.mysql.yml down -v
  rm -rf ./docker/mysql/data
  ```

### 4.2 Backup & Restore Data Database

- **Melakukan Backup (Dump) dari Docker Container ke File SQL:**
  ```bash
  docker exec -t souqna-mysql-db mysqldump -u souqna_user -psouqna_password souqna_db > backup_souqna.sql
  ```

- **Melakukan Restore dari File SQL ke Container:**
  ```bash
  docker exec -i souqna-mysql-db mysql -u souqna_user -psouqna_password souqna_db < backup_souqna.sql
  ```

- **Melakukan Restore ke MySQL Laptop (Skenario B):**
  ```bash
  mysql -u root -p souqna_db < backup_souqna.sql
  ```
