import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api-client.js';
import { formatIDR } from '../lib/format.js';
import type { AdminStoreItem } from '../types/index.js';
import { Button } from '../components/ui/Button.js';
import { Badge } from '../components/ui/Badge.js';
import { Skeleton } from '../components/ui/Skeleton.js';
import { Alert } from '../components/ui/Alert.js';
import { Modal } from '../components/ui/Modal.js';
import { useToast } from '../components/ui/ToastContext.js';
import { ExternalLinkIcon, MapPinIcon, StoreIcon, TruckIcon } from '../components/ui/Icons.js';

export function AdminStoresPage() {
  const [stores, setStores] = useState<AdminStoreItem[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Modal State untuk perubahan status toko
  const [targetStore, setTargetStore] = useState<AdminStoreItem | null>(null);
  const [nextStatus, setNextStatus] = useState<'active' | 'inactive' | 'suspended'>('active');
  const [isUpdating, setIsUpdating] = useState(false);

  const toast = useToast();

  const load = async (query: string) => {
    try {
      setLoading(true);
      const data = await api.getAdminStores(query || undefined);
      setStores(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat daftar toko.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
  }, []);

  const openStatusModal = (store: AdminStoreItem, status: 'active' | 'inactive' | 'suspended') => {
    setTargetStore(store);
    setNextStatus(status);
  };

  const handleConfirmStatusChange = async () => {
    if (!targetStore) return;
    setIsUpdating(true);
    try {
      await api.setStoreStatusAdmin(targetStore.id, nextStatus);
      const statusLabels = {
        active: 'diaktifkan',
        inactive: 'dinonaktifkan',
        suspended: 'ditangguhkan',
      };
      toast.success(`Toko "${targetStore.name}" berhasil ${statusLabels[nextStatus]}.`);
      setTargetStore(null);
      await load(q);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status toko.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Header & Breadcrumb */}
      <div>
        <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: 'var(--muted)', display: 'flex', gap: 8, marginBottom: 'var(--space-2)' }}>
          <Link to="/admin">Dashboard Admin</Link>
          <span>/</span>
          <span style={{ color: 'var(--unida-text)', fontWeight: 600 }}>Toko Merchant</span>
        </nav>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Toko Merchant Kampus ({stores.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Kelola status operasional gerai civitas UNIDA Gontor, titik penyerahan COD (pickup point), dan ketersediaan kurir
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      {/* Pencarian */}
      <div className="card" style={{ padding: 'var(--space-3)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            placeholder="Cari berdasarkan nama toko, slug, pemilik, atau lokasi pickup..."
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
                load('');
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </div>

      {/* Tabel Daftar Toko */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={68} borderRadius="var(--radius-md)" />
          ))}
        </div>
      ) : stores.length === 0 ? (
        <div className="card" style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          <StoreIcon size={36} color="var(--muted)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', margin: '0 0 6px 0' }}>Tidak ada toko ditemukan</h2>
          <p style={{ color: 'var(--muted)', fontSize: '14px', margin: 0 }}>
            {q ? `Tidak ada toko yang cocok dengan pencarian "${q}".` : 'Belum ada merchant yang mendaftarkan gerai di SOUQNA.'}
          </p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Gerai / Toko</th>
                <th>Pemilik Toko</th>
                <th>Lokasi Pickup & Pengantaran</th>
                <th style={{ textAlign: 'center' }}>Katalog & Transaksi</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Aksi Moderasi</th>
              </tr>
            </thead>
            <tbody>
              {stores.map((s) => (
                <tr key={s.id}>
                  {/* Info Gerai */}
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {s.logo_url ? (
                        <img
                          src={s.logo_url}
                          alt={s.name}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.parentElement?.querySelector('.store-fallback-avatar')?.removeAttribute('style');
                          }}
                          style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)', objectFit: 'cover' }}
                        />
                      ) : null}
                      <div
                        className="store-fallback-avatar"
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 'var(--radius-md)',
                          background: 'var(--unida-navy)',
                          color: 'var(--surface)',
                          display: s.logo_url ? 'none' : 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '16px',
                          flexShrink: 0,
                        }}
                      >
                        {s.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--unida-text)' }}>{s.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>/{s.slug}</div>
                      </div>
                    </div>
                  </td>

                  {/* Pemilik */}
                  <td>
                    <div style={{ fontWeight: 500 }}>{s.owner_name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{s.owner_email}</div>
                  </td>

                  {/* Lokasi & Ongkir */}
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '13px' }}>
                      <MapPinIcon size={14} color="var(--unida-blue)" />
                      <span>{s.pickup_location || 'Lokasi belum diatur'}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '12px', color: 'var(--muted)', marginTop: 2 }}>
                      <TruckIcon size={14} />
                      <span>
                        {s.delivery_available
                          ? `Antar Merchant (${formatIDR(s.delivery_fee)})`
                          : 'Hanya Ambil di Tempat'}
                      </span>
                    </div>
                  </td>

                  {/* Statistik Produk & Order */}
                  <td style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{s.products_count} Produk</div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{s.orders_count} Pesanan</div>
                  </td>

                  {/* Status */}
                  <td>
                    {s.status === 'active' && <Badge variant="success">Aktif</Badge>}
                    {s.status === 'inactive' && <Badge variant="muted">Nonaktif</Badge>}
                    {s.status === 'suspended' && <Badge variant="danger">Ditangguhkan</Badge>}
                  </td>

                  {/* Aksi */}
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
                      <Link
                        to={`/stores/${s.slug}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="btn btn-secondary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', fontSize: '12px' }}
                        title="Buka halaman gerai di tab baru"
                      >
                        <ExternalLinkIcon size={13} />
                        <span>Lihat</span>
                      </Link>

                      {s.status === 'active' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openStatusModal(s, 'inactive')}
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                        >
                          Nonaktifkan
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openStatusModal(s, 'active')}
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                        >
                          Aktifkan
                        </Button>
                      )}

                      {s.status !== 'suspended' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => openStatusModal(s, 'suspended')}
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                        >
                          Tangguhkan
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Dialog Konfirmasi Perubahan Status */}
      <Modal
        isOpen={Boolean(targetStore)}
        onClose={() => !isUpdating && setTargetStore(null)}
        title="Konfirmasi Perubahan Status Toko"
      >
        {targetStore && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5 }}>
              Apakah Anda yakin ingin mengubah status operasional gerai <strong>{targetStore.name}</strong> menjadi{' '}
              <strong style={{
                color: nextStatus === 'active' ? 'var(--success)' : nextStatus === 'suspended' ? 'var(--danger)' : 'var(--muted)'
              }}>
                {nextStatus === 'active' ? 'Aktif' : nextStatus === 'inactive' ? 'Nonaktif' : 'Ditangguhkan'}
              </strong>?
            </p>

            {nextStatus === 'inactive' && (
              <Alert variant="warning">
                Toko yang dinonaktifkan tidak akan menerima pesanan baru dan produknya tidak dapat dicheckout oleh pembeli.
              </Alert>
            )}

            {nextStatus === 'suspended' && (
              <Alert variant="danger">
                Penangguhan (suspend) diterapkan untuk gerai yang melanggar ketentuan kampus. Semua produk akan disembunyikan dari katalog.
              </Alert>
            )}

            <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end', marginTop: 'var(--space-2)' }}>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setTargetStore(null)}
                disabled={isUpdating}
              >
                Batal
              </Button>
              <Button
                variant={nextStatus === 'suspended' ? 'danger' : 'primary'}
                size="md"
                onClick={handleConfirmStatusChange}
                disabled={isUpdating}
              >
                {isUpdating ? 'Memproses...' : 'Ya, Ubah Status'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
