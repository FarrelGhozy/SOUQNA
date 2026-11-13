import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, isProductOutOfStock } from '../lib/api-client.js';
import type { Category, Product } from '../types/index.js';
import { ProductCard } from '../components/ProductCard.js';
import { ProductCardSkeleton } from '../components/ui/Skeleton.js';
import { Alert } from '../components/ui/Alert.js';
import { Button } from '../components/ui/Button.js';
import { ShieldIcon, TruckIcon, StoreIcon, SearchIcon } from '../components/ui/Icons.js';
import { HeroBannerCarousel } from '../components/ui/HeroBannerCarousel.js';

export function HomePage() {
  const [cats, setCats] = useState<Category[]>([]);
  const [latest, setLatest] = useState<Product[]>([]);
  const [available, setAvailable] = useState<Product[]>([]);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [c, lat, avail, st] = await Promise.all([
        api.getCategories(),
        api.getProducts({ sort: 'terbaru', limit: 8 }),
        api.getProducts({ sort: 'termurah', limit: 8 }),
        api.getStores(),
      ]);
      setCats(c);
      setLatest(lat.data);
      setAvailable(avail.data.filter((p) => !isProductOutOfStock(p)).slice(0, 8));
      setStoreMap(Object.fromEntries(st.map((s) => [s.id, s.name])));
    } catch {
      setError('Gagal memuat katalog. Pastikan koneksi aman dan coba muat ulang.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Dynamic Hero Banner Carousel */}
      <HeroBannerCarousel />

      {/* Floating Quick Search Bar & Shortcut */}
      <div
        className="card"
        style={{
          padding: 'var(--space-3) var(--space-4)',
          background: 'var(--surface)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-sm)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <form
          onSubmit={handleSearchSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flex: 1,
            minWidth: 260,
          }}
        >
          <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
            <div
              style={{
                position: 'absolute',
                left: 12,
                color: 'var(--muted)',
                display: 'flex',
                alignItems: 'center',
                pointerEvents: 'none',
              }}
            >
              <SearchIcon size={18} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari makanan kampus, jilid skripsi, baju, snack..."
              className="form-input"
              style={{
                paddingLeft: 38,
                borderRadius: 'var(--radius-md)',
                height: 42,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                width: '100%',
              }}
            />
          </div>
          <Button type="submit" variant="primary" size="md" style={{ height: 42, fontWeight: 700 }}>
            Cari
          </Button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '13px', color: 'var(--muted)' }}>
          <span>Pencarian Cepat:</span>
          <button
            type="button"
            onClick={() => navigate('/search?q=Ayam')}
            style={{
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-full)',
              padding: '3px 10px',
              fontSize: '12px',
              cursor: 'pointer',
              color: 'var(--unida-navy)',
            }}
          >
            Ayam Geprek
          </button>
          <button
            type="button"
            onClick={() => navigate('/search?q=Skripsi')}
            style={{
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-full)',
              padding: '3px 10px',
              fontSize: '12px',
              cursor: 'pointer',
              color: 'var(--unida-navy)',
            }}
          >
            Jilid Skripsi
          </button>
        </div>
      </div>

      {/* 3 Keunggulan Pasar Civitas UNIDA */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 'var(--space-4)',
        }}
        aria-label="Keunggulan SOUQNA"
      >
        <div
          className="card"
          style={{
            padding: 'var(--space-4)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            borderLeft: '4px solid var(--unida-gold)',
          }}
        >
          <div
            style={{
              background: 'var(--gold-soft)',
              padding: 10,
              borderRadius: 'var(--radius-md)',
              color: 'var(--unida-navy)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TruckIcon size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: 2 }}>Bayar di Tempat (COD)</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', margin: 0 }}>Transaksi aman & langsung saat pesanan tiba</p>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: 'var(--space-4)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            borderLeft: '4px solid var(--unida-blue)',
          }}
        >
          <div
            style={{
              background: 'var(--info-soft)',
              padding: 10,
              borderRadius: 'var(--radius-md)',
              color: 'var(--unida-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldIcon size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: 2 }}>Civitas Terverifikasi</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', margin: 0 }}>Penjual dari mahasiswa, staf, & unit resmi kampus</p>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: 'var(--space-4)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            borderLeft: '4px solid var(--success)',
          }}
        >
          <div
            style={{
              background: 'var(--success-soft)',
              padding: 10,
              borderRadius: 'var(--radius-md)',
              color: 'var(--success)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <StoreIcon size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: 2 }}>Bebas Biaya Admin</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', margin: 0 }}>100% harga transparan tanpa potongan tersembunyi</p>
          </div>
        </div>
      </section>

      {error && (
        <Alert variant="danger">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={loadData}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {/* Kategori Quick Access Pills Bar */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Kategori Pilihan Kampus</h2>
            <span style={{ fontSize: '12px', background: 'var(--info-soft)', color: 'var(--unida-blue)', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontWeight: 600 }}>
              {cats.length} Kategori
            </span>
          </div>
          <Link to="/categories" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--unida-blue)' }}>
            Lihat Semua
          </Link>
        </div>

        {loading ? (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton" style={{ width: 120, height: 40, borderRadius: 'var(--radius-full)' }} />
            ))}
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              paddingBottom: 4,
              scrollbarWidth: 'thin',
            }}
          >
            {cats.map((c) => (
              <Link
                key={c.id}
                to={`/search?categoryId=${c.id}`}
                className="btn btn-secondary btn-sm"
                style={{
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '13px',
                  whiteSpace: 'nowrap',
                  padding: '8px 16px',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--unida-navy)',
                  transition: 'all var(--transition-fast)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--unida-blue)';
                  e.currentTarget.style.color = 'var(--unida-blue)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.color = 'var(--unida-navy)';
                }}
              >
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Produk Rekomendasi / Terlaris */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
          <div>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Produk Rekomendasi & Terpopuler</h2>
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: '4px 0 0 0' }}>
              Pilihan terfavorit yang paling sering dipesan civitas kampus
            </p>
          </div>
          <Link to="/search?sort=terlaris" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--unida-blue)' }}>
            Lihat Semua
          </Link>
        </div>

        {loading ? (
          <div className="grid-products">
            {[1, 2, 3, 4].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : latest.length === 0 ? (
          <p style={{ color: 'var(--muted)', textAlign: 'center', padding: 'var(--space-8)' }}>
            Belum ada produk yang dipublikasikan.
          </p>
        ) : (
          <div className="grid-products">
            {latest.map((p) => (
              <ProductCard key={p.id} p={p} storeName={storeMap[p.store_id]} />
            ))}
          </div>
        )}
      </section>

      {/* Produk Tersedia (Ready Stock) */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
          <div>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Siap Dipesan (Stok Tersedia)</h2>
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: '4px 0 0 0' }}>
              Bisa langsung diorder hari ini dan diserahterimakan via COD
            </p>
          </div>
          <Link to="/search" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--unida-blue)' }}>
            Jelajahi Semua ({available.length})
          </Link>
        </div>

        {loading ? (
          <div className="grid-products">
            {[1, 2, 3, 4].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : available.length === 0 ? (
          <p style={{ color: 'var(--muted)', textAlign: 'center', padding: 'var(--space-8)' }}>
            Semua produk saat ini sedang habis.
          </p>
        ) : (
          <div className="grid-products">
            {available.map((p) => (
              <ProductCard key={p.id} p={p} storeName={storeMap[p.store_id]} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
