import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { DeliveryBadge, OrderStatusBadge, PaymentBadge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { ChatIcon, TruckIcon } from '../../components/ui/Icons.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { Tabs, type TabItem } from '../../components/ui/Tabs.js';
import { merchantService } from '../../services/merchant.service.js';
import { useChatStore } from '../../stores/useChatStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Order } from '../../types/index.js';
import { formatDateWIB, formatIDR } from '../../utils/format.js';

type MerchantOrderTab = 'all' | 'pending' | 'active' | 'completed' | 'cancelled';

export function MerchantOrdersPage() {
  const openChat = useChatStore((s) => s.openChat);
  const toast = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<MerchantOrderTab>('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void merchantService
      .getMerchantOrders()
      .then((res) => {
        if (!active) return;
        setOrders(res);
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat pesanan toko.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pendingCount = orders.filter((o) => o.status === 'pending_merchant_confirmation').length;
  const tabs: TabItem<MerchantOrderTab>[] = [
    { key: 'all', label: 'Semua', count: orders.length },
    { key: 'pending', label: 'Menunggu Konfirmasi', count: pendingCount },
    { key: 'active', label: 'Sedang Diproses' },
    { key: 'completed', label: 'Selesai' },
    { key: 'cancelled', label: 'Batal / Ditolak' },
  ];

  const filtered = orders.filter((o) => {
    if (tab === 'all') return true;
    if (tab === 'pending') return o.status === 'pending_merchant_confirmation';
    if (tab === 'active') {
      return ['accepted', 'ready_for_pickup', 'out_for_delivery', 'received_by_buyer'].includes(o.status);
    }
    if (tab === 'completed') return o.status === 'completed';
    if (tab === 'cancelled') return ['rejected', 'cancelled'].includes(o.status);
    return true;
  });

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Dashboard Merchant', to: '/merchant' },
              { label: 'Kelola Pesanan' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Pesanan Masuk Toko</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Konfirmasi pesanan baru, perbarui status pengantaran, dan catat pelunasan pembayaran COD
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <Tabs
        items={tabs}
        activeKey={tab}
        onChange={setTab}
        ariaLabel="Filter status pesanan toko"
      />

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} height={120} borderRadius="var(--radius-md)" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak Ada Pesanan"
          description="Belum ada pesanan yang masuk dengan kategori filter ini."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {filtered.map((o) => (
            <div key={o.id} className="card card-hover" style={{ padding: 'var(--space-5)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 'var(--space-3)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '16px', color: 'var(--unida-navy)' }}>
                      {o.buyer_name_snapshot || 'Pembeli SOUQNA'}
                    </strong>
                    {o.buyer_phone_snapshot && (
                      <span style={{ fontSize: '13px', color: 'var(--unida-blue)', fontWeight: 600 }}>
                        {o.buyer_phone_snapshot}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    {formatDateWIB(o.created_at)} WIB · No. Pesanan: {o.id}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <OrderStatusBadge status={o.status} />
                  <PaymentBadge status={o.payment_status} />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  marginBottom: 'var(--space-3)',
                }}
              >
                <DeliveryBadge method={o.delivery_method} />
                {o.handover_location_snapshot && (
                  <span
                    style={{
                      fontSize: '13px',
                      color: 'var(--unida-text)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <TruckIcon size={16} />
                    <span>
                      {o.delivery_method === 'pickup' ? 'Titik Ambil:' : 'Titik Antar:'}{' '}
                      <strong>{o.handover_location_snapshot}</strong>
                    </span>
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 'var(--space-3)',
                  borderTop: '1px solid var(--border)',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Total Tagihan COD: </span>
                  <strong style={{ fontSize: '16px', color: 'var(--unida-navy)' }}>
                    {formatIDR(o.grand_total)}
                  </strong>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (!o.buyer_id) {
                        toast.error('Data pembeli belum tersedia untuk membuka chat.');
                        return;
                      }
                      void openChat({ storeId: o.store_id, buyerId: o.buyer_id }).catch((e) => {
                        toast.error(e instanceof Error ? e.message : 'Gagal membuka chat pembeli.');
                      });
                    }}
                  >
                    <ChatIcon size={14} />
                    <span>Chat Pembeli</span>
                  </Button>

                  <Link to={`/merchant/orders/${o.id}`}>
                    <Button type="button" variant="primary" size="sm">
                      Proses &amp; Perbarui Status
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
