import path from 'path';
import fs from 'fs';

// Muat .env dari root repositori bila belum ada di process.env
if (!process.env.DATABASE_URL) {
  const rootEnvPath = path.resolve(import.meta.dir, '../../../.env');
  if (fs.existsSync(rootEnvPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(rootEnvPath);
    } catch (_) {}
  }
}

export const env = {
  PORT: Number(process.env.PORT || 3000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || '',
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
};
