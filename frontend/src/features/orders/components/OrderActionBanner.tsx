import { useState } from 'react';
import { Button } from '../../../components/ui/Button.js';
import { ConfirmModal } from '../../../components/ui/ConfirmModal.js';
import { CheckIcon } from '../../../components/ui/Icons.js';
import type { Order, OrderAction } from '../../../types/index.js';
import { formatIDR } from '../../../utils/format.js';

interface ConfirmState {
  action: OrderAction;
  title: string;
  desc: string;
  variant: 'primary' | 'danger' | 'gold';
}

interface OrderActionBannerProps {
  order: Order;
  isBuyer: boolean;
  isMerchant: boolean;
  busy: boolean;
  onAction: (action: OrderAction, label: string) => Promise<void>;
}

export function OrderActionBanner({
  order,
  isBuyer,
  isMerchant,
  busy,
  onAction,
}: OrderActionBannerProps) {
  const [confirmAction, setConfirmAction] = useState<ConfirmState | null>(null);

  const pending = order.status === 'pending_merchant_confirmation';
  const accepted = order.status === 'accepted';
  const handed = order.status === 'ready_for_pickup' || order.status === 'out_for_delivery';
  const terminal = ['completed', 'rejected', 'cancelled'].includes(order.status);

  if ((!isBuyer && !isMerchant) || terminal) {
    return null;
  }

  return (
    <>
      <div
        className="card"
        style={{
          padding: 'var(--space-4)',
          background: 'var(--gold-soft)',
          border: '1px solid var(--unida-gold)',
        }}
      >
        <div
          style={{
            fontSize: '14px',
            fontWeight: 700,
            color: 'var(--unida-navy)',
            marginBottom: 'var(--space-2)',
          }}
        >
          Aksi Berikutnya:
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {isBuyer && pending && (
            <Button
              type="button"
              variant="danger"
              size="md"
              disabled={busy}
              onClick={() =>
                setConfirmAction({
                  action: 'cancel',
                  title: 'Batalkan Pesanan',
                  desc: 'Apakah Anda yakin ingin membatalkan pesanan ini? Stok produk akan dikembalikan otomatis.',
                  variant: 'danger',
                })
              }
            >
              Batalkan Pesanan
            </Button>
          )}

          {isBuyer && handed && (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => void onAction('confirm-received', 'Konfirmasi Penerimaan')}
            >
              <CheckIcon size={16} />
              <span>Saya Sudah Menerima Barang</span>
            </Button>
          )}

          {isMerchant && pending && (
            <>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={busy}
                onClick={() => void onAction('accept', 'Terima Pesanan')}
              >
                Terima Pesanan
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                disabled={busy}
                onClick={() =>
                  setConfirmAction({
                    action: 'reject',
                    title: 'Tolak Pesanan',
                    desc: 'Apakah Anda yakin ingin menolak pesanan ini? Stok produk akan dikembalikan kepada toko.',
                    variant: 'danger',
                  })
                }
              >
                Tolak Pesanan
              </Button>
            </>
          )}

          {isMerchant && accepted && order.delivery_method === 'pickup' && (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => void onAction('ready-for-pickup', 'Siap Diambil')}
            >
              Tandai Siap Diambil
            </Button>
          )}

          {isMerchant && accepted && order.delivery_method === 'merchant_delivery' && (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={busy}
              onClick={() => void onAction('out-for-delivery', 'Pengantaran Pesanan')}
            >
              Kirim Pesanan Sekarang
            </Button>
          )}

          {isMerchant &&
            (handed || order.status === 'received_by_buyer') &&
            order.payment_status === 'unpaid' && (
              <Button
                type="button"
                variant="gold"
                size="md"
                disabled={busy}
                onClick={() =>
                  setConfirmAction({
                    action: 'mark-paid',
                    title: 'Konfirmasi Pelunasan COD',
                    desc: `Pastikan Anda telah menerima uang tunai COD pas sebesar ${formatIDR(order.grand_total)} dari pembeli.`,
                    variant: 'gold',
                  })
                }
              >
                <CheckIcon size={16} />
                <span>Konfirmasi Pembayaran Tunai (Lunas)</span>
              </Button>
            )}
        </div>
      </div>

      {confirmAction && (
        <ConfirmModal
          isOpen={true}
          onClose={() => setConfirmAction(null)}
          onConfirm={async () => {
            const selected = confirmAction;
            await onAction(selected.action, selected.title);
            setConfirmAction(null);
          }}
          title={confirmAction.title}
          description={confirmAction.desc}
          variant={confirmAction.variant}
          loading={busy}
        />
      )}
    </>
  );
}
