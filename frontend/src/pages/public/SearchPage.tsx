import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { SearchIcon, SlidersIcon, XIcon } from '../../components/ui/Icons.js';
import { Pagination } from '../../components/ui/Pagination.js';
import { ProductCardSkeleton } from '../../components/ui/Skeleton.js';
import { ProductCard, SearchFilterBar } from '../../features/catalog/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import type { Category, Product, ProductSort } from '../../types/index.js';
import { applySeoMeta } from '../../utils/seo.js';

const LIMIT = 12;

function parsePositiveNum(v: string | null): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, n) : undefined;
}

export function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const [cats, setCats] = useState<Category[]>([]);
  const [prods, setProds] = useState<Product[]>([]);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);

  const q = sp.get('q') ?? '';
  const categoryId = sp.get('categoryId') ?? '';
  const sort = (sp.get('sort') as ProductSort) || 'terbaru';
  const page = Number(sp.get('page') ?? '1') || 1;
  const rawMinPrice = sp.get('minPrice') ?? '';
  const rawMaxPrice = sp.get('maxPrice') ?? '';
  const minPrice = parsePositiveNum(rawMinPrice);
  const maxPrice = parsePositiveNum(rawMaxPrice);

  const patchParams = (patch: Record<string, string>) => {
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
    let active = true;
    void Promise.all([catalogService.getCategories(), catalogService.getStores()])
      .then(([categories, stores]) => {
        if (!active) return;
        setCats(categories);
        setStoreMap(Object.fromEntries(stores.map((s) => [s.id, s.name])));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void catalogService
      .getProducts({ q, categoryId, sort, page, limit: LIMIT, minPrice, maxPrice })
      .then((res) => {
        if (!active) return;
        setProds(res.data);
        setTotal(res.total);
        setError(null);
      })
      .catch(() => {
        if (active) setError('Gagal memuat hasil pencarian. Coba muat ulang.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, categoryId, sort, page, minPrice, maxPrice]);

  useEffect(() => {
    const activeCat = categoryId ? cats.find((c) => c.id === categoryId) : undefined;
    const hasDeepFilter = minPrice != null || maxPrice != null || page > 1;
    const title = q
      ? `Cari "${q}" | SOUQNA`
      : activeCat
        ? `${activeCat.name} | SOUQNA`
        : 'Jelajahi Katalog Produk Kampus | SOUQNA';
    const description = q
      ? `Temukan produk "${q}" dari toko civitas UNIDA Gontor dengan pembayaran COD kampus.`
      : activeCat
        ? `Produk kategori ${activeCat.name} dari gerai civitas UNIDA Gontor. Pembayaran COD di kampus.`
        : 'Telusuri makanan, buku kuliah, kebutuhan asrama, dan jasa kampus UNIDA Gontor. Bayar COD di tempat.';
    applySeoMeta({
      title,
      description,
      canonicalPath: '/search',
      robots: hasDeepFilter ? 'noindex, follow' : 'index, follow',
      jsonLd: null,
    });
  }, [q, categoryId, cats, minPrice, maxPrice, page]);

  const maxPage = Math.max(1, Math.ceil(total / LIMIT));
  const hasActiveFilters = Boolean(
    q || categoryId || minPrice != null || maxPrice != null || (sort && sort !== 'terbaru')
  );

  return (
    <div className="page-stack">
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 'var(--space-2)',
          }}
        >
          <div>
            <h1 style={{ fontSize: '26px', margin: 0, color: 'var(--unida-navy)' }}>
              Eksplorasi & Pencarian
            </h1>
            <p style={{ color: 'var(--muted)', fontSize: '14px', margin: '4px 0 0 0' }}>
              Ditemukan {total} produk siap pesan {q && <>untuk “<strong>{q}</strong>”</>}
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setShowFiltersPanel((prev) => !prev)}
          >
            <SlidersIcon size={16} />
            <span>{showFiltersPanel ? 'Sembunyikan Filter' : 'Filter & Urutan'}</span>
            {hasActiveFilters && (
              <span className="app-cart-badge">Aktif</span>
            )}
          </Button>
        </div>

        <div className="search-input-wrap" style={{ marginTop: 'var(--space-2)' }}>
          <div className="search-input-icon" style={{ left: 14 }}>
            <SearchIcon size={18} />
          </div>
          <input
            type="text"
            placeholder="Ketik nama makanan, jilid tugas, snack, baju..."
            aria-label="Kata kunci pencarian produk"
            value={q}
            onChange={(e) => patchParams({ q: e.target.value })}
            className="form-input"
            style={{
              paddingLeft: 42,
              paddingRight: q ? 40 : 14,
              height: 44,
              background: 'var(--surface)',
              fontSize: '14px',
            }}
          />
          {q && (
            <button
              type="button"
              onClick={() => patchParams({ q: '' })}
              aria-label="Bersihkan pencarian"
              className="search-clear-btn"
            >
              <XIcon size={16} />
            </button>
          )}
        </div>
      </div>

      <SearchFilterBar
        categories={cats}
        categoryId={categoryId}
        sort={sort}
        minPrice={minPrice}
        maxPrice={maxPrice}
        rawMinPrice={rawMinPrice}
        rawMaxPrice={rawMaxPrice}
        showPanel={showFiltersPanel}
        onPatchParams={patchParams}
        onResetFilters={resetFilters}
      />

      {error && (
        <Alert variant="danger">
          <span>{error}</span>
        </Alert>
      )}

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
          actionLabel={hasActiveFilters ? 'Bersihkan Semua Filter' : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="grid-products">
            {prods.map((p) => (
              <ProductCard key={p.id} p={p} storeName={storeMap[p.store_id]} />
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={maxPage}
            onPageChange={(nextPage) => patchParams({ page: String(nextPage) })}
          />
        </>
      )}
    </div>
  );
}
