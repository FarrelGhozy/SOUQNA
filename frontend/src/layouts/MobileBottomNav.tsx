import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  CartIcon,
  DashboardIcon,
  HomeIcon,
  OrdersIcon,
  SearchIcon,
  StoreIcon,
  UserIcon,
} from '../components/ui/Icons.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import { useCartStore } from '../stores/useCartStore.js';

const mobileItemClass = ({ isActive }: { isActive: boolean }) =>
  `mobile-bottom-item${isActive ? ' is-active' : ''}`;

export function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  const setSellerMode = useAuthStore((s) => s.setSellerMode);
  const cartCount = useCartStore((s) => s.totalCount);
  const location = useLocation();
  const navigate = useNavigate();

  const sellerMode = Boolean(user?.hasStore && location.pathname.startsWith('/merchant'));
  const isAdminArea =
    location.pathname.startsWith('/admin') || (user?.role === 'admin' && location.pathname === '/admin');

  if (isAdminArea) {
    return (
      <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah Admin">
        <NavLink to="/admin" end className={mobileItemClass}>
          <DashboardIcon size={20} />
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/admin/users" className={mobileItemClass}>
          <UserIcon size={20} />
          <span>Pengguna</span>
        </NavLink>
        <NavLink to="/admin/products" className={mobileItemClass}>
          <StoreIcon size={20} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/admin/orders" className={mobileItemClass}>
          <OrdersIcon size={20} />
          <span>Pesanan</span>
        </NavLink>
        <NavLink to="/" className={mobileItemClass}>
          <HomeIcon size={20} />
          <span>Pasar</span>
        </NavLink>
      </nav>
    );
  }

  if (sellerMode) {
    return (
      <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah Penjual">
        <NavLink to="/merchant" end className={mobileItemClass}>
          <HomeIcon size={20} />
          <span>Ringkasan</span>
        </NavLink>
        <NavLink to="/merchant/products" className={mobileItemClass}>
          <StoreIcon size={20} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/merchant/orders" className={mobileItemClass}>
          <OrdersIcon size={20} />
          <span>Pesanan</span>
        </NavLink>
        <NavLink to="/merchant/store" className={mobileItemClass}>
          <UserIcon size={20} />
          <span>Toko</span>
        </NavLink>
        <button
          type="button"
          className="mobile-bottom-item"
          aria-label="Kembali ke Mode Pembeli"
          onClick={() => {
            setSellerMode(false);
            navigate('/');
          }}
        >
          <SearchIcon size={20} />
          <span>Pasar</span>
        </button>
      </nav>
    );
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah Mobile">
      <NavLink to="/" end className={mobileItemClass}>
        <HomeIcon size={20} />
        <span>Beranda</span>
      </NavLink>
      <NavLink to="/search" className={mobileItemClass}>
        <SearchIcon size={20} />
        <span>Cari</span>
      </NavLink>
      <NavLink to="/cart" className={mobileItemClass}>
        <CartIcon size={20} />
        <span>Keranjang</span>
        {cartCount > 0 && <span className="mobile-bottom-badge">{cartCount}</span>}
      </NavLink>
      <NavLink to="/orders" className={mobileItemClass}>
        <OrdersIcon size={20} />
        <span>Pesanan</span>
      </NavLink>
      <NavLink to={user ? '/me' : '/login'} className={mobileItemClass}>
        <UserIcon size={20} />
        <span>{user ? 'Akun' : 'Masuk'}</span>
      </NavLink>
    </nav>
  );
}
