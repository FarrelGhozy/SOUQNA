import { Button } from '../../../components/ui/Button.js';
import type { CartDetailed, CheckoutPreview } from '../../../types/index.js';
import { formatIDR } from '../../../utils/format.js';

interface CheckoutSummarySidebarProps {
  items: CartDetailed[];
  preview: CheckoutPreview | null;
  calculating: boolean;
  submitting: boolean;
  onConfirm: () => void;
}

export function CheckoutSummarySidebar({
  items,
  preview,
  calculating,
  submitting,
  onConfirm,
}: CheckoutSummarySidebarProps) {
  return (
    <div className="sticky-summary">
      <div className="card" style={{ padding: 'var(--space-5)' }}>
        <h2 style={{ fontSize: '18px', marginBottom: 'var(--space-3)' }}>Rincian Tagihan</h2>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxHeight: 180,
            overflowY: 'auto',
            marginBottom: 'var(--space-3)',
          }}
        >
          {items.map((l) => (
            <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--unida-text)' }}>
                {l.product_name} <small style={{ color: 'var(--muted)' }}>({l.quantity}x)</small>
              </span>
              <span style={{ fontWeight: 600 }}>{formatIDR(l.line_total)}</span>
            </div>
          ))}
        </div>

        <hr style={{ borderColor: 'var(--border)', margin: 'var(--space-3) 0' }} />

        {preview ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', fontSize: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Subtotal Produk</span>
              <span>{formatIDR(preview.subtotal)}</span>
            </div>
            {preview.discount_total > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }}>
                <span>Diskon Voucher</span>
                <span>−{formatIDR(preview.discount_total)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Biaya Pengiriman</span>
              <span>{preview.delivery_total === 0 ? 'Gratis' : formatIDR(preview.delivery_total)}</span>
            </div>

            <hr style={{ borderColor: 'var(--border)', margin: 'var(--space-2) 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontWeight: 700, fontSize: '15px' }}>Total COD</span>
              <span style={{ fontWeight: 800, fontSize: '22px', color: 'var(--unida-navy)' }}>
                {formatIDR(preview.grand_total)}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 'var(--space-3) 0', color: 'var(--muted)', fontSize: '13px' }}>
            {calculating
              ? 'Sedang menghitung rincian tagihan...'
              : 'Lengkapi informasi pengantaran untuk melihat total tagihan.'}
          </div>
        )}

        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={calculating || !preview || submitting}
          loading={submitting || calculating}
          onClick={onConfirm}
          style={{ width: '100%', marginTop: 'var(--space-4)', marginBottom: 'var(--space-2)' }}
        >
          {calculating ? 'Menghitung Total...' : 'Konfirmasi Pesanan COD'}
        </Button>

        <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--muted)' }}>
          Sistem pesanan resmi SOUQNA UNIDA Gontor
        </div>
      </div>
    </div>
  );
}
