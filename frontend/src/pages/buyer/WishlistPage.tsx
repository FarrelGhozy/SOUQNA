import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { ProductCardSkeleton } from '../../components/ui/Skeleton.js';
import { ProductCard } from '../../features/catalog/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import { useWishlistStore } from '../../stores/useWishlistStore.js';
import type { Product } from '../../types/index.js';

export function WishlistPage() {
  const navigate = useNavigate();
  const items = useWishlistStore((s) => s.items);
  const loadingStore = useWishlistStore((s) => s.loading);
  const loadWishlist = useWishlistStore((s) => s.loadWishlist);

  const [prods, setProds] = useState<Product[]>([]);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [w, stores] = await Promise.all([loadWishlist(), catalogService.getStores()]);
        if (!active) return;
        setStoreMap(Object.fromEntries(stores.map((s) => [s.id, s.name])));

        const resolved = await Promise.all(
          w.map(async (it) => (it.product ? it.product : catalogService.getProduct(it.product_id)))
        );
        if (active) {
          setProds(resolved.filter((p): p is Product => Boolean(p)));
          setErr(null);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat wishlist.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [loadWishlist]);

  const handleWishlistChange = (productId: string, isWishlisted: boolean) => {
    if (!isWishlisted) {
      setProds((prev) => prev.filter((p) => p.id !== productId));
    }
  };

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: 'Wishlist Saya' }]} />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0, color: 'var(--unida-navy)' }}>
          Daftar Keinginan (Wishlist)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          {items.length} produk favorit yang Anda simpan
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      {loading || loadingStore ? (
        <div className="grid-products">
          {[1, 2, 3, 4].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : prods.length === 0 ? (
        <EmptyState
          title="Wishlist Masih Kosong"
          description="Simpan produk incaran Anda dengan menekan ikon hati agar mudah ditemukan kembali dan dibeli kapan saja."
          actionLabel="Telusuri Katalog"
          onAction={() => navigate('/search')}
        />
      ) : (
        <div className="grid-products">
          {prods.map((p) => (
            <ProductCard
              key={p.id}
              p={p}
              storeName={storeMap[p.store_id]}
              onWishlistChange={handleWishlistChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
