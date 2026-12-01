import type { MockUser, Product } from '../types/index.js';
import usersJson from '../mocks/users.json';
import productsJson from '../mocks/products.json';

const users = usersJson as unknown as MockUser[];
const products = productsJson as unknown as Product[];

// Mock-auth dummy — satu-satunya pembaca/penulis sesi (`souqna:session`).
// Guard dan komponen dilarang baca localStorage langsung — lewat sini / api.getMe.
// Role TIDAK pernah diambil dari input user; login email apa saja → akun
// preset bila email cocok, selain itu buyer baru. Switch peran hanya antar
// akun preset untuk demo (bukan field role dari form).

const KEY = 'souqna:session';
const EXTRA_KEY = 'souqna:extra-users';
const OVERRIDES_KEY = 'souqna:profile-overrides';
const MODE_KEY = 'souqna:seller-mode';
const ACCESS_TOKEN_KEY = 'souqna:access_token';
const REFRESH_TOKEN_KEY = 'souqna:refresh_token';
const PASSWORDS_KEY = 'souqna:mock-passwords';
const RESET_TOKENS_KEY = 'souqna:mock-reset-tokens';

const memoryStore = new Map<string, string>();
export const storage = {
  getItem: (k: string) => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : memoryStore.get(k) ?? null),
  setItem: (k: string, v: string) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
    else memoryStore.set(k, v);
  },
  removeItem: (k: string) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(k);
    else memoryStore.delete(k);
  },
};

type Override = Partial<Pick<MockUser, 'full_name' | 'phone' | 'default_location' | 'hasStore' | 'store_id' | 'role' | 'avatar_url'>>;

function read<T>(key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

function extraUsers(): MockUser[] {
  return read<MockUser[]>(EXTRA_KEY) ?? [];
}

function overrides(): Record<string, Override> {
  return read<Record<string, Override>>(OVERRIDES_KEY) ?? {};
}

function applyOverride(u: MockUser): MockUser {
  const o = overrides()[u.id];
  return o ? { ...u, ...o } : u;
}

function notifyAuthChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('souqna:auth-changed'));
    window.dispatchEvent(new CustomEvent('souqna:cart-changed'));
  }
}

function mergeGuestCart(userId: string) {
  try {
    const guestRaw = storage.getItem('souqna:cart:guest');
    if (!guestRaw) return;

    const guestCart = JSON.parse(guestRaw);
    if (!Array.isArray(guestCart) || guestCart.length === 0) return;

    const userKey = `souqna:cart:${userId}`;
    const userRaw = storage.getItem(userKey);
    const parsedUser = userRaw ? JSON.parse(userRaw) : null;
    const userCart = Array.isArray(parsedUser) ? parsedUser : [];

    const stockOv = read<Record<string, number>>('souqna:stock-overrides') ?? {};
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
      const existing = userCart.find((it: { variant_id: string; quantity: number }) => it && it.variant_id === item.variant_id);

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

    storage.setItem(userKey, JSON.stringify(userCart));
    storage.removeItem('souqna:cart:guest');
  } catch {
    // Abaikan kegagalan parsing agar alur autentikasi pengguna tidak terblokir
  }
}

function saveSession(u: MockUser) {
  storage.setItem(KEY, JSON.stringify(u));
  mergeGuestCart(u.id);
  notifyAuthChange();
}

const emailOf = (email: string) => email.trim().toLowerCase();
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export function currentSession(): MockUser | null {
  const s = read<MockUser>(KEY);
  return s ? applyOverride(s) : null;
}

function mockPasswords(): Record<string, string> {
  return read<Record<string, string>>(PASSWORDS_KEY) ?? {};
}

function getExpectedPassword(email: string): string {
  const e = emailOf(email);
  const passwords = mockPasswords();
  return passwords[e] ?? 'password123';
}

function savePassword(email: string, pass: string): void {
  const e = emailOf(email);
  const passwords = mockPasswords();
  passwords[e] = pass;
  storage.setItem(PASSWORDS_KEY, JSON.stringify(passwords));
}

function findByEmail(email: string): MockUser | null {
  const e = emailOf(email);
  return (
    extraUsers().find((u) => emailOf(u.email) === e) ??
    users.find((u) => emailOf(u.email) === e) ??
    null
  );
}

/** Login mock: validasi kredensial password; akun demo bawaan berpasangan dengan 'password123'. */
export function loginWithEmail(email: string, password = 'password123'): MockUser {
  if (!validEmail(email)) throw new Error('Email tidak valid.');
  clearTokens();

  const e = emailOf(email);
  const expected = getExpectedPassword(e);
  if (password !== expected) {
    throw new Error('Email atau kata sandi tidak cocok.');
  }

  const found = findByEmail(e);
  if (found) {
    const u = applyOverride(found);
    saveSession(u);
    return u;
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
  storage.setItem(EXTRA_KEY, JSON.stringify(all));
  savePassword(e, password);
  saveSession(u);
  return u;
}

/** Register mock: tolak email duplikat sama seperti backend 409, simpan password akun baru. */
export function register(name: string, email: string, password = 'password123'): MockUser {
  if (!name.trim()) throw new Error('Nama wajib diisi.');
  if (!validEmail(email)) throw new Error('Email tidak valid.');
  if (!password || password.length < 6) throw new Error('Kata sandi minimal 6 karakter.');

  const e = emailOf(email);
  const found = findByEmail(e);
  if (found) {
    throw new Error('Email sudah terdaftar dalam sistem.');
  }

  clearTokens();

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
  storage.setItem(EXTRA_KEY, JSON.stringify(all));
  savePassword(e, password);
  saveSession(u);
  return u;
}

/** Switch peran demo antar akun preset (bukan dari input user). */
export function loginAs(role: MockUser['role']): MockUser {
  clearTokens();
  const u = users.find((x) => x.role === role) ?? users[0];
  const merged = applyOverride(u);
  saveSession(merged);
  return merged;
}

/** Simulasi permintaan pemulihan kata sandi mock. */
export function mockForgotPassword(email: string): { ok: true; message: string; debug_token?: string } {
  if (!validEmail(email)) throw new Error('Format email tidak valid.');
  const e = emailOf(email);
  const found = findByEmail(e);
  let debug_token: string | undefined;

  if (found) {
    const token = 'rst-' + Math.random().toString(36).slice(2, 10);
    const tokens = read<Record<string, { email: string; expiresAt: number }>>(RESET_TOKENS_KEY) ?? {};
    tokens[token] = { email: e, expiresAt: Date.now() + 3600 * 1000 };
    storage.setItem(RESET_TOKENS_KEY, JSON.stringify(tokens));
    debug_token = token;
  }

  return {
    ok: true,
    message: 'Jika alamat email terdaftar dalam sistem, petunjuk pemulihan kata sandi telah disiapkan.',
    ...(debug_token ? { debug_token } : {}),
  };
}

/** Simulasi pengaturan ulang kata sandi dengan token mock. */
export function mockResetPassword(token: string, newPass: string): { ok: true; message: string } {
  if (!newPass || newPass.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  const tokens = read<Record<string, { email: string; expiresAt: number }>>(RESET_TOKENS_KEY) ?? {};
  const item = tokens[token];

  if (!item || item.expiresAt < Date.now()) {
    if (token !== 'demo-reset') {
      throw new Error('Tautan pemulihan kata sandi tidak valid atau telah kedaluwarsa.');
    }
  }

  const targetEmail = item?.email ?? 'budi@kampus.ac.id';
  savePassword(targetEmail, newPass);

  delete tokens[token];
  storage.setItem(RESET_TOKENS_KEY, JSON.stringify(tokens));

  return {
    ok: true,
    message: 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru Anda.',
  };
}

export function updateProfile(patch: Override): MockUser {
  const s = read<MockUser>(KEY);
  if (!s) throw new Error('Belum login.');
  if (patch.full_name !== undefined && !patch.full_name.trim()) throw new Error('Nama tidak boleh kosong.');
  const ov = overrides();
  ov[s.id] = { ...ov[s.id], ...patch };
  storage.setItem(OVERRIDES_KEY, JSON.stringify(ov));
  const u = applyOverride(s);
  saveSession(u);
  return u;
}

// Mode penjual per-user (UI state, bukan otorisasi). Guard tetap cek hasStore.
// Disimpan sebagai Record<userId, boolean> agar tidak bocor antar user.
function sellerModes(): Record<string, boolean> {
  return read<Record<string, boolean>>(MODE_KEY) ?? {};
}

export function isSellerMode(): boolean {
  const s = read<MockUser>(KEY);
  if (!s?.hasStore) return false;
  return sellerModes()[s.id] === true;
}

export function setSellerMode(active: boolean): void {
  const s = read<MockUser>(KEY);
  if (!s) return;
  if (!active) {
    const m = sellerModes();
    delete m[s.id];
    storage.setItem(MODE_KEY, JSON.stringify(m));
    return;
  }
  if (!s.hasStore) return;
  const m = sellerModes();
  m[s.id] = true;
  storage.setItem(MODE_KEY, JSON.stringify(m));
}

export function getAccessToken(): string | null {
  return storage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return storage.getItem(REFRESH_TOKEN_KEY);
}

export function saveTokens(accessToken: string, refreshToken?: string): void {
  storage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) storage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(REFRESH_TOKEN_KEY);
}

export function setSessionUser(u: MockUser, tokens?: { accessToken?: string; refreshToken?: string }): void {
  if (tokens?.accessToken) saveTokens(tokens.accessToken, tokens.refreshToken);
  saveSession(u);
}

export function logout() {
  storage.removeItem(KEY);
  clearTokens();
  notifyAuthChange();
}

/** Tandai sesi punya toko (dipanggil setelah createMyStore sukses). */
export function attachStore(storeId: string): MockUser {
  const s = read<MockUser>(KEY);
  if (!s) throw new Error('Belum login.');
  const nextRole = s.role === 'admin' ? 'admin' : 'merchant';
  const ov = overrides();
  ov[s.id] = { ...ov[s.id], hasStore: true, store_id: storeId, role: nextRole };
  storage.setItem(OVERRIDES_KEY, JSON.stringify(ov));
  // Sinkronkan juga bila user ada di extra-users (akun buyer baru).
  try {
    const raw = storage.getItem(EXTRA_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as MockUser[];
      const i = arr.findIndex((u) => u.id === s.id);
      if (i >= 0) {
        arr[i] = { ...arr[i], hasStore: true, store_id: storeId, role: nextRole };
        storage.setItem(EXTRA_KEY, JSON.stringify(arr));
      }
    }
  } catch { /* abaikan */ }
  const u = applyOverride(s);
  saveSession(u);
  return u;
}
