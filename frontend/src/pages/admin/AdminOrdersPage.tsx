import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { DeliveryBadge, OrderStatusBadge, PaymentBadge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { adminService } from '../../services/admin.service.js';
import { catalogService } from '../../services/catalog.service.js';
import type { Order } from '../../types/index.js';
import { formatDateWIB, formatIDR } from '../../utils/format.js';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.all([adminService.getAdminOrders(), catalogService.getStores()])
      .then(([ords, sts]) => {
        if (!active) return;
        setOrders(ords);
        setStores(Object.fromEntries(sts.map((s) => [s.id, s.name])));
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat orders admin.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = orders.filter((o) => {
    if (!q.trim()) return true;
    const term = q.toLowerCase();
    const storeName = (stores[o.store_id] ?? '').toLowerCase();
    return (
      o.id.toLowerCase().includes(term) ||
      (o.buyer_name_snapshot ?? '').toLowerCase().includes(term) ||
      (o.buyer_phone_snapshot ?? '').toLowerCase().includes(term) ||
      o.store_id.toLowerCase().includes(term) ||
      storeName.includes(term) ||
      o.buyer_id.toLowerCase().includes(term)
    );
  });

  const columns: DataTableColumn<Order>[] = [
    {
      key: 'buyer',
      header: 'Pemesan',
      render: (o) => (
        <>
          <strong style={{ color: 'var(--unida-navy)', display: 'block', fontSize: '13px' }}>
            {o.buyer_name_snapshot || 'Pembeli SOUQNA'}
          </strong>
          {o.buyer_phone_snapshot && (
            <span style={{ fontSize: '12px', color: 'var(--unida-blue)', display: 'block' }}>
              {o.buyer_phone_snapshot}
            </span>
          )}
          <span style={{ fontSize: '11px', color: 'var(--muted)' }}>{o.id}</span>
        </>
      ),
    },
    {
      key: 'store',
      header: 'Toko',
      render: (o) => (
        <>
          <strong style={{ color: 'var(--unida-navy)', display: 'block', fontSize: '13px' }}>
            {stores[o.store_id] || o.store_id}
          </strong>
          <span style={{ fontSize: '11px', color: 'var(--muted)' }}>{o.store_id}</span>
        </>
      ),
    },
    {
      key: 'created_at',
      header: 'Tanggal Dibuat',
      render: (o) => (
        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
          {formatDateWIB(o.created_at)} WIB
        </span>
      ),
    },
    {
      key: 'delivery',
      header: 'Pengiriman',
      render: (o) => <DeliveryBadge method={o.delivery_method} />,
    },
    {
      key: 'payment',
      header: 'Status Bayar',
      render: (o) => <PaymentBadge status={o.payment_status} />,
    },
    {
      key: 'total',
      header: 'Total COD',
      render: (o) => (
        <strong style={{ color: 'var(--unida-navy)' }}>{formatIDR(o.grand_total)}</strong>
      ),
    },
    {
      key: 'status',
      header: 'Status Pesanan',
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: 'detail',
      header: 'Rincian',
      align: 'right',
      render: (o) => (
        <Link to={`/orders/${o.id}`}>
          <Button type="button" variant="secondary" size="sm">
            Detail
          </Button>
        </Link>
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
              { label: 'Monitoring Pesanan' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Semua Pesanan Kampus ({orders.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Pemantauan transaksi COD, kepatuhan toko, dan bantuan sengketa pesanan civitas
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card" style={{ padding: 'var(--space-3)' }}>
        <input
          aria-label="Cari pesanan kampus"
          placeholder="Cari nama/no. HP pemesan, ID pesanan, atau nama toko..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="form-input"
          style={{ minHeight: 40 }}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(o) => o.id}
        loading={loading}
        emptyTitle="Tidak Ada Pesanan"
        emptyDescription={
          q ? `Tidak ditemukan pesanan untuk pencarian "${q}".` : 'Belum ada pesanan di SOUQNA.'
        }
      />
    </div>
  );
}
