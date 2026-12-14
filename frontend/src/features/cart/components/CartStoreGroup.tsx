import { Link } from 'react-router-dom';
import { SafeImage } from '../../../components/common/SafeImage.js';
import { Badge } from '../../../components/ui/Badge.js';
import { StoreIcon, TrashIcon } from '../../../components/ui/Icons.js';
import type { CartDetailed } from '../../../types/index.js';
import { formatIDR } from '../../../utils/format.js';

interface CartStoreGroupProps {
  storeName: string;
  lines: CartDetailed[];
  mutatingIds: Record<string, boolean>;
  onUpdateQty: (lineId: string, nextQty: number) => void;
  onRemoveItem: (lineId: string) => void;
}

export function CartStoreGroup({
  storeName,
  lines,
  mutatingIds,
  onUpdateQty,
  onRemoveItem,
}: CartStoreGroupProps) {
  const storeSubtotal = lines.reduce((sum, l) => sum + l.line_total, 0);

  return (
    <div className="card">
      <div className="card-header" style={{ background: 'var(--surface-muted)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'var(--unida-blue)', display: 'inline-flex' }}>
            <StoreIcon size={18} />
          </span>
          <strong style={{ color: 'var(--unida-navy)', fontSize: '15px' }}>
            {storeName || '(Toko tidak dikenal)'}
          </strong>
        </div>
        <Badge variant="info">COD Kampus</Badge>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        {lines.map((item) => {
          const isUpdating = Boolean(mutatingIds[item.id]);
          return (
            <div key={item.id} className="cart-item-row" style={{ opacity: isUpdating ? 0.6 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {item.image_url && (
                    <SafeImage
                      key={item.image_url}
                      src={item.image_url}
                      alt={item.product_name}
                      className="cart-item-thumb"
                    />
                  )}
                  <div>
                    <Link
                      to={`/products/${item.product_id}`}
                      style={{ fontWeight: 600, color: 'var(--unida-text)', fontSize: '15px' }}
                    >
                      {item.product_name}
                    </Link>
                    <div style={{ fontSize: '13px', color: 'var(--muted)', marginTop: 2 }}>
                      Varian: <strong>{item.variant_label}</strong> · {formatIDR(item.unit_price)} / item
                    </div>
                  </div>
                </div>
                <div style={{ fontWeight: 700, color: 'var(--unida-navy)', fontSize: '15px', whiteSpace: 'nowrap' }}>
                  {formatIDR(item.line_total)}
                </div>
              </div>

              {!item.purchasable && (
                <div>
                  <Badge variant="danger">{item.block_reason || 'Tidak dapat dibeli'}</Badge>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <div className="cart-qty-stepper">
                  <button
                    type="button"
                    className="cart-qty-btn"
                    disabled={item.quantity <= 1 || isUpdating}
                    onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                    aria-label="Kurangi jumlah"
                  >
                    −
                  </button>
                  <span style={{ padding: '0 8px', fontSize: '13px', fontWeight: 700, minWidth: 24, textAlign: 'center' }}>
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    className="cart-qty-btn"
                    disabled={item.quantity >= item.stock_quantity || isUpdating}
                    onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                    aria-label="Tambah jumlah"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => onRemoveItem(item.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--danger)',
                    fontSize: '13px',
                    cursor: 'pointer',
                    fontWeight: 500,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <TrashIcon size={14} />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Subtotal Toko:</span>
        <strong style={{ fontSize: '14px', color: 'var(--unida-navy)' }}>{formatIDR(storeSubtotal)}</strong>
      </div>
    </div>
  );
}
