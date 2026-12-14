import fs from 'node:fs';
import path from 'node:path';

// Muat backend/.env bila belum ada di process.env
if (!process.env.MYSQL_HOST && !process.env.DATABASE_URL) {
  const localEnvPath = path.resolve(import.meta.dir, '../../.env');
  if (fs.existsSync(localEnvPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(localEnvPath);
    } catch {
      // Abaikan kegagalan pembacaan .env opsional (mis. di lingkungan CI tanpa .env)
    }
  }
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_TEST = NODE_ENV === 'test';
const PLACEHOLDER_SECRETS = new Set([
  '',
  'replace_with_at_least_32_characters_random_secret_key',
  'super_secret_unida_gontor_souqna_jwt_key_32_chars',
]);

function buildDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const user = encodeURIComponent(process.env.MYSQL_USER || (IS_TEST ? 'souqna_user' : ''));
  const password = encodeURIComponent(process.env.MYSQL_PASSWORD || '');
  const host = process.env.MYSQL_HOST || (IS_TEST ? 'localhost' : '');
  const port = process.env.MYSQL_PORT || '3307';
  const database = process.env.MYSQL_DATABASE || (IS_TEST ? 'souqna_db' : '');

  if (!IS_TEST && (!user || !host || !database)) {
    throw new Error(
      'Konfigurasi database tidak lengkap: tentukan DATABASE_URL atau MYSQL_HOST/MYSQL_USER/MYSQL_DATABASE.'
    );
  }

  const auth = password ? `${user}:${password}` : user;
  return `mysql://${auth}@${host}:${port}/${database}?sslmode=prefer`;
}

function resolveBetterAuthSecret(): string {
  const secret = (process.env.BETTER_AUTH_SECRET || '').trim();
  if (IS_TEST && (!secret || PLACEHOLDER_SECRETS.has(secret))) {
    return 'test_only_better_auth_secret_min_32_characters_key';
  }
  if (!secret || PLACEHOLDER_SECRETS.has(secret) || secret.length < 32) {
    throw new Error(
      'BETTER_AUTH_SECRET wajib diisi minimal 32 karakter dan bukan nilai placeholder.'
    );
  }
  return secret;
}

function parsePort(raw: string | undefined): number {
  const parsed = Number(raw || 3000);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`PORT tidak valid: "${raw}"`);
  }
  return parsed;
}

const resolvedDatabaseUrl = buildDatabaseUrl();
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = resolvedDatabaseUrl;
}

const corsOrigin = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const isGooglePlaceholder = googleClientId.includes('your-google-client-id');

export const env = {
  PORT: parsePort(process.env.PORT),
  NODE_ENV,
  IS_TEST,
  IS_PROD: NODE_ENV === 'production',
  MYSQL_HOST: process.env.MYSQL_HOST || 'localhost',
  MYSQL_PORT: Number(process.env.MYSQL_PORT || 3307),
  MYSQL_USER: process.env.MYSQL_USER || 'souqna_user',
  MYSQL_PASSWORD: process.env.MYSQL_PASSWORD || '',
  MYSQL_DATABASE: process.env.MYSQL_DATABASE || 'souqna_db',
  DATABASE_URL: resolvedDatabaseUrl,

  BETTER_AUTH_SECRET: resolveBetterAuthSecret(),
  BETTER_AUTH_URL: (process.env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/$/, ''),

  // Kompatibilitas sementara hingga auth-crypto.ts dihapus pada Phase 3
  JWT_SECRET:
    process.env.JWT_SECRET || 'super_secret_unida_gontor_souqna_jwt_key_32_chars',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',

  CORS_ORIGIN: corsOrigin,

  S3_ENDPOINT: process.env.S3_ENDPOINT || '',
  S3_REGION: process.env.S3_REGION || 'us-east-1',
  S3_BUCKET: process.env.S3_BUCKET || 'souqna-media',
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || '',
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || '',
  S3_PUBLIC_URL_PREFIX: process.env.S3_PUBLIC_URL_PREFIX || '',
  S3_FORCE_PATH_STYLE: process.env.S3_FORCE_PATH_STYLE !== 'false',

  GOOGLE_CLIENT_ID: isGooglePlaceholder ? '' : googleClientId,
  GOOGLE_CLIENT_SECRET: isGooglePlaceholder ? '' : googleClientSecret,

  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@souqna.id',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'password123',
  ADMIN_FULL_NAME: process.env.ADMIN_FULL_NAME || 'Admin Souqna',
  ADMIN_PHONE: process.env.ADMIN_PHONE || '081234567890',
  ADMIN_LOCATION: process.env.ADMIN_LOCATION || 'Gedung Rektorat UNIDA',
};
