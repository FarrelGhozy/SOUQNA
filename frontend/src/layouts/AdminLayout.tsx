import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { applyNoIndexMeta } from '../utils/seo.js';
import { AppShell } from './AppShell.js';

const adminPillClass = ({ isActive }: { isActive: boolean }) =>
  `mobile-admin-pill${isActive ? ' is-active' : ''}`;

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/users', label: 'Pengguna' },
  { to: '/admin/stores', label: 'Toko' },
  { to: '/admin/categories', label: 'Kategori' },
  { to: '/admin/products', label: 'Moderasi' },
  { to: '/admin/orders', label: 'Pesanan' },
  { to: '/admin/vouchers', label: 'Voucher' },
  { to: '/admin/audit-logs', label: 'Log Audit' },
];

export function AdminLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    applyNoIndexMeta('Panel Admin | SOUQNA', pathname);
  }, [pathname]);

  return (
    <AppShell>
      <div className="mobile-admin-bar" aria-label="Navigasi Cepat Admin Mobile">
        {ADMIN_LINKS.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={adminPillClass}>
            {item.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </AppShell>
  );
}
