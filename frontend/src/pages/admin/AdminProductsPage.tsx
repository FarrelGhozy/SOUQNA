import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SafeImage } from '../../components/common/SafeImage.js';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { adminService } from '../../services/admin.service.js';
import { catalogService } from '../../services/catalog.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Product } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';
import { productMinPrice } from '../../utils/pricing.js';

export function AdminProductsPage() {
  const toast = useToast();
  const [prods, setProds] = useState<Product[]>([]);
  const [stores, setStores] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [changingId, setChangingId] = useState<string | null>(null);

  const fetchProducts = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const [ps, sts] = await Promise.all([
        adminService.getAdminProducts(query || undefined),
        catalogService.getStores(),
      ]);
      setProds(ps);
      setStores(Object.fromEntries(sts.map((s) => [s.id, s.name])));
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat produk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([adminService.getAdminProducts(), catalogService.getStores()])
      .then(([ps, sts]) => {
        if (!active) return;
        setProds(ps);
        setStores(Object.fromEntries(sts.map((s) => [s.id, s.name])));
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat produk.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (
    p: Product,
    nextStatus: 'published' | 'hidden' | 'suspended'
  ) => {
    setChangingId(p.id);
    try {
      await adminService.setProductStatusAdmin(p.id, nextStatus);
      toast.success(`Status "${p.name}" diubah menjadi ${nextStatus}.`);
      await fetchProducts(q);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status moderasi.');
    } finally {
      setChangingId(null);
    }
  };

  const columns: DataTableColumn<Product>[] = [
    {
      key: 'product',
      header: 'Produk',
      render: (p) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 'var(--radius-sm)',
              overflow: 'hidden',
              background: 'var(--surface-muted)',
              flexShrink: 0,
            }}
          >
            <SafeImage
              key={p.image_url}
              src={p.image_url}
              alt={p.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <div>
            <Link to={`/products/${p.id}`} style={{ fontWeight: 600, color: 'var(--unida-navy)' }}>
              {p.name}
            </Link>
            <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
              {p.variants.length} varian terdaftar
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Toko Penjual',
      render: (p) => (
        <>
          <strong style={{ color: 'var(--unida-navy)', display: 'block', fontSize: '13px' }}>
            {stores[p.store_id] || p.store_id}
          </strong>
          <span style={{ fontSize: '11px', color: 'var(--muted)' }}>{p.store_id}</span>
        </>
      ),
    },
    {
      key: 'price',
      header: 'Harga Mulai',
      render: (p) => (
        <strong style={{ color: 'var(--unida-navy)' }}>{formatIDR(productMinPrice(p))}</strong>
      ),
    },
    {
      key: 'status',
      header: 'Status Moderasi',
      render: (p) => (
        <Badge
          variant={
            p.status === 'published'
              ? 'success'
              : p.status === 'suspended'
                ? 'danger'
                : 'warning'
          }
        >
          {p.status === 'published'
            ? 'Tayang'
            : p.status === 'suspended'
              ? 'Ditangguhkan'
              : 'Draf/Hidden'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi Moderasi',
      align: 'right',
      render: (p) => {
        const isChanging = changingId === p.id;
        return (
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={p.status === 'published' || isChanging}
              onClick={() => void handleStatusChange(p, 'published')}
            >
              Publish
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={p.status === 'hidden' || isChanging}
              onClick={() => void handleStatusChange(p, 'hidden')}
            >
              Hide
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={p.status === 'suspended' || isChanging}
              onClick={() => void handleStatusChange(p, 'suspended')}
            >
              Suspend
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Dashboard Admin', to: '/admin' },
              { label: 'Moderasi Produk' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Moderasi Produk Kampus ({prods.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Tinjau kepatuhan produk, tayangkan, sembunyikan, atau tangguhkan produk bermasalah
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card" style={{ padding: 'var(--space-3)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchProducts(q);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            aria-label="Cari produk untuk moderasi"
            placeholder="Cari berdasarkan nama atau slug produk..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="form-input"
            style={{ minHeight: 40 }}
          />
          <Button type="submit" variant="primary" size="md">
            Cari
          </Button>
          {q && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setQ('');
                void fetchProducts('');
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </div>

      <DataTable
        data={prods}
        columns={columns}
        rowKey={(p) => p.id}
        loading={loading}
        emptyTitle="Produk Tidak Ditemukan"
        emptyDescription={
          q
            ? `Tidak ada produk yang cocok dengan pencarian "${q}".`
            : 'Belum ada produk terdaftar.'
        }
      />
    </div>
  );
}
