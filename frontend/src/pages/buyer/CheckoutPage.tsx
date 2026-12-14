import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { Input, Textarea } from '../../components/ui/Input.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { CheckoutStoreFulfillment } from '../../features/checkout/components/CheckoutStoreFulfillment.js';
import { CheckoutSummarySidebar } from '../../features/checkout/components/CheckoutSummarySidebar.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useCheckoutStore } from '../../stores/useCheckoutStore.js';
import { useToast } from '../../stores/useUIStore.js';

export function CheckoutPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const defaultLocation = useAuthStore((s) => s.user?.default_location ?? '');
  const items = useCheckoutStore((s) => s.items);
  const blockedCount = useCheckoutStore((s) => s.blockedCount);
  const fulfillment = useCheckoutStore((s) => s.fulfillment);
  const voucherCode = useCheckoutStore((s) => s.voucherCode);
  const appliedVoucherCode = useCheckoutStore((s) => s.appliedVoucherCode);
  const buyerNote = useCheckoutStore((s) => s.buyerNote);
  const preview = useCheckoutStore((s) => s.preview);
  const loadingCart = useCheckoutStore((s) => s.loadingCart);
  const calculating = useCheckoutStore((s) => s.calculating);
  const submitting = useCheckoutStore((s) => s.submitting);
  const error = useCheckoutStore((s) => s.error);

  const initCheckout = useCheckoutStore((s) => s.initCheckout);
  const setStoreMethod = useCheckoutStore((s) => s.setStoreMethod);
  const setStoreLocation = useCheckoutStore((s) => s.setStoreLocation);
  const setVoucherCode = useCheckoutStore((s) => s.setVoucherCode);
  const applyVoucher = useCheckoutStore((s) => s.applyVoucher);
  const setBuyerNote = useCheckoutStore((s) => s.setBuyerNote);
  const recalculate = useCheckoutStore((s) => s.recalculate);
  const submitCheckout = useCheckoutStore((s) => s.submitCheckout);

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let active = true;
    void initCheckout(defaultLocation).finally(() => {
      if (active) setInitialized(true);
    });
    return () => {
      active = false;
    };
  }, [initCheckout, defaultLocation]);

  useEffect(() => {
    if (!initialized || items.length === 0 || voucherCode === appliedVoucherCode) return;
    const timer = setTimeout(() => {
      void recalculate();
    }, 350);
    return () => clearTimeout(timer);
  }, [initialized, items.length, voucherCode, appliedVoucherCode, recalculate]);

  const handleApplyVoucher = async () => {
    const ok = await applyVoucher();
    if (ok) {
      toast.info('Total pesanan berhasil dihitung ulang.');
    } else if (useCheckoutStore.getState().error) {
      toast.error(useCheckoutStore.getState().error);
    }
  };

  const handleConfirmOrder = async () => {
    try {
      const result = await submitCheckout();
      toast.success('Pesanan COD berhasil dibuat!');
      navigate(`/checkout/success/${result.checkout.id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal memproses checkout.';
      toast.error(msg);
    }
  };

  if (!initialized || (loadingCart && items.length === 0)) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
        <Skeleton height={260} borderRadius="var(--radius-md)" />
        <Skeleton height={260} borderRadius="var(--radius-md)" />
      </div>
    );
  }

  const storeIds = Object.keys(fulfillment);

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Beranda', to: '/' },
              { label: 'Keranjang', to: '/cart' },
              { label: 'Checkout COD' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Pengiriman & Checkout (COD)</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Selesaikan informasi penyerahan pesanan untuk {storeIds.length} toko merchant
        </p>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {items.length === 0 ? (
        <div className="card" style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          <p style={{ color: 'var(--muted)', margin: 0 }}>
            Tidak ada item di keranjang yang siap dicheckout.{' '}
            <Link to="/search">Mulai belanja</Link>
          </p>
        </div>
      ) : (
        <>
          {blockedCount > 0 && (
            <Alert variant="warning">
              Perhatian: Terdapat {blockedCount} produk tidak tersedia di keranjang Anda yang dilewati dan tidak diikutsertakan dalam checkout ini.
            </Alert>
          )}

          <div className="checkout-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {storeIds.map((storeId) => (
                <CheckoutStoreFulfillment
                  key={storeId}
                  storeId={storeId}
                  lines={items.filter((i) => i.store_id === storeId)}
                  choice={fulfillment[storeId]}
                  onSelectMethod={(sid, method) => void setStoreMethod(sid, method)}
                  onChangeLocation={setStoreLocation}
                />
              ))}

              <div className="card" style={{ padding: 'var(--space-4)' }}>
                <h2 style={{ fontSize: '16px', marginBottom: 'var(--space-3)' }}>Voucher & Catatan</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-3)' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <Input
                        label="Kode Voucher (Opsional)"
                        placeholder="Cth: HEMAT5K"
                        value={voucherCode}
                        onChange={(e) => setVoucherCode(e.target.value)}
                        helperText="Kupon diskon resmi kampus UNIDA"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      loading={calculating}
                      onClick={() => void handleApplyVoucher()}
                      style={{ marginTop: 24, height: 40 }}
                    >
                      Terapkan
                    </Button>
                  </div>

                  <Textarea
                    label="Catatan Tambahan (Opsional)"
                    placeholder="Cth: Sambal dipisah, dibungkus rapi..."
                    value={buyerNote}
                    onChange={(e) => setBuyerNote(e.target.value)}
                    style={{ minHeight: 44, height: 44 }}
                  />
                </div>
              </div>

              <Alert variant="info">
                <div>
                  <strong>Ketentuan Bayar di Tempat (COD):</strong>
                  <p style={{ margin: '4px 0 0 0', fontSize: '13px' }}>
                    Pesanan akan diproses oleh merchant. Anda membayar langsung dengan uang tunai saat serah terima barang di lokasi kampus yang disepakati.
                  </p>
                </div>
              </Alert>
            </div>

            <CheckoutSummarySidebar
              items={items}
              preview={preview}
              calculating={calculating}
              submitting={submitting}
              onConfirm={() => void handleConfirmOrder()}
            />
          </div>
        </>
      )}
    </div>
  );
}
