import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

const secretKey = new TextEncoder().encode(env.JWT_SECRET);

export interface JwtUserPayload {
  sub: string;
  email: string;
  roles: string[];
  has_store: boolean;
  store_id?: string;
  [key: string]: unknown;
}

export async function hashPassword(plain: string): Promise<string> {
  return await Bun.password.hash(plain, {
    algorithm: 'argon2id',
    memoryCost: 65536,
    timeCost: 3,
  });
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return await Bun.password.verify(plain, hash);
}

export function hashRefreshToken(token: string): string {
  const hasher = new Bun.CryptoHasher('sha256');
  hasher.update(token);
  return hasher.digest('hex');
}

export function generateRefreshTokenString(): string {
  return crypto.randomUUID() + '-' + crypto.randomUUID();
}

export function hashResetToken(token: string): string {
  const hasher = new Bun.CryptoHasher('sha256');
  hasher.update(token);
  return hasher.digest('hex');
}

export function generateResetTokenString(): string {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
}

export async function signAccessToken(payload: JwtUserPayload): Promise<string> {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(env.JWT_ACCESS_EXPIRES_IN)
    .sign(secretKey);
}

export async function verifyAccessToken(token: string): Promise<JwtUserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as JwtUserPayload;
  } catch {
    return null;
  }
}
