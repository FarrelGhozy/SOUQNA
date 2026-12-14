import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '../components/ui/Avatar.js';
import { Button } from '../components/ui/Button.js';
import { SouqnaLogo } from '../components/ui/SouqnaLogo.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import { useCartStore } from '../stores/useCartStore.js';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `app-nav-link${isActive ? ' is-active' : ''}`;

export function Header() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const setSellerMode = useAuthStore((s) => s.setSellerMode);
  const cartCount = useCartStore((s) => s.totalCount);

  const location = useLocation();
  const navigate = useNavigate();

  const sellerMode = Boolean(user?.hasStore && location.pathname.startsWith('/merchant'));
  const adminMode = Boolean(user?.role === 'admin' && location.pathname.startsWith('/admin'));

  const handleLeaveSellerMode = () => {
    setSellerMode(false);
    navigate('/');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="app-header">
      <div className="container app-header-inner">
        <div className="app-header-brand">
          <Link
            to={adminMode ? '/admin' : sellerMode ? '/merchant' : '/'}
            className="app-header-brand-link"
            aria-label={
              adminMode ? 'SOUQNA Panel Admin' : sellerMode ? 'SOUQNA Dashboard Toko' : 'SOUQNA Beranda'
            }
          >
            <SouqnaLogo variant="horizontal" theme="dark" size="md" />
          </Link>
          {adminMode && <span className="app-admin-pill">Admin</span>}
        </div>

        <nav
          className="desktop-nav"
          aria-label={
            adminMode ? 'Navigasi Admin' : sellerMode ? 'Navigasi Penjual' : 'Navigasi Utama'
          }
        >
          {adminMode ? (
            <>
              <NavLink to="/admin" end className={navLinkClass}>Dashboard</NavLink>
              <NavLink to="/admin/users" className={navLinkClass}>Pengguna</NavLink>
              <NavLink to="/admin/stores" className={navLinkClass}>Toko</NavLink>
              <NavLink to="/admin/categories" className={navLinkClass}>Kategori</NavLink>
              <NavLink to="/admin/products" className={navLinkClass}>Produk</NavLink>
              <NavLink to="/admin/orders" className={navLinkClass}>Pesanan</NavLink>
              <NavLink to="/admin/vouchers" className={navLinkClass}>Voucher</NavLink>
              <NavLink to="/admin/audit-logs" className={navLinkClass}>Log Audit</NavLink>
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={() => navigate('/')}
                style={{ marginLeft: 8 }}
              >
                Kembali ke Pasar
              </Button>
            </>
          ) : sellerMode ? (
            <>
              <NavLink to="/merchant" end className={navLinkClass}>Ringkasan</NavLink>
              <NavLink to="/merchant/products" className={navLinkClass}>Produk</NavLink>
              <NavLink to="/merchant/orders" className={navLinkClass}>Pesanan Masuk</NavLink>
              <NavLink to="/merchant/store" className={navLinkClass}>Pengaturan Toko</NavLink>
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={handleLeaveSellerMode}
                style={{ marginLeft: 8 }}
              >
                Kembali ke Pasar
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/" end className={navLinkClass}>Beranda</NavLink>
              <NavLink to="/search" className={navLinkClass}>Cari</NavLink>
              <NavLink to="/categories" className={navLinkClass}>Kategori</NavLink>
              <NavLink
                to="/cart"
                className={navLinkClass}
                aria-label={`Keranjang ${cartCount} item`}
              >
                Keranjang
                {cartCount > 0 && <span className="app-cart-badge">{cartCount}</span>}
              </NavLink>
              {user && <NavLink to="/orders" className={navLinkClass}>Pesanan</NavLink>}
              {user && <NavLink to="/wishlist" className={navLinkClass}>Wishlist</NavLink>}
            </>
          )}
        </nav>

        <div className="app-user-actions">
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Link
                to="/me"
                className="app-profile-link"
                aria-label={`Profil ${user.full_name}`}
              >
                <Avatar
                  key={user.avatar_url || 'initial'}
                  src={user.avatar_url}
                  name={user.full_name}
                  size={32}
                  className="app-header-avatar"
                />
                <span className="user-name-text">{user.full_name.split(' ')[0]}</span>
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleLogout()}
              >
                Keluar
              </Button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link to="/login" className="btn btn-sm btn-ghost" style={{ color: 'var(--surface)' }}>
                Masuk
              </Link>
              <Link to="/register" className="btn btn-sm btn-gold">
                Daftar
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
