import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SouqnaLogo } from '../components/ui/SouqnaLogo.js';
import { applyNoIndexMeta } from '../utils/seo.js';

export function AuthLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    const title =
      pathname === '/register'
        ? 'Daftar Akun | SOUQNA'
        : pathname === '/reset-password'
          ? 'Atur Ulang Kata Sandi | SOUQNA'
          : 'Masuk | SOUQNA';
    applyNoIndexMeta(title, pathname);
  }, [pathname]);

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="auth-brand-pane">
          <div>
            <div className="auth-brand-logo">
              <SouqnaLogo
                variant="horizontal"
                theme="dark"
                size="lg"
                subtext="Pasar Digital UNIDA Gontor"
              />
            </div>
            <div className="auth-brand-copy">
              <h2 style={{ color: 'var(--surface)', fontSize: '24px', marginBottom: 'var(--space-3)' }}>
                Pasar Digital Kampus UNIDA Gontor
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '14px', lineHeight: 1.6 }}>
                Platform jual-beli civitas akademika UNIDA Gontor. Belanja mudah, bayar di tempat (COD) aman dan transparan langsung di lingkungan kampus.
              </p>
            </div>
          </div>
          <div className="auth-brand-points">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--unida-gold)', fontSize: '13px', fontWeight: 600 }}>
              <span>✓ Sistem COD Kampus</span>
              <span>•</span>
              <span>✓ UMKM Mahasiswa</span>
            </div>
          </div>
        </div>

        <div className="auth-form-pane">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
