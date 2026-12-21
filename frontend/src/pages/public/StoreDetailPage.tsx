import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Avatar } from '../../components/ui/Avatar.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { ChatIcon } from '../../components/ui/Icons.js';
import { ProductCardSkeleton, Skeleton } from '../../components/ui/Skeleton.js';
import { ProductCard } from '../../features/catalog/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useChatStore } from '../../stores/useChatStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Product, Store } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';

export function StoreDetailPage() {
  const { storeId } = useParams();
  const user = useAuthStore((s) => s.user);
  const openChat = useChatStore((s) => s.openChat);
  const toast = useToast();

  const [store, setStore] = useState<Store | null>(null);
  const [prods, setProds] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!storeId) return;
    let active = true;

    void (async () => {
      try {
        const s = await catalogService.getStore(storeId);
        if (!active) return;
        if (!s) {
          setError('Toko tidak ditemukan.');
          setStore(null);
          return;
        }
        setStore(s);
        setError(null);
        const products = await catalogService.getStoreProducts(s.id);
        if (active) setProds(products);
      } catch {
        if (active) setError('Gagal memuat profil toko. Coba lagi.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [storeId]);

  if (loading) {
    return (
      <div className="page-stack">
        <Skeleton height={140} borderRadius="var(--radius-lg)" />
        <div className="grid-products">
          {[1, 2, 3, 4].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !store) {
    return (
      <div style={{ padding: 'var(--space-8) 0' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>{error || 'Toko tidak ditemukan.'}</span>
            <Link to="/">
              <Button variant="secondary" size="sm">Kembali ke Beranda</Button>
            </Link>
          </div>
        </Alert>
      </div>
    );
  }

  const off = store.status !== 'active';
  const isOwner = Boolean(user && store.owner_id === user.id);

  const handleChat = async () => {
    if (isOwner) {
      toast.info('Ini adalah toko milikmu sendiri.');
      return;
    }
    try {
      await openChat({ storeId: store.id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal membuka obrolan toko.');
    }
  };

  return (
    <div className="page-stack">
      <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: store.name }]} />

      <div className="card" style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
            <Avatar
              key={store.logo_url || store.id}
              src={store.logo_url}
              name={store.name}
              size={64}
              className="store-avatar-circle"
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h1 style={{ fontSize: '24px', margin: 0 }}>{store.name}</h1>
                {store.status === 'active' ? (
                  <Badge variant="success">Aktif</Badge>
                ) : (
                  <Badge variant="danger">Nonaktif</Badge>
                )}
              </div>
              <p style={{ color: 'var(--muted)', fontSize: '14px', margin: '4px 0 0 0' }}>
                {store.description || 'Tidak ada deskripsi toko.'}
              </p>
            </div>
          </div>

          {isOwner ? (
            <Link to="/merchant/orders">
              <Button variant="secondary" size="md">
                Ini tokomu - Kelola Pesanan
              </Button>
            </Link>
          ) : (
            <Button variant="primary" size="md" onClick={() => void handleChat()}>
              <ChatIcon size={16} />
              <span>Chat Penjual</span>
            </Button>
          )}
        </div>

        {off && (
          <Alert variant="warning">
            Toko ini sedang nonaktif. Produk yang terdaftar tidak dapat dipesan untuk saat ini.
          </Alert>
        )}

        <div
          style={{
            display: 'flex',
            gap: 'var(--space-6)',
            flexWrap: 'wrap',
            paddingTop: 'var(--space-4)',
            borderTop: '1px solid var(--border)',
            fontSize: '13px',
          }}
        >
          <div>
            <span style={{ color: 'var(--muted)' }}>Lokasi Pengambilan: </span>
            <strong>{store.pickup_location}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--muted)' }}>Layanan Antar: </span>
            <strong>
              {store.delivery_available
                ? `Tersedia (${store.delivery_fee === 0 ? 'Gratis' : formatIDR(store.delivery_fee)})`
                : 'Ambil di tempat saja'}
            </strong>
          </div>
        </div>
      </div>

      <div>
        <div className="section-header-row">
          <h2 style={{ fontSize: '20px', margin: 0 }}>
            Katalog Produk Toko ({prods.length})
          </h2>
        </div>

        {prods.length === 0 ? (
          <EmptyState
            title="Belum Ada Produk"
            description="Toko ini belum menambahkan produk yang siap dijual."
          />
        ) : (
          <div className="grid-products">
            {prods.map((p) => (
              <ProductCard key={p.id} p={p} storeName={store.name} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
