import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Button } from '../../components/ui/Button.js';
import { HeroBannerCarousel } from '../../components/ui/HeroBannerCarousel.js';
import { SearchIcon } from '../../components/ui/Icons.js';
import { ProductCardSkeleton } from '../../components/ui/Skeleton.js';
import { BenefitHighlights, ProductCard } from '../../features/catalog/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import type { Category, Product } from '../../types/index.js';
import { isProductOutOfStock } from '../../utils/pricing.js';

export function HomePage() {
  const [cats, setCats] = useState<Category[]>([]);
  const [latest, setLatest] = useState<Product[]>([]);
  const [available, setAvailable] = useState<Product[]>([]);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const fetchCatalog = useCallback(async () => {
    const [c, lat, avail, st] = await Promise.all([
      catalogService.getCategories(),
      catalogService.getProducts({ sort: 'terbaru', limit: 8 }),
      catalogService.getProducts({ sort: 'termurah', limit: 8 }),
      catalogService.getStores(),
    ]);
    return {
      cats: c,
      latest: lat.data,
      available: avail.data.filter((p) => !isProductOutOfStock(p)).slice(0, 8),
      storeMap: Object.fromEntries(st.map((s) => [s.id, s.name])),
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchCatalog()
      .then((res) => {
        if (!active) return;
        setCats(res.cats);
        setLatest(res.latest);
        setAvailable(res.available);
        setStoreMap(res.storeMap);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Gagal memuat katalog. Pastikan koneksi aman dan coba muat ulang.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCatalog]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void fetchCatalog()
      .then((res) => {
        setCats(res.cats);
        setLatest(res.latest);
        setAvailable(res.available);
        setStoreMap(res.storeMap);
      })
      .catch(() => {
        setError('Gagal memuat katalog. Pastikan koneksi aman dan coba muat ulang.');
      })
      .finally(() => setLoading(false));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <div className="page-stack">
      <HeroBannerCarousel />

      <div className="card home-search-card">
        <form onSubmit={handleSearchSubmit} className="home-search-form">
          <div className="search-input-wrap">
            <div className="search-input-icon">
              <SearchIcon size={18} />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari makanan kampus, jilid skripsi, baju, snack..."
              className="form-input search-input-field"
              aria-label="Cari produk di SOUQNA"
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
            className="quick-search-chip"
            onClick={() => navigate('/search?q=Ayam')}
          >
            Ayam Geprek
          </button>
          <button
            type="button"
            className="quick-search-chip"
            onClick={() => navigate('/search?q=Skripsi')}
          >
            Jilid Skripsi
          </button>
        </div>
      </div>

      <BenefitHighlights />

      {error && (
        <Alert variant="danger">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={handleRetry}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      <section>
        <div className="section-header-row" style={{ marginBottom: 'var(--space-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Kategori Pilihan Kampus</h2>
            <span
              style={{
                fontSize: '12px',
                background: 'var(--info-soft)',
                color: 'var(--unida-blue)',
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
                fontWeight: 600,
              }}
            >
              {cats.length} Kategori
            </span>
          </div>
          <Link to="/categories" className="section-link">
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
          <div className="cat-pills-row">
            {cats.map((c) => (
              <Link key={c.id} to={`/search?categoryId=${c.id}`} className="cat-pill-link">
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="section-header-row">
          <div>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Produk Rekomendasi & Terpopuler</h2>
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: '4px 0 0 0' }}>
              Pilihan terfavorit yang paling sering dipesan civitas kampus
            </p>
          </div>
          <Link to="/search?sort=terlaris" className="section-link">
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

      <section>
        <div className="section-header-row">
          <div>
            <h2 style={{ fontSize: '20px', margin: 0 }}>Siap Dipesan (Stok Tersedia)</h2>
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: '4px 0 0 0' }}>
              Bisa langsung diorder hari ini dan diserahterimakan via COD
            </p>
          </div>
          <Link to="/search" className="section-link">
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
