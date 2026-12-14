import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SafeImage } from '../../components/common/SafeImage.js';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { ConfirmModal } from '../../components/ui/ConfirmModal.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { EditIcon, EyeIcon, EyeOffIcon, TrashIcon } from '../../components/ui/Icons.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { catalogService } from '../../services/catalog.service.js';
import { merchantService } from '../../services/merchant.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Category, Product } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';
import { productMinPrice } from '../../utils/pricing.js';

export function MerchantProductsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(async () => {
    const [p, c] = await Promise.all([
      merchantService.getMyProducts(),
      catalogService.getCategories(),
    ]);
    setProducts(p);
    setCats(c);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([merchantService.getMyProducts(), catalogService.getCategories()])
      .then(([p, c]) => {
        if (!active) return;
        setProducts(p);
        setCats(c);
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

  const catName = (id: string) => cats.find((c) => c.id === id)?.name ?? id;

  const handleToggleStatus = async (p: Product) => {
    const nextStatus = p.status === 'published' ? 'hidden' : 'published';
    try {
      await merchantService.updateMyProduct(p.id, { status: nextStatus });
      toast.success(
        nextStatus === 'published' ? `${p.name} berhasil ditayangkan!` : `${p.name} disembunyikan.`
      );
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await merchantService.deleteMyProduct(deleteTarget.id);
      toast.info(`Produk "${deleteTarget.name}" telah dihapus.`);
      setDeleteTarget(null);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus produk.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div style={{ marginBottom: 'var(--space-2)' }}>
            <Breadcrumb
              items={[
                { label: 'Dashboard Merchant', to: '/merchant' },
                { label: 'Katalog Produk' },
              ]}
            />
          </div>
          <h1 style={{ fontSize: '24px', margin: 0 }}>Kelola Produk Toko</h1>
          <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
            Total {products.length} produk terdaftar di toko Anda
          </p>
        </div>

        <Link to="/merchant/products/new">
          <Button type="button" variant="primary" size="md">
            + Tambah Produk Baru
          </Button>
        </Link>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} height={100} borderRadius="var(--radius-md)" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="Belum Ada Produk di Toko Anda"
          description="Tambahkan produk pertama untuk mulai berjualan dan menerima pesanan dari civitas UNIDA Gontor."
          actionLabel="+ Tambah Produk Pertama"
          onAction={() => navigate('/merchant/products/new')}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {products.map((p) => {
            const totalStock = p.variants.reduce((sum, v) => sum + v.stock_quantity, 0);
            const isPublished = p.status === 'published';

            return (
              <div
                key={p.id}
                className="card card-hover"
                style={{
                  padding: 'var(--space-4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-4)',
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 'var(--radius-md)',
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

                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <Link
                      to={`/products/${p.id}`}
                      style={{ fontWeight: 700, fontSize: '16px', color: 'var(--unida-navy)' }}
                    >
                      {p.name}
                    </Link>
                    <Badge variant={isPublished ? 'success' : 'muted'}>
                      {isPublished ? 'Tayang' : 'Disembunyikan'}
                    </Badge>
                  </div>

                  <div style={{ fontSize: '13px', color: 'var(--muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span>
                      Kategori: <strong>{catName(p.category_id)}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Mulai: <strong style={{ color: 'var(--unida-navy)' }}>{formatIDR(productMinPrice(p))}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Stok Total: <strong>{totalStock}</strong> ({p.variants.length} varian)
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Link to={`/merchant/products/${p.id}/edit`}>
                    <Button type="button" variant="secondary" size="sm">
                      <EditIcon size={14} />
                      <span>Edit</span>
                    </Button>
                  </Link>

                  <Button
                    type="button"
                    variant={isPublished ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => void handleToggleStatus(p)}
                  >
                    {isPublished ? (
                      <>
                        <EyeOffIcon size={14} />
                        <span>Sembunyikan</span>
                      </>
                    ) : (
                      <>
                        <EyeIcon size={14} />
                        <span>Tayangkan</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTarget(p)}
                  >
                    <TrashIcon size={14} />
                    <span>Hapus</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          isOpen={true}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Hapus Produk Toko"
          description={`Hapus produk "${deleteTarget.name}" dari katalog toko Anda?`}
          confirmLabel="Hapus Produk"
          variant="danger"
          loading={deleting}
        />
      )}
    </div>
  );
}
