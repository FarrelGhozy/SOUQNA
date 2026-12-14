import { Button } from '../../../components/ui/Button.js';
import { XIcon } from '../../../components/ui/Icons.js';
import { Input } from '../../../components/ui/Input.js';
import { Select } from '../../../components/ui/Select.js';
import type { Category, ProductSort } from '../../../types/index.js';
import { formatIDR } from '../../../utils/format.js';

interface SearchFilterBarProps {
  categories: Category[];
  categoryId: string;
  sort: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  rawMinPrice: string;
  rawMaxPrice: string;
  showPanel: boolean;
  onPatchParams: (patch: Record<string, string>) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS = [
  { value: 'terbaru', label: 'Terbaru Ditambahkan' },
  { value: 'termurah', label: 'Harga: Termurah' },
  { value: 'termahal', label: 'Harga: Termahal' },
  { value: 'nama', label: 'Nama (A - Z)' },
];

const SORT_LABELS: Record<string, string> = {
  termurah: 'Termurah',
  termahal: 'Termahal',
  nama: 'Nama (A - Z)',
};

export function SearchFilterBar({
  categories,
  categoryId,
  sort,
  minPrice,
  maxPrice,
  rawMinPrice,
  rawMaxPrice,
  showPanel,
  onPatchParams,
  onResetFilters,
}: SearchFilterBarProps) {
  const activeCategory = categories.find((c) => c.id === categoryId);
  const hasFilterChips = Boolean(
    activeCategory || minPrice != null || maxPrice != null || (sort && sort !== 'terbaru')
  );

  const handlePriceInput = (field: 'minPrice' | 'maxPrice', raw: string) => {
    if (raw === '') {
      onPatchParams({ [field]: '' });
      return;
    }
    const parsed = Math.max(0, Number(raw));
    onPatchParams({ [field]: Number.isFinite(parsed) ? String(parsed) : '' });
  };

  return (
    <>
      <div className="cat-pills-row">
        <button
          type="button"
          onClick={() => onPatchParams({ categoryId: '' })}
          className={`cat-pill-link${categoryId === '' ? ' is-active' : ''}`}
        >
          Semua Kategori
        </button>
        {categories.map((c) => {
          const isSelected = categoryId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onPatchParams({ categoryId: isSelected ? '' : c.id })}
              className={`cat-pill-link${isSelected ? ' is-active' : ''}`}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {hasFilterChips && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted)' }}>Filter Aktif:</span>
          {activeCategory && (
            <span className="filter-chip">
              Kategori: {activeCategory.name}
              <button
                type="button"
                className="filter-chip-close"
                onClick={() => onPatchParams({ categoryId: '' })}
                aria-label="Hapus filter kategori"
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {minPrice != null && (
            <span className="filter-chip">
              Min: {formatIDR(minPrice)}
              <button
                type="button"
                className="filter-chip-close"
                onClick={() => onPatchParams({ minPrice: '' })}
                aria-label="Hapus filter harga minimum"
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {maxPrice != null && (
            <span className="filter-chip">
              Max: {formatIDR(maxPrice)}
              <button
                type="button"
                className="filter-chip-close"
                onClick={() => onPatchParams({ maxPrice: '' })}
                aria-label="Hapus filter harga maksimum"
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {sort && sort !== 'terbaru' && (
            <span className="filter-chip">
              Urutan: {SORT_LABELS[sort] ?? sort}
              <button
                type="button"
                className="filter-chip-close"
                onClick={() => onPatchParams({ sort: 'terbaru' })}
                aria-label="Reset urutan"
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={onResetFilters}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--danger)',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '2px 6px',
            }}
          >
            Reset Semua
          </button>
        </div>
      )}

      {showPanel && (
        <div
          className="card"
          style={{
            padding: 'var(--space-5)',
            background: 'var(--surface-muted)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 'var(--space-4)',
              alignItems: 'start',
            }}
          >
            <Select
              label="Urutan Produk"
              value={sort}
              onChange={(e) => onPatchParams({ sort: e.target.value })}
              options={SORT_OPTIONS}
            />

            <div>
              <span className="form-label" style={{ display: 'block', marginBottom: 4 }}>
                Rentang Harga (Rp)
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
                <Input
                  type="number"
                  aria-label="Harga Minimum"
                  placeholder="Min"
                  min={0}
                  value={rawMinPrice}
                  onChange={(e) => handlePriceInput('minPrice', e.target.value)}
                />
                <span style={{ color: 'var(--muted)', paddingBottom: 16 }}>-</span>
                <Input
                  type="number"
                  aria-label="Harga Maksimum"
                  placeholder="Max"
                  min={0}
                  value={rawMaxPrice}
                  onChange={(e) => handlePriceInput('maxPrice', e.target.value)}
                />
              </div>
            </div>

            <div>
              <span className="form-label" style={{ display: 'block', marginBottom: 8 }}>
                Preset Harga Cepat
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onPatchParams({ minPrice: '', maxPrice: '15000' })}
                >
                  &lt; 15 Ribu
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onPatchParams({ minPrice: '15000', maxPrice: '30000' })}
                >
                  15 - 30 Ribu
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onPatchParams({ minPrice: '30000', maxPrice: '' })}
                >
                  &gt; 30 Ribu
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
