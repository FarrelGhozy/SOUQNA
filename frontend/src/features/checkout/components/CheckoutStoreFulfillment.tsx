import { Badge } from '../../../components/ui/Badge.js';
import { StoreIcon, TruckIcon } from '../../../components/ui/Icons.js';
import { Input } from '../../../components/ui/Input.js';
import type { StoreFulfillmentChoice } from '../../../stores/useCheckoutStore.js';
import type { CartDetailed, FulfillmentMethod } from '../../../types/index.js';

interface CheckoutStoreFulfillmentProps {
  storeId: string;
  lines: CartDetailed[];
  choice: StoreFulfillmentChoice;
  onSelectMethod: (storeId: string, method: FulfillmentMethod) => void;
  onChangeLocation: (storeId: string, location: string) => void;
}

export function CheckoutStoreFulfillment({
  storeId,
  lines,
  choice,
  onSelectMethod,
  onChangeLocation,
}: CheckoutStoreFulfillmentProps) {
  if (lines.length === 0) return null;

  const storeName = lines[0]?.store_name || 'Toko Merchant';
  const deliveryAvailable = lines.some((l) => l.delivery_available !== false);

  return (
    <div className="card">
      <div className="card-header" style={{ background: 'var(--surface-muted)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'var(--unida-blue)', display: 'inline-flex' }}>
            <StoreIcon size={16} />
          </span>
          <strong style={{ color: 'var(--unida-navy)' }}>{storeName}</strong>
        </div>
        <Badge variant="muted">{lines.length} produk</Badge>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div>
          <span className="form-label" style={{ display: 'block', marginBottom: 8 }}>
            Metode Penyerahan Pesanan:
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            <button
              type="button"
              onClick={() => onSelectMethod(storeId, 'pickup')}
              className={`fulfillment-option-btn${choice.method === 'pickup' ? ' is-active' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <StoreIcon size={16} />
                <span>Ambil Sendiri</span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: 2 }}>
                Gratis di gerai merchant
              </div>
            </button>

            {deliveryAvailable ? (
              <button
                type="button"
                onClick={() => onSelectMethod(storeId, 'merchant_delivery')}
                className={`fulfillment-option-btn${choice.method === 'merchant_delivery' ? ' is-active' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TruckIcon size={16} />
                  <span>Diantar Merchant</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: 2 }}>
                  Antar ke lokasi kampus
                </div>
              </button>
            ) : (
              <div className="fulfillment-disabled-note">Gerai ini hanya melayani ambil sendiri</div>
            )}
          </div>
        </div>

        {choice.method === 'merchant_delivery' && (
          <Input
            label="Titik Temu / Lokasi Antar"
            placeholder="Cth: Depan Asrama Abu Bakar, Lt. 2 FST..."
            value={choice.location}
            onChange={(e) => onChangeLocation(storeId, e.target.value)}
            helperText="Pastikan detail lokasi jelas agar merchant dapat menemukan Anda"
            required
          />
        )}
      </div>
    </div>
  );
}
