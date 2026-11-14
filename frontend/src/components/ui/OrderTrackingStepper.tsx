import { CheckIcon, ClockIcon, TruckIcon, StoreIcon, AlertTriangleIcon } from './Icons.js';
import type { OrderStatus } from '../../types/index.js';

export type DeliveryMethodType = 'pickup' | 'merchant_delivery';

interface OrderTrackingStepperProps {
  status: OrderStatus;
  deliveryMethod?: DeliveryMethodType;
}

export function OrderTrackingStepper({ status, deliveryMethod = 'pickup' }: OrderTrackingStepperProps) {
  const isCancelled = status === 'cancelled';
  const isRejected = status === 'rejected';

  // Calculate step index (0 to 3)
  const getStepIndex = () => {
    switch (status) {
      case 'pending_merchant_confirmation':
        return 0;
      case 'accepted':
        return 1;
      case 'ready_for_pickup':
      case 'out_for_delivery':
        return 2;
      case 'received_by_buyer':
      case 'completed':
        return 3;
      default:
        return 0;
    }
  };

  const currentStep = getStepIndex();

  const steps = [
    {
      title: 'Menunggu Toko',
      desc: 'Penjual mengecek stok & pesanan',
      icon: ClockIcon,
    },
    {
      title: 'Diproses',
      desc: 'Pesanan sedang disiapkan',
      icon: StoreIcon,
    },
    {
      title: deliveryMethod === 'pickup' ? 'Siap Diambil' : 'Sedang Diantar',
      desc: deliveryMethod === 'pickup' ? 'Silakan ambil di titik gerai' : 'Merchant mengantar ke lokasi',
      icon: deliveryMethod === 'pickup' ? StoreIcon : TruckIcon,
    },
    {
      title: 'Selesai & Lunas',
      desc: status === 'received_by_buyer' ? 'Barang diterima, menunggu tunai lunas' : 'Barang diterima & tunai dibayar',
      icon: CheckIcon,
    },
  ];

  if (isCancelled || isRejected) {
    return (
      <div
        className="card"
        style={{
          padding: 'var(--space-4)',
          background: 'var(--danger-soft)',
          border: '1px solid var(--danger)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: 'var(--danger)',
            color: 'var(--surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <AlertTriangleIcon size={20} />
        </div>
        <div>
          <h4 style={{ margin: 0, color: 'var(--danger)', fontSize: '15px' }}>
            {isCancelled ? 'Pesanan Ini Telah Dibatalkan' : 'Pesanan Ini Ditolak oleh Penjual'}
          </h4>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--unida-text)' }}>
            Transaksi ini tidak dilanjutkan. Tidak ada kewajiban pembayaran tunai.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="card"
      style={{
        padding: 'var(--space-5)',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 'var(--space-4)',
          borderBottom: '1px solid var(--border)',
          paddingBottom: 'var(--space-2)',
        }}
      >
        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--unida-navy)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Status & Tahapan Pesanan
        </span>
        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
          Tahap {currentStep + 1} dari 4
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 8,
          position: 'relative',
        }}
      >
        {steps.map((s, idx) => {
          const isPassed = idx < currentStep;
          const isCurrent = idx === currentStep;
          const isPending = idx > currentStep;
          const StepIcon = s.icon;

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                position: 'relative',
              }}
            >
              {/* Connector Line behind circle */}
              {idx < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: 18,
                    left: '50%',
                    right: '-50%',
                    height: 3,
                    background: idx < currentStep ? 'var(--unida-blue)' : 'var(--border)',
                    zIndex: 0,
                  }}
                />
              )}

              {/* Step Circle */}
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: isPassed
                    ? 'var(--unida-blue)'
                    : isCurrent
                    ? 'var(--unida-navy)'
                    : 'var(--surface-muted)',
                  border: isCurrent
                    ? '2px solid var(--unida-gold)'
                    : isPassed
                    ? '2px solid var(--unida-blue)'
                    : '2px solid var(--border)',
                  color: isPassed || isCurrent ? 'var(--surface)' : 'var(--muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 1,
                  boxShadow: isCurrent ? '0 0 0 3px rgba(212, 175, 55, 0.3)' : 'none',
                  transition: 'all var(--transition-normal)',
                  marginBottom: 8,
                }}
              >
                {isPassed ? <CheckIcon size={18} /> : <StepIcon size={18} />}
              </div>

              {/* Title & Description */}
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: isCurrent ? 800 : isPassed ? 700 : 500,
                  color: isCurrent
                    ? 'var(--unida-navy)'
                    : isPassed
                    ? 'var(--unida-blue)'
                    : 'var(--muted)',
                  lineHeight: 1.25,
                  marginBottom: 2,
                }}
              >
                {s.title}
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--muted)',
                  lineHeight: 1.2,
                  display: 'none',
                  // Visible on larger screens
                }}
                className="desktop-only-stepper-desc"
              >
                {s.desc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
