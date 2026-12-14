import type { ProductVariant } from '../../../types/index.js';

interface ProductVariantSelectorProps {
  variants: ProductVariant[];
  selectedIndex: number;
  quantity: number;
  storeActive: boolean;
  productPublished: boolean;
  onSelectVariant: (index: number) => void;
  onChangeQuantity: (nextQty: number) => void;
}

export function ProductVariantSelector({
  variants,
  selectedIndex,
  quantity,
  storeActive,
  productPublished,
  onSelectVariant,
  onChangeQuantity,
}: ProductVariantSelectorProps) {
  const selectedVariant = variants[selectedIndex];

  return (
    <>
      <div>
        <span className="form-label" style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
          Pilih Varian
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {variants.map((variant, idx) => {
            const isSelected = idx === selectedIndex;
            const isInactive = variant.is_active === false;
            const isOut = variant.stock_quantity === 0;
            const isDisabled = isInactive || isOut;
            return (
              <button
                key={variant.id}
                type="button"
                disabled={isDisabled}
                onClick={() => onSelectVariant(idx)}
                className={`variant-chip${isSelected ? ' is-selected' : ''}`}
              >
                <span>{variant.label}</span>
                <span style={{ fontSize: '11px', opacity: isSelected ? 0.85 : 0.65 }}>
                  {isInactive ? 'Nonaktif' : isOut ? 'Habis' : `Stok: ${variant.stock_quantity}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedVariant && selectedVariant.stock_quantity > 0 && storeActive && productPublished && (
        <div>
          <span className="form-label" style={{ marginBottom: 'var(--space-2)', display: 'block' }}>
            Jumlah Pembelian
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="qty-stepper">
              <button
                type="button"
                className="qty-stepper-btn"
                disabled={quantity <= 1}
                onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
                aria-label="Kurangi jumlah"
              >
                −
              </button>
              <span style={{ padding: '0 12px', fontWeight: 700, minWidth: 32, textAlign: 'center' }}>
                {quantity}
              </span>
              <button
                type="button"
                className="qty-stepper-btn"
                disabled={quantity >= selectedVariant.stock_quantity}
                onClick={() => onChangeQuantity(Math.min(selectedVariant.stock_quantity, quantity + 1))}
                aria-label="Tambah jumlah"
              >
                +
              </button>
            </div>
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
              Sisa {selectedVariant.stock_quantity} buah
            </span>
          </div>
        </div>
      )}
    </>
  );
}
