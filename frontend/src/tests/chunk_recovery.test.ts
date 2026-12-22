import { describe, expect, it } from 'bun:test';
import {
  isChunkLoadError,
  reloadForNewVersion,
  type StorageLike,
} from '../components/common/ErrorBoundary.js';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('Chunk Load Recovery', () => {
  it('mendeteksi pola error dynamic import / chunk lama', () => {
    expect(
      isChunkLoadError(
        new TypeError(
          'Failed to fetch dynamically imported module: https://souqna.utc.web.id/assets/AdminDashboardPage-De3Pkzdl.js'
        )
      )
    ).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError({ message: 'ChunkLoadError: Loading chunk 4 failed.' })).toBe(true);
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/index.css'))).toBe(true);
  });

  it('tidak salah menandai error jaringan atau validasi biasa', () => {
    expect(isChunkLoadError(new Error('Network Error'))).toBe(false);
    expect(isChunkLoadError(new Error('Email wajib diisi.'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('memicu reload maksimal sekali dalam cooldown 15 detik', () => {
    const storage = createMemoryStorage();
    let count = 0;
    const reload = () => {
      count += 1;
    };

    expect(reloadForNewVersion(storage, reload, 1_000)).toBe(true);
    expect(count).toBe(1);

    expect(reloadForNewVersion(storage, reload, 5_000)).toBe(false);
    expect(count).toBe(1);

    expect(reloadForNewVersion(storage, reload, 16_000)).toBe(true);
    expect(count).toBe(2);
  });

  it('tetap aman bila storage melempar exception', () => {
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    };
    let count = 0;
    expect(
      reloadForNewVersion(
        brokenStorage,
        () => {
          count += 1;
        },
        10_000
      )
    ).toBe(true);
    expect(count).toBe(1);
  });
});
