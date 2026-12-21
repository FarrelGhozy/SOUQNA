import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { SafeImage } from '../../../components/common/SafeImage.js';
import { CheckIcon, HeartIcon, PlusIcon, StarIcon, StoreIcon } from '../../../components/ui/Icons.js';
import { useAuthStore } from '../../../stores/useAuthStore.js';
import { useCartStore } from '../../../stores/useCartStore.js';
import { useToast } from '../../../stores/useUIStore.js';
import { useWishlistStore } from '../../../stores/useWishlistStore.js';
import type { Product } from '../../../types/index.js';
import { formatIDR } from '../../../utils/format.js';
import { isProductOutOfStock, productMinPrice } from '../../../utils/pricing.js';

export interface ProductCardProps {
  p: Product;
  storeName?: string;
  onWishlistChange?: (productId: string, isWishlisted: boolean) => void;
}

export function ProductCard({ p, storeName, onWishlistChange }: ProductCardProps) {
  const user = useAuthStore((s) => s.user);
  const addItem = useCartStore((s) => s.addItem);
  const isWishlisted = useWishlistStore((s) => Boolean(s.productIds[p.id]));
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);
  const toast = useToast();

  const [addingCart, setAddingCart] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const habis = isProductOutOfStock(p);
  const minPrice = productMinPrice(p);

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast.info('Silakan masuk akun terlebih dahulu untuk menyimpan wishlist.');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }

    try {
      const { added } = await toggleWishlist(p.id);
      if (added) {
        toast.success(`${p.name} ditambahkan ke wishlist.`);
      } else {
        toast.info(`${p.name} dihapus dari wishlist.`);
      }
      onWishlistChange?.(p.id, added);
    } catch {
      toast.error('Gagal memperbarui wishlist.');
    }
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (habis) return;

    if (p.variants.length > 1) {
      navigate(`/products/${p.id}`);
      return;
    }

    const targetVariant = p.variants[0];
    if (!targetVariant || targetVariant.stock_quantity <= 0) {
      navigate(`/products/${p.id}`);
      return;
    }

    try {
      setAddingCart(true);
      await addItem(targetVariant.id, 1);
      setAddedSuccess(true);
      toast.success(`${p.name} berhasil ditambahkan ke keranjang.`);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
      addedTimerRef.current = setTimeout(() => setAddedSuccess(false), 2000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menambahkan ke keranjang.');
    } finally {
      setAddingCart(false);
    }
  };

  const reviewCount = p.review_count ?? 0;
  const ratingValue = p.rating ?? 0;

  return (
    <article className={`card card-hover product-card${habis ? ' is-out-of-stock' : ''}`}>
      <Link to={`/products/${p.id}`} className="product-card-img-wrap">
        <SafeImage
          key={p.image_url}
          src={p.image_url}
          alt={p.name}
          className="product-img"
          loading="lazy"
        />

        <div className="product-card-badges">
          {habis ? (
            <span className="badge-photo-danger">Stok habis</span>
          ) : (
            <>
              <span className="badge-cod">COD</span>
              {p.variants.length > 1 && (
                <span className="badge-variant-count">{p.variants.length} Varian</span>
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleWishlist}
          className={`product-card-wishlist${isWishlisted ? ' is-active' : ''}`}
          aria-label={isWishlisted ? `Hapus ${p.name} dari wishlist` : `Simpan ${p.name} ke wishlist`}
        >
          <HeartIcon size={16} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
      </Link>

      <div className="product-card-body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4, minHeight: 16 }}>
          {reviewCount > 0 ? (
            <>
              <StarIcon size={13} fill="var(--unida-gold)" color="var(--unida-gold)" />
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--unida-navy)' }}>
                {ratingValue.toFixed(1)}
              </span>
              <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                ({reviewCount})
              </span>
            </>
          ) : (
            <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Belum ada ulasan</span>
          )}
        </div>

        <Link to={`/products/${p.id}`} className="product-card-title">
          {p.name}
        </Link>

        <Link
          to={`/stores/${p.store_id}`}
          aria-label={`Toko ${storeName ?? '-'}`}
          className="product-card-store"
        >
          <StoreIcon size={13} />
          <span>{storeName ?? '-'}</span>
        </Link>

        <div className="product-card-footer">
          <div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1 }}>Mulai dari</div>
            <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--unida-navy)', marginTop: 2 }}>
              {formatIDR(minPrice)}
            </div>
          </div>

          {!habis && (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={addingCart}
              className={`product-card-quickadd${addedSuccess ? ' is-added' : ''}`}
              aria-label={
                p.variants.length > 1
                  ? `Pilih varian ${p.name}`
                  : `Tambah ${p.name} ke keranjang`
              }
            >
              {addedSuccess ? <CheckIcon size={16} /> : <PlusIcon size={16} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
