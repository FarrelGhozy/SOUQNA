import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.js';
import { Button } from '../../../components/ui/Button.js';
import { ShieldIcon, StoreIcon } from '../../../components/ui/Icons.js';
import { useAuthStore } from '../../../stores/useAuthStore.js';
import type { MockUser } from '../../../types/index.js';

const MERCHANT_SHORTCUTS = [
  { to: '/merchant/products', label: 'Daftar Produk Toko' },
  { to: '/merchant/orders', label: 'Pesanan Masuk' },
  { to: '/merchant/store', label: 'Pengaturan Toko' },
];

const ADMIN_SHORTCUTS = [
  { to: '/admin/users', label: 'Pengguna' },
  { to: '/admin/stores', label: 'Toko Merchant' },
  { to: '/admin/products', label: 'Produk' },
  { to: '/admin/categories', label: 'Kategori' },
  { to: '/admin/orders', label: 'Pesanan' },
  { to: '/admin/vouchers', label: 'Voucher' },
  { to: '/admin/audit-logs', label: 'Audit Log' },
];

export function RoleTransitionCards({ user }: { user: MockUser }) {
  const navigate = useNavigate();
  const setSellerMode = useAuthStore((s) => s.setSellerMode);

  const openMerchantDashboard = () => {
    setSellerMode(true);
    navigate('/merchant');
  };

  return (
    <>
      {user.hasStore ? (
        <div className="card role-switch-card-merchant">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--unida-navy)' }}>
                <StoreIcon size={20} />
                <h3 style={{ fontSize: '17px', margin: 0, fontWeight: 700 }}>
                  Panel Penjual (Merchant Centre)
                </h3>
                <Badge variant="gold">Toko Terverifikasi</Badge>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--unida-text)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                Beralih ke antarmuka penjual untuk mengelola etalase produk, menyesuaikan stok varian, dan memproses pesanan COD masuk toko Anda.
              </p>
            </div>
            <Button type="button" variant="primary" size="md" onClick={openMerchantDashboard}>
              Masuk ke Panel Merchant
            </Button>
          </div>

          <div className="role-shortcut-row" style={{ borderTopColor: 'rgba(212, 175, 55, 0.25)' }}>
            {MERCHANT_SHORTCUTS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setSellerMode(true)}
                className="btn btn-sm btn-ghost role-shortcut-link"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 'var(--space-5)', background: 'var(--gold-soft)', borderColor: 'var(--unida-gold)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ color: 'var(--unida-navy)', fontSize: '15px' }}>
                Ingin Berjualan di SOUQNA?
              </strong>
              <div style={{ fontSize: '13px', color: 'var(--unida-text)', marginTop: 2 }}>
                Buka toko kampus Anda gratis dan pasarkan produk ke seluruh civitas akademika UNIDA Gontor.
              </div>
            </div>
            <Link to="/become-merchant">
              <Button type="button" variant="gold" size="sm">
                Buka Toko Sekarang
              </Button>
            </Link>
          </div>
        </div>
      )}

      {user.role === 'admin' && (
        <div className="card role-switch-card-admin">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--unida-navy)' }}>
                <ShieldIcon size={20} />
                <h3 style={{ fontSize: '17px', margin: 0, fontWeight: 700 }}>
                  Panel Administrator SOUQNA
                </h3>
                <Badge variant="gold">Hak Akses Penuh</Badge>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                Pusat kendali operasional marketplace kampus untuk moderasi toko merchant, manajemen kategori, verifikasi produk, audit log, dan voucher diskon.
              </p>
            </div>
            <Button type="button" variant="gold" size="md" onClick={() => navigate('/admin')}>
              Masuk ke Panel Admin
            </Button>
          </div>

          <div className="role-shortcut-row">
            {ADMIN_SHORTCUTS.map((link) => (
              <Link key={link.to} to={link.to} className="btn btn-sm btn-ghost role-shortcut-link">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
