-- SOUQNA Database Initialization Script
-- Charset: utf8mb4, Collation: utf8mb4_unicode_ci

CREATE DATABASE IF NOT EXISTS `souqna_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Grant permissions for application user and Prisma shadow database migrations
GRANT ALL PRIVILEGES ON *.* TO 'souqna_user'@'%';
FLUSH PRIVILEGES;
