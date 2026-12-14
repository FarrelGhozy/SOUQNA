import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { CartStoreGroup } from '../../features/cart/components/CartStoreGroup.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useCartStore } from '../../stores/useCartStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { CartDetailed } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';

export function CartPage() {
  const user = useAuthStore((s) => s.user);
  const lines = useCartStore((s) => s.detailed);
  const loading = useCartStore((s) => s.detailedLoading);
  const mutatingIds = useCartStore((s) => s.mutatingIds);
  const loadCartDetailed = useCartStore((s) => s.loadCartDetailed);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeItem = useCartStore((s) => s.removeItem);

  const [err, setErr] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    let active = true;
    void loadCartDetailed()
      .catch((e) => {
        if (active) {
          setErr(e instanceof Error ? e.message : 'Gagal memuat keranjang.');
        }
      })
      .finally(() => {
        if (active) setHasLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [loadCartDetailed]);

  const handleUpdateQty = async (lineId: string, nextQty: number) => {
    try {
      setErr(null);
      await updateQty(lineId, nextQty);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal mengubah jumlah item.';
      setErr(msg);
      toast.error(msg);
    }
  };

  const handleRemoveItem = async (lineId: string) => {
    try {
      setErr(null);
      await removeItem(lineId);
      toast.info('Item dihapus dari keranjang.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menghapus item keranjang.';
      setErr(msg);
      toast.error(msg);
    }
  };

  const groups = useMemo(() => {
    const grouped = new Map<string, { name: string; lines: CartDetailed[] }>();
    for (const l of lines) {
      const g = grouped.get(l.store_id) ?? { name: l.store_name, lines: [] };
      g.lines.push(l);
      grouped.set(l.store_id, g);
    }
    return [...grouped.entries()];
  }, [lines]);

  const validLines = lines.filter((l) => l.purchasable);
  const total = validLines.reduce((sum, l) => sum + l.line_total, 0);
  const totalQty = validLines.reduce((sum, l) => sum + l.quantity, 0);
  const blocked = lines.filter((l) => !l.purchasable);
  const canCheckout = validLines.length > 0;

  if (!hasLoaded || (loading && lines.length === 0)) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Skeleton height={140} borderRadius="var(--radius-md)" />
          <Skeleton height={140} borderRadius="var(--radius-md)" />
        </div>
        <Skeleton height={240} borderRadius="var(--radius-md)" />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: 'Keranjang Belanja' }]} />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Keranjang Belanja</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          {lines.length} item dari {groups.length} toko merchant
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      {!user && lines.length > 0 && (
        <Alert variant="info">
          Anda sedang melihat keranjang belanja sebagai tamu. Silakan masuk atau daftar akun untuk melanjutkan proses checkout COD kampus.
        </Alert>
      )}

      {lines.length === 0 ? (
        <EmptyState
          title="Keranjang Masih Kosong"
          description="Yuk telusuri katalog produk pilihan di kampus UNIDA Gontor dan tambahkan kebutuhanmu!"
          actionLabel="Mulai Belanja"
          onAction={() => navigate('/search')}
        />
      ) : (
        <div className="cart-grid-desktop">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {blocked.length > 0 && (
              <Alert variant="warning">
                <strong>Ada {blocked.length} produk yang tidak dapat diproses</strong> karena stok habis, produk disembunyikan, atau toko nonaktif. Silakan hapus item tersebut untuk melanjutkan checkout.
              </Alert>
            )}

            {groups.map(([storeId, group]) => (
              <CartStoreGroup
                key={storeId}
                storeName={group.name}
                lines={group.lines}
                mutatingIds={mutatingIds}
                onUpdateQty={(id, nextQty) => void handleUpdateQty(id, nextQty)}
                onRemoveItem={(id) => void handleRemoveItem(id)}
              />
            ))}
          </div>

          <div className="sticky-summary">
            <div className="card" style={{ padding: 'var(--space-5)' }}>
              <h2 style={{ fontSize: '18px', marginBottom: 'var(--space-4)' }}>Ringkasan Pesanan</h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--muted)' }}>
                    Total Harga ({lines.length} barang, {totalQty} pcs)
                  </span>
                  <span>{formatIDR(total)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--muted)' }}>Biaya Pengiriman</span>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Dihitung saat checkout</span>
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  margin: 'var(--space-4) 0',
                  paddingTop: 'var(--space-3)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '15px' }}>Total Belanja</span>
                <span style={{ fontWeight: 800, fontSize: '20px', color: 'var(--unida-navy)' }}>
                  {formatIDR(total)}
                </span>
              </div>

              {blocked.length > 0 && (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--warning)',
                    background: 'var(--warning-soft)',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    marginTop: 8,
                  }}
                >
                  {blocked.length} produk tidak tersedia dilewati saat checkout.
                </div>
              )}

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={!canCheckout}
                onClick={() => {
                  if (!user) {
                    navigate('/login', { state: { from: '/checkout' } });
                  } else {
                    navigate('/checkout');
                  }
                }}
                style={{ width: '100%', marginTop: 'var(--space-3)', marginBottom: 'var(--space-3)' }}
              >
                {user ? 'Lanjut ke Checkout COD' : 'Masuk untuk Checkout COD'}
              </Button>

              <Link
                to="/search"
                style={{ display: 'block', textAlign: 'center', fontSize: '13px', color: 'var(--unida-blue)' }}
              >
                Lanjut Cari Produk Lain
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
