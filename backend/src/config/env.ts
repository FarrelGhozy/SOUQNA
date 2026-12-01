import path from 'path';
import fs from 'fs';

// Muat backend/.env bila belum ada di process.env
if (!process.env.MYSQL_HOST && !process.env.DATABASE_URL) {
  const localEnvPath = path.resolve(import.meta.dir, '../../.env');
  if (fs.existsSync(localEnvPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(localEnvPath);
    } catch (_) {}
  }
}

function buildDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const user = encodeURIComponent(process.env.MYSQL_USER || 'souqna_user');
  const password = encodeURIComponent(process.env.MYSQL_PASSWORD || '');
  const host = process.env.MYSQL_HOST || 'localhost';
  const port = process.env.MYSQL_PORT || '3307';
  const database = process.env.MYSQL_DATABASE || 'souqna_db';
  const auth = password ? `${user}:${password}` : user;
  return `mysql://${auth}@${host}:${port}/${database}?sslmode=prefer`;
}

const resolvedDatabaseUrl = buildDatabaseUrl();
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = resolvedDatabaseUrl;
}

export const env = {
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  MYSQL_HOST: process.env.MYSQL_HOST || 'localhost',
  MYSQL_PORT: Number(process.env.MYSQL_PORT || 3307),
  MYSQL_USER: process.env.MYSQL_USER || 'souqna_user',
  MYSQL_PASSWORD: process.env.MYSQL_PASSWORD || '',
  MYSQL_DATABASE: process.env.MYSQL_DATABASE || 'souqna_db',
  DATABASE_URL: resolvedDatabaseUrl,
  JWT_SECRET: process.env.JWT_SECRET || 'super_secret_unida_gontor_souqna_jwt_key_32_chars',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000').split(',').map((s) => s.trim()),

  STORAGE_DRIVER: (process.env.STORAGE_DRIVER || 'local') as 'local' | 's3',
  STORAGE_LOCAL_DIR: process.env.STORAGE_LOCAL_DIR || './uploads',
  STORAGE_PUBLIC_BASE_URL: process.env.STORAGE_PUBLIC_BASE_URL || 'http://localhost:3000/uploads',

  S3_ENDPOINT: process.env.S3_ENDPOINT || '',
  S3_REGION: process.env.S3_REGION || 'auto',
  S3_BUCKET: process.env.S3_BUCKET || 'souqna-media',
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || '',
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || '',
  S3_PUBLIC_URL_PREFIX: process.env.S3_PUBLIC_URL_PREFIX || '',
  S3_FORCE_PATH_STYLE: process.env.S3_FORCE_PATH_STYLE === 'true',

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',

  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@souqna.id',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'password123',
  ADMIN_FULL_NAME: process.env.ADMIN_FULL_NAME || 'Admin Souqna',
  ADMIN_PHONE: process.env.ADMIN_PHONE || '081234567890',
  ADMIN_LOCATION: process.env.ADMIN_LOCATION || 'Gedung Rektorat UNIDA',
};
