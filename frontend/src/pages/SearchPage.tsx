import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, type ProductSort } from '../lib/api-client.js';
import type { Category, Product } from '../types/index.js';
import { ProductCard } from '../components/ProductCard.js';
import { ProductCardSkeleton } from '../components/ui/Skeleton.js';
import { Button } from '../components/ui/Button.js';
import { Alert } from '../components/ui/Alert.js';
import { EmptyState } from '../components/ui/EmptyState.js';
import { FilterIcon, SearchIcon, XIcon, SlidersIcon } from '../components/ui/Icons.js';

const LIMIT = 12;

function num(v: string | null): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, n) : undefined;
}

export function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const [cats, setCats] = useState<Category[]>([]);
  const [prods, setProds] = useState<Product[]>([]);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);

  const q = sp.get('q') ?? '';
  const categoryId = sp.get('categoryId') ?? '';
  const sort = (sp.get('sort') as ProductSort) || 'terbaru';
  const page = Number(sp.get('page') ?? '1') || 1;
  const minPrice = num(sp.get('minPrice'));
  const maxPrice = num(sp.get('maxPrice'));

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setSp(next);
  };

  const resetFilters = () => {
    setSp(new URLSearchParams());
  };

  useEffect(() => {
    api.getCategories().then(setCats).catch(() => {});
    api.getStores().then((st) => setStoreMap(Object.fromEntries(st.map((s) => [s.id, s.name])))).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const r = await api.getProducts({ q, categoryId, sort, page, limit: LIMIT, minPrice, maxPrice });
        setProds(r.data);
        setTotal(r.total);
      } catch {
        setError('Gagal memuat hasil pencarian. Coba muat ulang.');
      } finally {
        setLoading(false);
      }
    })();
  }, [q, categoryId, sort, page, sp.get('minPrice'), sp.get('maxPrice')]);

  const maxPage = Math.max(1, Math.ceil(total / LIMIT));
  const hasActiveFilters = Boolean(q || categoryId || minPrice || maxPrice || (sort && sort !== 'terbaru'));
  const activeCategory = cats.find((c) => c.id === categoryId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Top Header & Search Input */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 'var(--space-2)' }}>
          <div>
            <h1 style={{ fontSize: '26px', margin: 0, color: 'var(--unida-navy)' }}>Eksplorasi & Pencarian</h1>
            <p style={{ color: 'var(--muted)', fontSize: '14px', margin: '4px 0 0 0' }}>
              Ditemukan {total} produk siap pesan {q && <>untuk “<strong>{q}</strong>”</>}
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setShowFiltersPanel(!showFiltersPanel)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <SlidersIcon size={16} />
            <span>{showFiltersPanel ? 'Sembunyikan Filter' : 'Filter & Urutan'}</span>
            {hasActiveFilters && (
              <span
                style={{
                  background: 'var(--unida-gold)',
                  color: 'var(--unida-navy)',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: 'var(--radius-full)',
                }}
              >
                Aktif
              </span>
            )}
          </Button>
        </div>

        {/* Live Search Input Bar */}
        <div style={{ position: 'relative', marginTop: 'var(--space-2)' }}>
          <div
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted)',
              pointerEvents: 'none',
              display: 'flex',
            }}
          >
            <SearchIcon size={18} />
          </div>
          <input
            type="text"
            placeholder="Ketik nama makanan, jilid tugas, snack, baju..."
            value={q}
            onChange={(e) => set({ q: e.target.value })}
            className="form-input"
            style={{
              paddingLeft: 42,
              paddingRight: q ? 40 : 14,
              height: 44,
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              fontSize: '14px',
              width: '100%',
            }}
          />
          {q && (
            <button
              type="button"
              onClick={() => set({ q: '' })}
              aria-label="Bersihkan pencarian"
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--muted)',
                cursor: 'pointer',
                display: 'flex',
              }}
            >
              <XIcon size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Category Pills Bar (Horizontal Scroll) */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          paddingBottom: 4,
          scrollbarWidth: 'thin',
        }}
      >
        <button
          type="button"
          onClick={() => set({ categoryId: '' })}
          style={{
            borderRadius: 'var(--radius-full)',
            fontWeight: 600,
            fontSize: '13px',
            padding: '6px 16px',
            border: categoryId === '' ? '1px solid var(--unida-blue)' : '1px solid var(--border)',
            background: categoryId === '' ? 'var(--unida-blue)' : 'var(--surface)',
            color: categoryId === '' ? 'var(--surface)' : 'var(--unida-navy)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all var(--transition-fast)',
          }}
        >
          Semua Kategori
        </button>
        {cats.map((c) => {
          const isSelected = categoryId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => set({ categoryId: isSelected ? '' : c.id })}
              style={{
                borderRadius: 'var(--radius-full)',
                fontWeight: 600,
                fontSize: '13px',
                padding: '6px 16px',
                border: isSelected ? '1px solid var(--unida-blue)' : '1px solid var(--border)',
                background: isSelected ? 'var(--unida-blue)' : 'var(--surface)',
                color: isSelected ? 'var(--surface)' : 'var(--unida-navy)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all var(--transition-fast)',
              }}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Active Filter Dismissal Chips */}
      {hasActiveFilters && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--muted)' }}>Filter Aktif:</span>
          {activeCategory && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--info-soft)',
                color: 'var(--unida-blue)',
                fontSize: '12px',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              Kategori: {activeCategory.name}
              <button
                type="button"
                onClick={() => set({ categoryId: '' })}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {minPrice != null && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--info-soft)',
                color: 'var(--unida-blue)',
                fontSize: '12px',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              Min: Rp {minPrice.toLocaleString('id-ID')}
              <button
                type="button"
                onClick={() => set({ minPrice: '' })}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {maxPrice != null && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--info-soft)',
                color: 'var(--unida-blue)',
                fontSize: '12px',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              Max: Rp {maxPrice.toLocaleString('id-ID')}
              <button
                type="button"
                onClick={() => set({ maxPrice: '' })}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          {sort && sort !== 'terbaru' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--info-soft)',
                color: 'var(--unida-blue)',
                fontSize: '12px',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              Urutan: {sort === 'termurah' ? 'Termurah' : sort === 'termahal' ? 'Termahal' : sort}
              <button
                type="button"
                onClick={() => set({ sort: 'terbaru' })}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
              >
                <XIcon size={12} />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={resetFilters}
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

      {/* Expanded Filter & Sort Panel */}
      {showFiltersPanel && (
        <div
          className="card"
          style={{
            padding: 'var(--space-5)',
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}>
            <div>
              <label className="form-label" style={{ marginBottom: 6, display: 'block' }}>Urutan Produk</label>
              <select
                value={sort}
                onChange={(e) => set({ sort: e.target.value })}
                className="form-select"
                style={{ width: '100%', background: 'var(--surface)' }}
              >
                <option value="terbaru">Terbaru Ditambahkan</option>
                <option value="termurah">Harga: Termurah</option>
                <option value="termahal">Harga: Termahal</option>
                <option value="nama">Nama (A - Z)</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ marginBottom: 6, display: 'block' }}>Rentang Harga (Rp)</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="number"
                  placeholder="Min"
                  value={sp.get('minPrice') ?? ''}
                  min={0}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') set({ minPrice: '' });
                    else {
                      const val = Math.max(0, Number(raw));
                      set({ minPrice: Number.isFinite(val) ? String(val) : '' });
                    }
                  }}
                  className="form-input"
                  style={{ width: '50%', background: 'var(--surface)' }}
                />
                <span style={{ color: 'var(--muted)' }}>-</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={sp.get('maxPrice') ?? ''}
                  min={0}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') set({ maxPrice: '' });
                    else {
                      const val = Math.max(0, Number(raw));
                      set({ maxPrice: Number.isFinite(val) ? String(val) : '' });
                    }
                  }}
                  className="form-input"
                  style={{ width: '50%', background: 'var(--surface)' }}
                />
              </div>
            </div>

            {/* Quick Price Range Presets */}
            <div>
              <label className="form-label" style={{ marginBottom: 6, display: 'block' }}>Preset Harga Cepat</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => set({ minPrice: '', maxPrice: '15000' })}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  &lt; 15 Ribu
                </button>
                <button
                  type="button"
                  onClick={() => set({ minPrice: '15000', maxPrice: '30000' })}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  15 - 30 Ribu
                </button>
                <button
                  type="button"
                  onClick={() => set({ minPrice: '30000', maxPrice: '' })}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  &gt; 30 Ribu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <Alert variant="danger">
          <span>{error}</span>
        </Alert>
      )}

      {/* Result Grid */}
      {loading ? (
        <div className="grid-products">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : prods.length === 0 ? (
        <EmptyState
          title="Tidak Ada Produk Ditemukan"
          description="Coba gunakan kata kunci pencarian yang lebih umum atau sesuaikan filter harga dan kategori Anda."
          actionLabel={hasActiveFilters ? "Bersihkan Semua Filter" : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="grid-products">
            {prods.map((p) => (
              <ProductCard key={p.id} p={p} storeName={storeMap[p.store_id]} />
            ))}
          </div>

          {/* Pagination Controls */}
          {maxPage > 1 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 'var(--space-3)',
                marginTop: 'var(--space-6)',
              }}
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => set({ page: String(page - 1) })}
              >
                Sebelumnya
              </Button>
              <span style={{ fontSize: '14px', color: 'var(--muted)', fontWeight: 600 }}>
                Halaman {page} dari {maxPage}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= maxPage}
                onClick={() => set({ page: String(page + 1) })}
              >
                Berikutnya
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
