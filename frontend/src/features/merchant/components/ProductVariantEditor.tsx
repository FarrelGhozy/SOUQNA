import { Button } from '../../../components/ui/Button.js';
import { XIcon } from '../../../components/ui/Icons.js';

export interface VariantDraft {
  id?: string;
  label: string;
  price: string;
  stock: string;
}

interface ProductVariantEditorProps {
  variants: VariantDraft[];
  onAdd: () => void;
  onUpdate: (index: number, patch: Partial<VariantDraft>) => void;
  onRemove: (index: number) => void;
}

export function ProductVariantEditor({
  variants,
  onAdd,
  onUpdate,
  onRemove,
}: ProductVariantEditorProps) {
  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '16px', margin: 0 }}>3. Manajemen Varian &amp; Stok (COD)</h2>
        <Button type="button" variant="secondary" size="sm" onClick={onAdd}>
          + Tambah Varian
        </Button>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ fontSize: '13px', color: 'var(--muted)', margin: 0 }}>
          Setiap produk wajib memiliki setidaknya 1 varian dengan label, harga satuan, dan jumlah stok.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '2fr 1.5fr 1fr 36px',
              gap: 8,
              padding: '0 8px',
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--unida-navy)',
            }}
          >
            <div>Nama Varian *</div>
            <div>Harga Satuan (Rp) *</div>
            <div>Stok (Pcs) *</div>
            <div />
          </div>

          {variants.map((v, idx) => (
            <div
              key={v.id ?? `draft-${idx}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '2fr 1.5fr 1fr auto',
                gap: 8,
                alignItems: 'center',
                background: 'var(--surface-muted)',
                padding: 8,
                borderRadius: 'var(--radius-md)',
              }}
            >
              <input
                aria-label={`Nama varian ${idx + 1}`}
                placeholder="Nama Varian (Cth: Reguler, Pedas)"
                value={v.label}
                onChange={(e) => onUpdate(idx, { label: e.target.value })}
                className="form-input"
                style={{ minHeight: 38, padding: '6px 10px' }}
                required
              />

              <input
                aria-label={`Harga varian ${idx + 1}`}
                type="number"
                placeholder="Harga (Rp)"
                min={0}
                step={500}
                value={v.price}
                onChange={(e) => onUpdate(idx, { price: e.target.value })}
                className="form-input"
                style={{ minHeight: 38, padding: '6px 10px' }}
                required
              />

              <input
                aria-label={`Stok varian ${idx + 1}`}
                type="number"
                placeholder="Stok"
                min={0}
                value={v.stock}
                onChange={(e) => onUpdate(idx, { stock: e.target.value })}
                className="form-input"
                style={{ minHeight: 38, padding: '6px 10px' }}
                required
              />

              <button
                type="button"
                disabled={variants.length <= 1}
                onClick={() => onRemove(idx)}
                style={{
                  border: 'none',
                  background: 'none',
                  color: variants.length <= 1 ? 'var(--border)' : 'var(--danger)',
                  cursor: variants.length <= 1 ? 'not-allowed' : 'pointer',
                  padding: 4,
                  display: 'inline-flex',
                }}
                aria-label={`Hapus varian ${idx + 1}`}
                title="Hapus varian ini"
              >
                <XIcon size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
