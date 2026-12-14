import type { MockUser, Product } from '../../types/index.js';
import { safeStorage, readJSON, writeJSON } from '../../utils/storage.js';
import { tokenStorage } from '../../services/http/token-storage.js';
import usersJson from '../users.json';
import productsJson from '../products.json';

const users = usersJson as unknown as MockUser[];
const products = productsJson as unknown as Product[];

const SESSION_KEY = 'souqna:session';
const EXTRA_USERS_KEY = 'souqna:extra-users';
const OVERRIDES_KEY = 'souqna:profile-overrides';
const SELLER_MODE_KEY = 'souqna:seller-mode';
const PASSWORDS_KEY = 'souqna:mock-passwords';
const RESET_TOKENS_KEY = 'souqna:mock-reset-tokens';

export const storage = safeStorage;

type ProfileOverride = Partial<
  Pick<
    MockUser,
    'full_name' | 'phone' | 'default_location' | 'hasStore' | 'store_id' | 'role' | 'avatar_url'
  >
>;

function extraUsers(): MockUser[] {
  return readJSON<MockUser[]>(EXTRA_USERS_KEY, []);
}

function profileOverrides(): Record<string, ProfileOverride> {
  return readJSON<Record<string, ProfileOverride>>(OVERRIDES_KEY, {});
}

function applyOverride(u: MockUser): MockUser {
  const ov = profileOverrides()[u.id];
  return ov ? { ...u, ...ov } : u;
}

function notifyAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('souqna:auth-changed'));
    window.dispatchEvent(new CustomEvent('souqna:cart-changed'));
  }
}

function mergeGuestCart(userId: string): void {
  try {
    const guestCart = readJSON<Array<{ id?: string; variant_id: string; quantity: number }>>(
      'souqna:cart:guest',
      []
    );
    if (!Array.isArray(guestCart) || guestCart.length === 0) return;

    const userKey = `souqna:cart:${userId}`;
    const parsedUser = readJSON<Array<{ id: string; variant_id: string; quantity: number }>>(
      userKey,
      []
    );
    const userCart = Array.isArray(parsedUser) ? [...parsedUser] : [];
    const stockOv = readJSON<Record<string, number>>('souqna:stock-overrides', {});

    const getStock = (vid: string): number => {
      if (typeof stockOv[vid] === 'number') return stockOv[vid];
      for (const p of products) {
        for (const v of p.variants) {
          if (v.id === vid) return v.stock_quantity;
        }
      }
      return 999;
    };

    for (const item of guestCart) {
      if (!item || typeof item.variant_id !== 'string') continue;
      const qtyToAdd = Math.max(1, Number(item.quantity) || 1);
      const maxStock = getStock(item.variant_id);
      const existing = userCart.find((it) => it && it.variant_id === item.variant_id);

      if (existing) {
        existing.quantity = Math.max(1, Math.min(maxStock, (existing.quantity || 0) + qtyToAdd));
      } else {
        userCart.push({
          id: item.id || `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          variant_id: item.variant_id,
          quantity: Math.max(1, Math.min(maxStock, qtyToAdd)),
        });
      }
    }

    writeJSON(userKey, userCart);
    safeStorage.removeItem('souqna:cart:guest');
  } catch {
    // Abaikan kegagalan parsing agar autentikasi tetap berjalan
  }
}

function saveSession(u: MockUser): void {
  writeJSON(SESSION_KEY, u);
  mergeGuestCart(u.id);
  notifyAuthChange();
}

const emailOf = (email: string) => email.trim().toLowerCase();
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export function currentSession(): MockUser | null {
  const s = readJSON<MockUser | null>(SESSION_KEY, null);
  return s ? applyOverride(s) : null;
}

function mockPasswords(): Record<string, string> {
  return readJSON<Record<string, string>>(PASSWORDS_KEY, {});
}

function getExpectedPassword(email: string): string {
  const passwords = mockPasswords();
  return passwords[emailOf(email)] ?? 'password123';
}

function savePassword(email: string, pass: string): void {
  const passwords = mockPasswords();
  passwords[emailOf(email)] = pass;
  writeJSON(PASSWORDS_KEY, passwords);
}

function findByEmail(email: string): MockUser | null {
  const e = emailOf(email);
  return (
    extraUsers().find((u) => emailOf(u.email) === e) ??
    users.find((u) => emailOf(u.email) === e) ??
    null
  );
}

export function loginWithEmail(email: string, password = 'password123'): MockUser {
  if (!validEmail(email)) throw new Error('Email tidak valid.');
  tokenStorage.clearTokens();

  const e = emailOf(email);
  if (password !== getExpectedPassword(e)) {
    throw new Error('Email atau kata sandi tidak cocok.');
  }

  const found = findByEmail(e);
  if (found) {
    const merged = applyOverride(found);
    saveSession(merged);
    return merged;
  }

  const name = e.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Pembeli Baru';
  const u: MockUser = {
    id: `user-local-${Date.now()}`,
    full_name: name,
    email: e,
    role: 'buyer',
    hasStore: false,
    avatar_url: '/images/avatars/avatar-student-m1.svg',
  };
  const all = extraUsers();
  all.push(u);
  writeJSON(EXTRA_USERS_KEY, all);
  savePassword(e, password);
  saveSession(u);
  return u;
}

export function register(name: string, email: string, password = 'password123'): MockUser {
  if (!name.trim()) throw new Error('Nama wajib diisi.');
  if (!validEmail(email)) throw new Error('Email tidak valid.');
  if (!password || password.length < 6) throw new Error('Kata sandi minimal 6 karakter.');

  const e = emailOf(email);
  if (findByEmail(e)) {
    throw new Error('Email sudah terdaftar dalam sistem.');
  }

  tokenStorage.clearTokens();

  const u: MockUser = {
    id: `user-local-${Date.now()}`,
    full_name: name.trim(),
    email: e,
    role: 'buyer',
    hasStore: false,
    avatar_url: '/images/avatars/avatar-student-m1.svg',
  };
  const all = extraUsers();
  all.push(u);
  writeJSON(EXTRA_USERS_KEY, all);
  savePassword(e, password);
  saveSession(u);
  return u;
}

export function loginAs(role: MockUser['role']): MockUser {
  tokenStorage.clearTokens();
  const u = users.find((x) => x.role === role) ?? users[0];
  const merged = applyOverride(u);
  saveSession(merged);
  return merged;
}

export function mockForgotPassword(
  email: string
): { ok: true; message: string; debug_token?: string } {
  if (!validEmail(email)) throw new Error('Format email tidak valid.');
  const e = emailOf(email);
  const found = findByEmail(e);
  let debug_token: string | undefined;

  if (found) {
    const token = 'rst-' + Math.random().toString(36).slice(2, 10);
    const tokens = readJSON<Record<string, { email: string; expiresAt: number }>>(
      RESET_TOKENS_KEY,
      {}
    );
    tokens[token] = { email: e, expiresAt: Date.now() + 3600 * 1000 };
    writeJSON(RESET_TOKENS_KEY, tokens);
    debug_token = token;
  }

  return {
    ok: true,
    message:
      'Jika alamat email terdaftar dalam sistem, petunjuk pemulihan kata sandi telah disiapkan.',
    ...(debug_token ? { debug_token } : {}),
  };
}

export function mockResetPassword(
  token: string,
  newPass: string
): { ok: true; message: string } {
  if (!newPass || newPass.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  const tokens = readJSON<Record<string, { email: string; expiresAt: number }>>(
    RESET_TOKENS_KEY,
    {}
  );
  const item = tokens[token];

  if (!item || item.expiresAt < Date.now()) {
    if (token !== 'demo-reset') {
      throw new Error('Tautan pemulihan kata sandi tidak valid atau telah kedaluwarsa.');
    }
  }

  const targetEmail = item?.email ?? 'budi@kampus.ac.id';
  savePassword(targetEmail, newPass);

  delete tokens[token];
  writeJSON(RESET_TOKENS_KEY, tokens);

  return {
    ok: true,
    message: 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.',
  };
}

export function updateProfile(patch: ProfileOverride): MockUser {
  const s = readJSON<MockUser | null>(SESSION_KEY, null);
  if (!s) throw new Error('Belum login.');
  if (patch.full_name !== undefined && !patch.full_name.trim()) {
    throw new Error('Nama tidak boleh kosong.');
  }
  const ov = profileOverrides();
  ov[s.id] = { ...ov[s.id], ...patch };
  writeJSON(OVERRIDES_KEY, ov);
  const updated = applyOverride(s);
  saveSession(updated);
  return updated;
}

function sellerModes(): Record<string, boolean> {
  return readJSON<Record<string, boolean>>(SELLER_MODE_KEY, {});
}

export function isSellerMode(): boolean {
  const s = readJSON<MockUser | null>(SESSION_KEY, null);
  if (!s?.hasStore) return false;
  return sellerModes()[s.id] === true;
}

export function setSellerMode(active: boolean): void {
  const s = readJSON<MockUser | null>(SESSION_KEY, null);
  if (!s) return;
  const modes = sellerModes();
  if (!active) {
    delete modes[s.id];
    writeJSON(SELLER_MODE_KEY, modes);
    return;
  }
  if (!s.hasStore) return;
  modes[s.id] = true;
  writeJSON(SELLER_MODE_KEY, modes);
}

export const getAccessToken = (): string | null => tokenStorage.getAccessToken();
export const getRefreshToken = (): string | null => tokenStorage.getRefreshToken();
export const saveTokens = (accessToken: string, refreshToken?: string): void =>
  tokenStorage.saveTokens(accessToken, refreshToken);
export const clearTokens = (): void => tokenStorage.clearTokens();

export function setSessionUser(
  u: MockUser,
  tokens?: { accessToken?: string; refreshToken?: string }
): void {
  if (tokens?.accessToken) {
    tokenStorage.saveTokens(tokens.accessToken, tokens.refreshToken);
  }
  saveSession(u);
}

export function logout(): void {
  safeStorage.removeItem(SESSION_KEY);
  tokenStorage.clearTokens();
  notifyAuthChange();
}

export function attachStore(storeId: string): MockUser {
  const s = readJSON<MockUser | null>(SESSION_KEY, null);
  if (!s) throw new Error('Belum login.');
  const nextRole = s.role === 'admin' ? 'admin' : 'merchant';
  const ov = profileOverrides();
  ov[s.id] = { ...ov[s.id], hasStore: true, store_id: storeId, role: nextRole };
  writeJSON(OVERRIDES_KEY, ov);

  const extras = extraUsers();
  const idx = extras.findIndex((u) => u.id === s.id);
  if (idx >= 0) {
    extras[idx] = { ...extras[idx], hasStore: true, store_id: storeId, role: nextRole };
    writeJSON(EXTRA_USERS_KEY, extras);
  }

  const updated = applyOverride(s);
  saveSession(updated);
  return updated;
}
