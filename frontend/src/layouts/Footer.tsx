import { Link } from 'react-router-dom';
import { SouqnaLogo } from '../components/ui/SouqnaLogo.js';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="app-footer">
      <div className="container">
        <div className="app-footer-grid">
          <div>
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <SouqnaLogo
                variant="horizontal"
                theme="dark"
                size="md"
                subtext="UNIDA Gontor"
              />
            </div>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '13px', lineHeight: 1.6, marginBottom: 'var(--space-4)' }}>
              Pasar Digital Civitas Akademika Universitas Darussalam Gontor. Belanja mudah, transparan, dan pembayaran COD langsung di area kampus.
            </p>
            <div style={{ color: 'var(--unida-gold)', fontSize: '12px', fontWeight: 600 }}>
              Jl. Raya Siman Km. 6, Ponorogo, Jawa Timur 63471
            </div>
          </div>

          <div>
            <h4 className="app-footer-heading">Jelajahi Pasar</h4>
            <ul className="app-footer-links">
              <li><Link to="/">Beranda</Link></li>
              <li><Link to="/search">Pencarian Produk</Link></li>
              <li><Link to="/categories">Semua Kategori</Link></li>
              <li><Link to="/cart">Keranjang Belanja</Link></li>
              <li><Link to="/orders">Lacak Pesanan (COD)</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="app-footer-heading">Untuk Penjual</h4>
            <ul className="app-footer-links">
              <li><Link to="/become-merchant">Buka Toko Kampus</Link></li>
              <li><Link to="/merchant">Dashboard Merchant</Link></li>
              <li><Link to="/merchant/products">Kelola Stok & Varian</Link></li>
              <li><Link to="/merchant/orders">Pesanan Masuk</Link></li>
            </ul>
          </div>
        </div>

        <div className="app-footer-bottom">
          <div>
            © {CURRENT_YEAR} SOUQNA — Universitas Darussalam Gontor. Hak cipta dilindungi.
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            <span>Transparan</span>
            <span>•</span>
            <span>Aman</span>
            <span>•</span>
            <span>COD Kampus</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
