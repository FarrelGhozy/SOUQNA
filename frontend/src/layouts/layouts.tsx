import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { currentSession, isSellerMode, logout, setSellerMode } from '../lib/mock-auth.js';
import { api } from '../lib/api-client.js';
import { Badge } from '../components/ui/Badge.js';
import { SouqnaLogo } from '../components/ui/SouqnaLogo.js';
import { Footer } from '../components/Footer.js';
import {
  HomeIcon,
  SearchIcon,
  CartIcon,
  OrdersIcon,
  UserIcon,
  StoreIcon,
  DashboardIcon,
} from '../components/ui/Icons.js';

function Header() {
  const [s, setS] = useState(() => currentSession());
  const location = useLocation();
  const sellerMode = Boolean(s?.hasStore && location.pathname.startsWith('/merchant'));
  const adminMode = Boolean(s?.role === 'admin' && location.pathname.startsWith('/admin'));
  const nav = useNavigate();
  const [cartCount, setCartCount] = useState<number>(0);

  useEffect(() => {
    setS(currentSession());
  }, [location.pathname]);

  useEffect(() => {
    const handleAuth = () => setS(currentSession());
    window.addEventListener('souqna:auth-changed', handleAuth);
    window.addEventListener('storage', handleAuth);
    return () => {
      window.removeEventListener('souqna:auth-changed', handleAuth);
      window.removeEventListener('storage', handleAuth);
    };
  }, []);

  const refreshCart = () => {
    if (sellerMode || adminMode) {
      setCartCount(0);
      return;
    }
    api.getCart().then((c) => {
      setCartCount(c.reduce((sum, i) => sum + i.quantity, 0));
    }).catch(() => {});
  };

  useEffect(() => {
    refreshCart();
  }, [location.pathname, sellerMode, adminMode, s]);

  useEffect(() => {
    window.addEventListener('souqna:cart-changed', refreshCart);
    return () => {
      window.removeEventListener('souqna:cart-changed', refreshCart);
    };
  }, [sellerMode, adminMode]);

  const navLinkStyle = ({ isActive }: { isActive: boolean }) => ({
    color: isActive ? 'var(--unida-gold)' : 'var(--surface)',
    fontWeight: isActive ? 700 : 500,
    textDecoration: 'none',
    fontSize: '13px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 10px',
    borderRadius: 'var(--radius-sm)',
    transition: 'color var(--transition-fast), background var(--transition-fast)',
    background: isActive ? 'rgba(212, 175, 55, 0.15)' : 'transparent',
    whiteSpace: 'nowrap' as const,
  });

  return (
    <header
      style={{
        background: 'var(--topbar-bg, linear-gradient(90deg, var(--unida-blue) 0%, var(--unida-blue-hover) 40%, var(--unida-navy) 100%))',
        color: 'var(--surface)',
        borderBottom: '2px solid var(--unida-gold)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}
    >
      <div
        className="container"
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)',
        }}
      >
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <Link
            to={adminMode ? '/admin' : sellerMode ? '/merchant' : '/'}
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
            }}
            aria-label={adminMode ? 'SOUQNA Panel Admin' : sellerMode ? 'SOUQNA Dashboard Toko' : 'SOUQNA Beranda'}
          >
            <SouqnaLogo
              variant="horizontal"
              theme="dark"
              size="md"
            />
          </Link>
          {adminMode && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 800,
                background: 'var(--unida-gold)',
                color: 'var(--unida-navy)',
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                lineHeight: 1.2,
                display: 'inline-block',
              }}
            >
              Admin
            </span>
          )}
        </div>

        {/* Desktop Navigation Links: mode admin & penjual sembunyikan navbar pembeli */}
        <nav
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}
          className="desktop-nav"
          aria-label={adminMode ? 'Navigasi Admin' : sellerMode ? 'Navigasi Penjual' : 'Navigasi Utama'}
        >
          {adminMode ? (
            <>
              <NavLink to="/admin" end style={navLinkStyle}>
                Dashboard
              </NavLink>
              <NavLink to="/admin/users" style={navLinkStyle}>
                Pengguna
              </NavLink>
              <NavLink to="/admin/stores" style={navLinkStyle}>
                Toko
              </NavLink>
              <NavLink to="/admin/categories" style={navLinkStyle}>
                Kategori
              </NavLink>
              <NavLink to="/admin/products" style={navLinkStyle}>
                Produk
              </NavLink>
              <NavLink to="/admin/orders" style={navLinkStyle}>
                Pesanan
              </NavLink>
              <NavLink to="/admin/vouchers" style={navLinkStyle}>
                Voucher
              </NavLink>
              <NavLink to="/admin/audit-logs" style={navLinkStyle}>
                Log Audit
              </NavLink>
              <button
                onClick={() => nav('/')}
                className="btn btn-sm btn-gold"
                style={{ fontSize: '12px', minHeight: 32, marginLeft: 8 }}
              >
                Kembali ke Pasar
              </button>
            </>
          ) : sellerMode ? (
            <>
              <NavLink to="/merchant" end style={navLinkStyle}>
                Ringkasan
              </NavLink>
              <NavLink to="/merchant/products" style={navLinkStyle}>
                Produk
              </NavLink>
              <NavLink to="/merchant/orders" style={navLinkStyle}>
                Pesanan Masuk
              </NavLink>
              <NavLink to="/merchant/store" style={navLinkStyle}>
                Pengaturan Toko
              </NavLink>
              <button
                onClick={() => {
                  setSellerMode(false);
                  nav('/');
                }}
                className="btn btn-sm btn-gold"
                style={{ fontSize: '12px', minHeight: 32, marginLeft: 8 }}
              >
                Kembali ke Pasar
              </button>
            </>
          ) : (
            <>
              <NavLink to="/" style={navLinkStyle}>Beranda</NavLink>
              <NavLink to="/search" style={navLinkStyle}>Cari</NavLink>
              <NavLink to="/categories" style={navLinkStyle}>Kategori</NavLink>
              <NavLink to="/cart" style={navLinkStyle} aria-label={`Keranjang ${cartCount} item`}>
                Keranjang
                {cartCount > 0 && (
                  <span
                    style={{
                      background: 'var(--unida-gold)',
                      color: 'var(--unida-navy)',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-full)',
                    }}
                  >
                    {cartCount}
                  </span>
                )}
              </NavLink>
              {s && <NavLink to="/orders" style={navLinkStyle}>Pesanan</NavLink>}
              {s && <NavLink to="/wishlist" style={navLinkStyle}>Wishlist</NavLink>}
            </>
          )}
        </nav>

        {/* User Account / Auth Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexShrink: 0 }}>
          {s ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Link
                to="/me"
                style={{
                  color: 'var(--surface)',
                  textDecoration: 'none',
                  fontSize: '14px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
                aria-label={`Profil ${s.full_name}`}
              >
                {s.avatar_url ? (
                  <img
                    src={s.avatar_url}
                    alt={s.full_name}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1.5px solid var(--unida-gold)',
                      background: 'var(--surface)',
                    }}
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const fb = e.currentTarget.nextElementSibling as HTMLElement;
                      if (fb) fb.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: 'var(--unida-blue)',
                    color: 'var(--surface)',
                    display: s.avatar_url ? 'none' : 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13px',
                    fontWeight: 700,
                    border: '1px solid var(--unida-gold)',
                  }}
                >
                  {s.full_name.charAt(0).toUpperCase()}
                </div>
                <span className="user-name-text">{s.full_name.split(' ')[0]}</span>
              </Link>
              <button
                onClick={() => {
                  logout();
                  nav('/');
                }}
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '12px', minHeight: 32 }}
              >
                Keluar
              </button>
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

function MobileBottomNav() {
  const [s, setS] = useState(() => currentSession());
  const location = useLocation();
  const sellerMode = Boolean(s?.hasStore && location.pathname.startsWith('/merchant'));
  const isAdminArea = location.pathname.startsWith('/admin') || (s?.role === 'admin' && location.pathname === '/admin');
  const nav = useNavigate();
  const [cartCount, setCartCount] = useState<number>(0);

  useEffect(() => {
    setS(currentSession());
  }, [location.pathname]);

  useEffect(() => {
    const handleAuth = () => setS(currentSession());
    window.addEventListener('souqna:auth-changed', handleAuth);
    window.addEventListener('storage', handleAuth);
    return () => {
      window.removeEventListener('souqna:auth-changed', handleAuth);
      window.removeEventListener('storage', handleAuth);
    };
  }, []);

  const refreshCart = () => {
    if (sellerMode || isAdminArea) {
      setCartCount(0);
      return;
    }
    api.getCart().then((c) => {
      setCartCount(c.reduce((sum, i) => sum + i.quantity, 0));
    }).catch(() => {});
  };

  useEffect(() => {
    refreshCart();
  }, [location.pathname, sellerMode, isAdminArea, s]);

  useEffect(() => {
    window.addEventListener('souqna:cart-changed', refreshCart);
    return () => {
      window.removeEventListener('souqna:cart-changed', refreshCart);
    };
  }, [sellerMode, isAdminArea]);

  const navItemStyle = ({ isActive }: { isActive: boolean }) => ({
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    fontSize: '11px',
    fontWeight: isActive ? 700 : 500,
    color: isActive ? 'var(--unida-gold)' : 'rgba(255,255,255,0.75)',
    textDecoration: 'none',
    position: 'relative' as const,
    flex: 1,
    height: '100%',
    minHeight: 48,
    transition: 'color var(--transition-fast)',
  });

  if (isAdminArea) {
    return (
      <nav
        className="mobile-bottom-nav"
        aria-label="Navigasi Bawah Admin"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: 62,
          background: 'var(--unida-navy)',
          borderTop: '2px solid var(--unida-gold)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          zIndex: 100,
        }}
      >
        <NavLink to="/admin" end style={navItemStyle}>
          <DashboardIcon size={20} />
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/admin/users" style={navItemStyle}>
          <UserIcon size={20} />
          <span>Pengguna</span>
        </NavLink>
        <NavLink to="/admin/products" style={navItemStyle}>
          <StoreIcon size={20} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/admin/orders" style={navItemStyle}>
          <OrdersIcon size={20} />
          <span>Pesanan</span>
        </NavLink>
        <NavLink to="/" style={navItemStyle}>
          <HomeIcon size={20} />
          <span>Pasar</span>
        </NavLink>
      </nav>
    );
  }

  if (sellerMode) {
    return (
      <nav
        className="mobile-bottom-nav"
        aria-label="Navigasi Bawah Penjual"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: 62,
          background: 'var(--unida-navy)',
          borderTop: '2px solid var(--unida-gold)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          zIndex: 100,
        }}
      >
        <NavLink to="/merchant" end style={navItemStyle}>
          <HomeIcon size={20} />
          <span>Ringkasan</span>
        </NavLink>
        <NavLink to="/merchant/products" style={navItemStyle}>
          <StoreIcon size={20} />
          <span>Produk</span>
        </NavLink>
        <NavLink to="/merchant/orders" style={navItemStyle}>
          <OrdersIcon size={20} />
          <span>Pesanan</span>
        </NavLink>
        <NavLink to="/merchant/store" style={navItemStyle}>
          <UserIcon size={20} />
          <span>Toko</span>
        </NavLink>
        <button
          onClick={() => {
            setSellerMode(false);
            nav('/');
          }}
          aria-label="Kembali ke Mode Pembeli"
          style={{
            ...navItemStyle({ isActive: false }),
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <SearchIcon size={20} />
          <span>Pasar</span>
        </button>
      </nav>
    );
  }

  return (
    <nav
      className="mobile-bottom-nav"
      aria-label="Navigasi Bawah Mobile"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: 62,
        background: 'var(--unida-navy)',
        borderTop: '2px solid var(--unida-gold)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        zIndex: 100,
      }}
    >
      <NavLink to="/" style={navItemStyle}>
        <HomeIcon size={20} />
        <span>Beranda</span>
      </NavLink>
      <NavLink to="/search" style={navItemStyle}>
        <SearchIcon size={20} />
        <span>Cari</span>
      </NavLink>
      <NavLink to="/cart" style={navItemStyle}>
        <CartIcon size={20} />
        <span>Keranjang</span>
        {cartCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 4,
              right: '25%',
              background: 'var(--unida-gold)',
              color: 'var(--unida-navy)',
              fontSize: '10px',
              fontWeight: 800,
              padding: '1px 5px',
              borderRadius: 'var(--radius-full)',
            }}
          >
            {cartCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/orders" style={navItemStyle}>
        <OrdersIcon size={20} />
        <span>Pesanan</span>
      </NavLink>
      <NavLink to={s ? '/me' : '/login'} style={navItemStyle}>
        <UserIcon size={20} />
        <span>{s ? 'Akun' : 'Masuk'}</span>
      </NavLink>
    </nav>
  );
}

export function PublicLayout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <Header />
      <main id="main-content" className="container" style={{ padding: 'var(--space-6) var(--space-4)', flex: 1, paddingBottom: 80 }}>
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}

export function AccountLayout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <Header />
      <main id="main-content" className="container" style={{ padding: 'var(--space-6) var(--space-4)', flex: 1, paddingBottom: 80 }}>
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}

export function MerchantLayout() {
  const s = currentSession();
  useEffect(() => {
    // Akses akun toko langsung fokus ke penjual.
    if (s?.hasStore && !isSellerMode()) setSellerMode(true);
  }, [s?.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <Header />
      <div className="container" style={{ padding: 'var(--space-6) var(--space-4)', flex: 1, paddingBottom: 80 }}>
        <main id="main-content" style={{ width: '100%' }}>
          <Outlet />
        </main>
      </div>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}

function AdminMobileNav() {
  const pillStyle = ({ isActive }: { isActive: boolean }) => ({
    padding: '6px 12px',
    borderRadius: 'var(--radius-full)',
    textDecoration: 'none',
    fontSize: '12px',
    fontWeight: isActive ? 700 : 500,
    color: isActive ? 'var(--unida-navy)' : 'var(--unida-text)',
    background: isActive ? 'var(--gold-soft)' : 'var(--surface)',
    border: isActive ? '1px solid var(--unida-gold)' : '1px solid var(--border)',
    whiteSpace: 'nowrap' as const,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
  });

  return (
    <div
      className="mobile-admin-bar"
      aria-label="Navigasi Cepat Admin Mobile"
      style={{
        overflowX: 'auto',
        gap: 6,
        paddingBottom: 8,
        marginBottom: 16,
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <NavLink to="/admin" end style={pillStyle}>Dashboard</NavLink>
      <NavLink to="/admin/users" style={pillStyle}>Pengguna</NavLink>
      <NavLink to="/admin/stores" style={pillStyle}>Toko</NavLink>
      <NavLink to="/admin/categories" style={pillStyle}>Kategori</NavLink>
      <NavLink to="/admin/products" style={pillStyle}>Moderasi</NavLink>
      <NavLink to="/admin/orders" style={pillStyle}>Pesanan</NavLink>
      <NavLink to="/admin/vouchers" style={pillStyle}>Voucher</NavLink>
      <NavLink to="/admin/audit-logs" style={pillStyle}>Log Audit</NavLink>
    </div>
  );
}

export function AdminLayout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <Header />
      <div className="container" style={{ padding: 'var(--space-6) var(--space-4)', flex: 1, paddingBottom: 80 }}>
        <main id="main-content" style={{ width: '100%' }}>
          <AdminMobileNav />
          <Outlet />
        </main>
      </div>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}

export function AuthLayout() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--unida-bg)',
        padding: 'var(--space-4)',
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: 920,
          width: '100%',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          borderRadius: 'var(--radius-lg)',
        }}
      >
        <div
          style={{
            background: 'var(--unida-navy)',
            color: 'var(--surface)',
            padding: 'var(--space-8)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <SouqnaLogo
                variant="horizontal"
                theme="dark"
                size="lg"
                subtext="Pasar Digital UNIDA Gontor"
              />
            </div>
            <h2 style={{ color: 'var(--surface)', fontSize: '24px', marginBottom: 'var(--space-3)' }}>
              Pasar Digital Kampus UNIDA Gontor
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '14px', lineHeight: 1.6 }}>
              Platform jual-beli civitas akademika UNIDA Gontor. Belanja mudah, bayar di tempat (COD) aman dan transparan langsung di lingkungan kampus.
            </p>
          </div>
          <div style={{ marginTop: 'var(--space-8)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--unida-gold)', fontSize: '13px', fontWeight: 600 }}>
              <span>✓ Sistem COD Kampus</span>
              <span>•</span>
              <span>✓ UMKM Mahasiswa</span>
            </div>
          </div>
        </div>

        <div style={{ padding: 'var(--space-8)', background: 'var(--surface)' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
