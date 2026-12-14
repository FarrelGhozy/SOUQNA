import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Avatar } from '../../components/ui/Avatar.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { ExternalLinkIcon, MapPinIcon, TruckIcon } from '../../components/ui/Icons.js';
import { Modal } from '../../components/ui/Modal.js';
import { adminService } from '../../services/admin.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { AdminStoreItem, StoreStatus } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';

export function AdminStoresPage() {
  const toast = useToast();
  const [stores, setStores] = useState<AdminStoreItem[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [targetStore, setTargetStore] = useState<AdminStoreItem | null>(null);
  const [nextStatus, setNextStatus] = useState<StoreStatus>('active');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchStores = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const data = await adminService.getAdminStores(query || undefined);
      setStores(data);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memuat daftar toko.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void adminService
      .getAdminStores()
      .then((data) => {
        if (!active) return;
        setStores(data);
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat daftar toko.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openStatusModal = (store: AdminStoreItem, status: StoreStatus) => {
    setTargetStore(store);
    setNextStatus(status);
  };

  const handleConfirmStatusChange = async () => {
    if (!targetStore) return;
    setIsUpdating(true);
    try {
      await adminService.setStoreStatusAdmin(targetStore.id, nextStatus);
      const statusLabels: Record<StoreStatus, string> = {
        active: 'diaktifkan',
        inactive: 'dinonaktifkan',
        suspended: 'ditangguhkan',
      };
      toast.success(`Toko "${targetStore.name}" berhasil ${statusLabels[nextStatus]}.`);
      setTargetStore(null);
      await fetchStores(q);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengubah status toko.');
    } finally {
      setIsUpdating(false);
    }
  };

  const columns: DataTableColumn<AdminStoreItem>[] = [
    {
      key: 'store',
      header: 'Gerai / Toko',
      render: (s) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar key={s.logo_url || s.id} src={s.logo_url} name={s.name} size={40} />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--unida-text)' }}>{s.name}</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>/{s.slug}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Pemilik Toko',
      render: (s) => (
        <>
          <div style={{ fontWeight: 500 }}>{s.owner_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{s.owner_email}</div>
        </>
      ),
    },
    {
      key: 'logistics',
      header: 'Lokasi Pickup & Pengantaran',
      render: (s) => (
        <>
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
        </>
      ),
    },
    {
      key: 'stats',
      header: 'Katalog & Transaksi',
      align: 'center',
      render: (s) => (
        <>
          <div style={{ fontWeight: 600, fontSize: '14px' }}>{s.products_count} Produk</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{s.orders_count} Pesanan</div>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <Badge variant={s.status === 'active' ? 'success' : s.status === 'suspended' ? 'danger' : 'muted'}>
          {s.status === 'active' ? 'Aktif' : s.status === 'suspended' ? 'Ditangguhkan' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi Moderasi',
      align: 'right',
      render: (s) => (
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center' }}>
          <Link
            to={`/stores/${s.slug}`}
            target="_blank"
            rel="noreferrer noopener"
            className="btn btn-secondary btn-sm"
            title="Buka halaman gerai di tab baru"
          >
            <ExternalLinkIcon size={13} />
            <span>Lihat</span>
          </Link>

          {s.status === 'active' ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => openStatusModal(s, 'inactive')}
            >
              Nonaktifkan
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openStatusModal(s, 'active')}
            >
              Aktifkan
            </Button>
          )}

          {s.status !== 'suspended' && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => openStatusModal(s, 'suspended')}
            >
              Tangguhkan
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Dashboard Admin', to: '/admin' },
              { label: 'Toko Merchant' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Toko Merchant Kampus ({stores.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Kelola status operasional gerai civitas UNIDA Gontor, titik penyerahan COD (pickup point), dan ketersediaan pengantaran
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card" style={{ padding: 'var(--space-3)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchStores(q);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            aria-label="Cari toko merchant"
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
                void fetchStores('');
              }}
            >
              Reset
            </Button>
          )}
        </form>
      </div>

      <DataTable
        data={stores}
        columns={columns}
        rowKey={(s) => s.id}
        loading={loading}
        emptyTitle="Tidak ada toko ditemukan"
        emptyDescription={
          q
            ? `Tidak ada toko yang cocok dengan pencarian "${q}".`
            : 'Belum ada merchant yang mendaftarkan gerai di SOUQNA.'
        }
      />

      {targetStore && (
        <Modal
          isOpen={true}
          onClose={() => !isUpdating && setTargetStore(null)}
          title="Konfirmasi Perubahan Status Toko"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setTargetStore(null)}
                disabled={isUpdating}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={nextStatus === 'suspended' ? 'danger' : 'primary'}
                size="md"
                loading={isUpdating}
                onClick={() => void handleConfirmStatusChange()}
              >
                Ya, Ubah Status
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5 }}>
              Apakah Anda yakin ingin mengubah status operasional gerai <strong>{targetStore.name}</strong> menjadi{' '}
              <strong
                style={{
                  color:
                    nextStatus === 'active'
                      ? 'var(--success)'
                      : nextStatus === 'suspended'
                        ? 'var(--danger)'
                        : 'var(--muted)',
                }}
              >
                {nextStatus === 'active' ? 'Aktif' : nextStatus === 'inactive' ? 'Nonaktif' : 'Ditangguhkan'}
              </strong>
              ?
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
          </div>
        </Modal>
      )}
    </div>
  );
}
