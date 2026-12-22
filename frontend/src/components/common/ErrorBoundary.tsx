import React, { useEffect, useState } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Button } from '../ui/Button.js';
import { Card, CardBody } from '../ui/Card.js';

const CHUNK_RELOAD_KEY = 'souqna:chunk-reload-at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'chunkloaderror',
  'loading chunk',
  'unable to preload css',
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const text =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : '';
  const lower = text.toLowerCase();
  return CHUNK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function canReloadForNewVersion(
  storage?: StorageLike | null,
  now: number = Date.now()
): boolean {
  const store = storage === undefined ? getSafeSessionStorage() : storage;
  try {
    if (store) {
      const lastAttempt = Number(store.getItem(CHUNK_RELOAD_KEY) ?? '0');
      if (Number.isFinite(lastAttempt) && lastAttempt > 0 && now - lastAttempt < CHUNK_RELOAD_COOLDOWN_MS) {
        return false;
      }
    }
  } catch {
    return true;
  }
  return true;
}

export function reloadForNewVersion(
  storage?: StorageLike | null,
  reloadFn: () => void = () => window.location.reload(),
  now: number = Date.now()
): boolean {
  const store = storage === undefined ? getSafeSessionStorage() : storage;
  if (!canReloadForNewVersion(store, now)) {
    return false;
  }
  try {
    store?.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // Tetap lanjut reload sekali meski storage diblokir browser.
  }
  reloadFn();
  return true;
}

function getSafeSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function ErrorFallbackCard({
  title,
  message,
  showAutoReloading = false,
}: {
  title: string;
  message: string;
  showAutoReloading?: boolean;
}) {
  return (
    <div className="error-fallback">
      <Card style={{ maxWidth: 460, width: '100%' }}>
        <CardBody style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ color: 'var(--unida-navy)', margin: 0 }}>{title}</h2>
          <p className="text-muted text-sm" style={{ margin: 0 }}>{message}</p>
          {!showAutoReloading && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Muat Ulang Halaman
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  window.location.href = '/';
                }}
              >
                Ke Beranda
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

export function RouteErrorFallback() {
  const error = useRouteError();
  const isChunkError = isChunkLoadError(error);
  const [reloading] = useState(() => isChunkError && canReloadForNewVersion());

  useEffect(() => {
    if (isChunkError && reloading) {
      reloadForNewVersion();
    }
  }, [isChunkError, reloading]);

  if (isChunkError) {
    return (
      <ErrorFallbackCard
        title="Memperbarui Aplikasi"
        message={
          reloading
            ? 'Versi baru SOUQNA tersedia. Memuat ulang halaman...'
            : 'Versi halaman di tab ini sudah diperbarui di server. Silakan muat ulang halaman.'
        }
        showAutoReloading={reloading}
      />
    );
  }

  const message = isRouteErrorResponse(error)
    ? error.status === 404
      ? 'Halaman yang Anda tuju tidak ditemukan.'
      : error.statusText || 'Permintaan halaman gagal diproses.'
    : error instanceof Error
      ? error.message || 'Terjadi kesalahan pada tampilan aplikasi.'
      : 'Terjadi kesalahan pada tampilan aplikasi.';

  return <ErrorFallbackCard title="Terjadi Gangguan Tampilan" message={message} />;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isChunkError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const chunkError = isChunkLoadError(error);
    return {
      hasError: true,
      isChunkError: chunkError,
      errorMessage: chunkError
        ? 'Versi halaman di tab ini sudah diperbarui di server. Silakan muat ulang halaman.'
        : error.message || 'Terjadi kesalahan pada tampilan aplikasi.',
    };
  }

  componentDidCatch(error: Error) {
    if (isChunkLoadError(error)) {
      reloadForNewVersion();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallbackCard
          title={this.state.isChunkError ? 'Memperbarui Aplikasi' : 'Terjadi Gangguan Tampilan'}
          message={this.state.errorMessage}
        />
      );
    }

    return this.props.children;
  }
}
