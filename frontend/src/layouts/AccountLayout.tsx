import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { applyNoIndexMeta } from '../utils/seo.js';
import { AppShell } from './AppShell.js';

export function AccountLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    applyNoIndexMeta('Akun & Pesanan | SOUQNA', pathname);
  }, [pathname]);

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
