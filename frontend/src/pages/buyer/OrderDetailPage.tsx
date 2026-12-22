import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { DeliveryBadge, OrderStatusBadge, PaymentBadge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { ChatIcon, MapPinIcon } from '../../components/ui/Icons.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import {
  OrderActionBanner,
  OrderReviewBox,
  OrderTrackingStepper,
} from '../../features/orders/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import { ordersService } from '../../services/orders.service.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useChatStore } from '../../stores/useChatStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Order, OrderAction, OrderItem, OrderStatusHistory, Store } from '../../types/index.js';
import { buildWhatsAppUrl, formatDateWIB, formatIDR } from '../../utils/format.js';

export function OrderDetailPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const isMerchantRoute = location.pathname.startsWith('/merchant');
  const user = useAuthStore((s) => s.user);
  const openChat = useChatStore((s) => s.openChat);
  const toast = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [hist, setHist] = useState<OrderStatusHistory[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    let active = true;

    void (async () => {
      try {
        const [d, h] = await Promise.all([
          ordersService.getOrder(orderId),
          ordersService.getOrderHistory(orderId),
        ]);
        if (!active) return;
        if (!d.order) {
          setErr('Pesanan tidak ditemukan.');
          setOrder(null);
          return;
        }
        setOrder(d.order);
        setItems(d.items);
        setHist(h);
        setErr(null);
        if (d.store) {
          setStore(d.store);
        } else {
          const s = await catalogService.getStore(d.order.store_id);
          if (active) setStore(s);
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat pesanan.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderId]);

  const handleAction = async (action: OrderAction, label: string) => {
    if (!orderId) return;
    setBusy(true);
    try {
      const updated = await ordersService.transitionOrder(orderId, action);
      setOrder(updated);
      setHist(await ordersService.getOrderHistory(orderId));
      toast.success(`${label} berhasil diperbarui.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Aksi gagal dilakukan.');
    } finally {
      setBusy(false);
    }
  };

  const handleChatStore = async () => {
    if (!order) return;
    try {
      await openChat({ storeId: order.store_id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal membuka percakapan toko.');
    }
  };

  const handleChatBuyer = async () => {
    if (!order) return;
    if (!order.buyer_id) {
      toast.error('Data pembeli belum tersedia untuk membuka chat.');
      return;
    }
    try {
      await openChat({ storeId: order.store_id, buyerId: order.buyer_id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal membuka percakapan pembeli.');
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 840, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Skeleton height={140} borderRadius="var(--radius-lg)" />
        <Skeleton height={200} borderRadius="var(--radius-md)" />
      </div>
    );
  }

  if (err || !order) {
    return (
      <div style={{ maxWidth: 840, margin: 'var(--space-6) auto' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{err || 'Pesanan tidak ditemukan.'}</span>
            <Link to={isMerchantRoute ? '/merchant/orders' : '/orders'}>
              <Button variant="secondary" size="sm">
                {isMerchantRoute ? 'Kembali ke Pesanan Masuk' : 'Kembali ke Daftar Pesanan'}
              </Button>
            </Link>
          </div>
        </Alert>
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const isMerchant = Boolean(
    user &&
      order &&
      ((store?.owner_id && store.owner_id === user.id) ||
        (user.hasStore && user.store_id === order.store_id))
  );
  const isBuyer = Boolean(
    user &&
      order &&
      !(isMerchantRoute && isMerchant) &&
      (order.buyer_id ? order.buyer_id === user.id : !isMerchantRoute && !isMerchant)
  );
  const showBuyerIdentity = isMerchant || (isAdmin && !isBuyer);
  const buyerName = order.buyer_name_snapshot || 'Pembeli SOUQNA';
  const buyerWaUrl = buildWhatsAppUrl(order.buyer_phone_snapshot);

  return (
    <div style={{ maxWidth: 840, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <Breadcrumb
        items={[
          isMerchantRoute
            ? { label: 'Pesanan Masuk', to: '/merchant/orders' }
            : { label: 'Daftar Pesanan', to: '/orders' },
          { label: showBuyerIdentity ? `Pesanan ${buyerName}` : `Rincian ${order.id}` },
        ]}
      />

      <OrderTrackingStepper status={order.status} deliveryMethod={order.delivery_method} />

      <div className="card" style={{ padding: 'var(--space-6)' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 'var(--space-4)',
          }}
        >
          <div>
            <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: 2 }}>
              {showBuyerIdentity ? 'Pemesan' : 'Pesanan dari Toko'}
            </div>
            <h1 style={{ fontSize: '24px', margin: 0, color: 'var(--unida-navy)' }}>
              {showBuyerIdentity ? buyerName : store?.name || 'Rincian Pesanan'}
            </h1>
            <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: 4 }}>
              {formatDateWIB(order.created_at)} WIB · No. Pesanan: {order.id}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <OrderStatusBadge status={order.status} />
            <PaymentBadge status={order.payment_status} />
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 'var(--space-4)',
            paddingTop: 'var(--space-4)',
            borderTop: '1px solid var(--border)',
            fontSize: '14px',
          }}
        >
          {showBuyerIdentity && (
            <div>
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Detail Pemesan:</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <span style={{ fontWeight: 700, color: 'var(--unida-navy)' }}>{buyerName}</span>
                {isMerchant && (
                  <button
                    type="button"
                    onClick={() => void handleChatBuyer()}
                    className="inline-chat-btn"
                  >
                    <ChatIcon size={12} />
                    <span>Chat Pembeli</span>
                  </button>
                )}
              </div>
              {order.buyer_phone_snapshot ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <span style={{ fontSize: '13px', color: 'var(--unida-text)' }}>
                    {order.buyer_phone_snapshot}
                  </span>
                  {buyerWaUrl && (
                    <a
                      href={buyerWaUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      style={{ fontSize: '12px', fontWeight: 600, color: 'var(--unida-blue)' }}
                    >
                      Chat WA
                    </a>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: 4 }}>
                  Nomor telepon belum diisi pembeli
                </div>
              )}
            </div>
          )}

          <div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Toko Penjual:</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              {store ? (
                <Link to={`/stores/${store.id}`} style={{ fontWeight: 700, color: 'var(--unida-navy)' }}>
                  {store.name}
                </Link>
              ) : (
                <strong>{order.store_id}</strong>
              )}
              {isBuyer && (
                <button
                  type="button"
                  onClick={() => void handleChatStore()}
                  className="inline-chat-btn"
                >
                  <ChatIcon size={12} />
                  <span>Chat Toko</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Metode Penyerahan:</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
              <DeliveryBadge method={order.delivery_method} />
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Lokasi Titik Temu Kampus:</div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 4,
                fontWeight: 700,
                color: 'var(--unida-navy)',
              }}
            >
              <MapPinIcon size={15} color="var(--unida-blue)" />
              <span>
                {order.handover_location_snapshot ||
                  (order.delivery_method === 'pickup' && store?.pickup_location) ||
                  'Gerai toko'}
              </span>
            </div>
          </div>
        </div>

        {order.buyer_note && (
          <div
            style={{
              marginTop: 'var(--space-4)',
              paddingTop: 'var(--space-3)',
              borderTop: '1px solid var(--border)',
              fontSize: '13px',
            }}
          >
            <span style={{ color: 'var(--muted)' }}>Catatan Pembeli: </span>
            <span style={{ fontStyle: 'italic' }}>&quot;{order.buyer_note}&quot;</span>
          </div>
        )}
      </div>

      <OrderActionBanner
        order={order}
        isBuyer={isBuyer}
        isMerchant={isMerchant}
        busy={busy}
        onAction={handleAction}
      />

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>Rincian Barang yang Dipesan</h2>
        </div>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {items.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: 0 }}>
              (Snapshot item tidak tersedia untuk data pesanan ini).
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingBottom: 'var(--space-3)',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <strong style={{ fontSize: '15px' }}>{item.product_name_snapshot}</strong>
                    <div style={{ fontSize: '13px', color: 'var(--muted)', marginTop: 2 }}>
                      Varian: {item.variant_options_snapshot} · {formatIDR(item.unit_price_snapshot)} × {item.quantity}
                    </div>
                  </div>
                  <strong style={{ color: 'var(--unida-navy)', fontSize: '15px' }}>
                    {formatIDR(item.line_total)}
                  </strong>
                </div>

                {isBuyer && order.status === 'completed' && <OrderReviewBox itemId={item.id} />}
              </div>
            ))
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '14px', paddingTop: 'var(--space-2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Subtotal Produk</span>
              <span>{formatIDR(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }}>
                <span>Diskon</span>
                <span>−{formatIDR(order.discount_amount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Biaya Pengiriman</span>
              <span>{order.delivery_fee === 0 ? 'Gratis' : formatIDR(order.delivery_fee)}</span>
            </div>
            <hr style={{ borderColor: 'var(--border)', margin: '4px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div>
                <strong style={{ fontSize: '15px' }}>Total Tagihan COD</strong>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  Siapkan uang tunai pas saat serah terima
                </div>
              </div>
              <strong style={{ fontSize: '20px', color: 'var(--unida-navy)' }}>
                {formatIDR(order.grand_total)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>Riwayat Status Pesanan</h2>
        </div>
        <div className="card-body">
          {hist.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: '13px', margin: 0 }}>
              Belum ada catatan riwayat status.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {hist.map((h) => (
                <div key={h.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div className="timeline-dot" />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>
                      Transisi ke status: <OrderStatusBadge status={h.to_status} />
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: 2 }}>
                      {formatDateWIB(h.created_at)} WIB {h.note ? `— ${h.note}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
