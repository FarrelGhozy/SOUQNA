export function getEnv(key: string, fallback: string): string {
  if (typeof process !== 'undefined' && process.env && process.env[key] !== undefined) {
    return process.env[key]!;
  }
  try {
    if (key === 'VITE_USE_MOCK' && import.meta.env?.VITE_USE_MOCK !== undefined) {
      return String(import.meta.env.VITE_USE_MOCK);
    }
    if (key === 'VITE_API_BASE_URL' && import.meta.env?.VITE_API_BASE_URL !== undefined) {
      return String(import.meta.env.VITE_API_BASE_URL);
    }
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    if (meta.env && meta.env[key] !== undefined) {
      return String(meta.env[key]);
    }
  } catch {
    // Abaikan jika import.meta.env tidak tersedia
  }
  return fallback;
}

let mockModeOverride: boolean | null = null;

export function setUseMock(useMock: boolean | null): void {
  mockModeOverride = useMock;
}

export function isMockActive(): boolean {
  if (mockModeOverride !== null) return mockModeOverride;
  return getEnv('VITE_USE_MOCK', 'true') !== 'false';
}

export const API_BASE_URL = getEnv('VITE_API_BASE_URL', 'http://localhost:3000/api/v1');
