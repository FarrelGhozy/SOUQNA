import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { formatIDR } from '../lib/format.js';
import { isProductOutOfStock, productMinPrice, api } from '../lib/api-client.js';
import { currentSession } from '../lib/mock-auth.js';
import type { Product } from '../types/index.js';
import { Badge } from './ui/Badge.js';
import { StoreIcon, HeartIcon, PlusIcon, StarIcon, CheckIcon } from './ui/Icons.js';
import { useToast } from './ui/ToastContext.js';

export interface ProductCardProps {
  p: Product;
  storeName?: string;
  onWishlistChange?: (productId: string, isWishlisted: boolean) => void;
}

// Kartu produk profesional UNIDA Gontor — harga dari helper, gambar fallback onError.
// Mendukung wishlist toggle instan, badge status, ulasan bintang, dan quick add-to-cart (+).
export function ProductCard({ p, storeName, onWishlistChange }: ProductCardProps) {
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [addingCart, setAddingCart] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  const location = useLocation();

  const habis = isProductOutOfStock(p);
  const minPrice = productMinPrice(p);
  const session = currentSession();

  // Cek status wishlist awal jika sudah login
  useEffect(() => {
    if (session) {
      let isMounted = true;
      api.isWishlisted(p.id).then((w) => {
        if (isMounted) setIsWishlisted(w);
      }).catch(() => {});
      return () => { isMounted = false; };
    }
  }, [p.id, session]);

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!session) {
      toast.info('Silakan masuk akun terlebih dahulu untuk menyimpan wishlist.');
      nav('/login', { state: { from: location.pathname + location.search } });
      return;
    }

    try {
      if (isWishlisted) {
        await api.removeFromWishlist(p.id);
        setIsWishlisted(false);
        toast.info(`${p.name} dihapus dari wishlist.`);
        onWishlistChange?.(p.id, false);
      } else {
        await api.addToWishlist(p.id);
        setIsWishlisted(true);
        toast.success(`${p.name} ditambahkan ke wishlist.`);
        onWishlistChange?.(p.id, true);
      }
    } catch {
      toast.error('Gagal memperbarui wishlist.');
    }
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (habis) return;

    // Jika memiliki lebih dari 1 varian, arahkan ke detail agar pembeli memilih varian spesifik
    if (p.variants.length > 1) {
      nav(`/products/${p.id}`);
      return;
    }

    const targetVariant = p.variants[0];
    if (!targetVariant || targetVariant.stock_quantity <= 0) {
      nav(`/products/${p.id}`);
      return;
    }

    try {
      setAddingCart(true);
      await api.addToCart(targetVariant.id, 1);
      setAddedSuccess(true);
      toast.success(`${p.name} berhasil ditambahkan ke keranjang.`);
      setTimeout(() => setAddedSuccess(false), 2000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menambahkan ke keranjang.');
    } finally {
      setAddingCart(false);
    }
  };

  // Mock deterministic rating for high-fidelity presentation
  const mockRating = (4.7 + ((p.id.charCodeAt(p.id.length - 1) % 4) / 10)).toFixed(1);
  const mockReviewCount = 8 + (p.id.charCodeAt(0) % 25);

  return (
    <div
      className="card card-hover"
      style={{
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        opacity: habis ? 0.88 : 1,
        borderRadius: 'var(--radius-md)',
        background: 'var(--surface)',
      }}
    >
      {/* Product Image Frame */}
      <Link
        to={`/products/${p.id}`}
        style={{
          display: 'block',
          position: 'relative',
          aspectRatio: '1 / 1',
          overflow: 'hidden',
          background: 'var(--surface-muted)',
        }}
      >
        <img
          src={p.image_url}
          alt={p.name}
          className="product-img"
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transition: 'transform var(--transition-normal)',
          }}
          onError={(e) => {
            (e.target as HTMLImageElement).src = '/placeholder.svg';
          }}
        />

        {/* Badges on Top Left */}
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            zIndex: 2,
          }}
        >
          {habis ? (
            <Badge variant="danger">Stok habis</Badge>
          ) : (
            <>
              <span
                style={{
                  background: 'rgba(11, 42, 74, 0.9)',
                  color: 'var(--unida-gold)',
                  fontSize: '10px',
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: '4px',
                  letterSpacing: '0.05em',
                  backdropFilter: 'blur(4px)',
                  display: 'inline-block',
                }}
              >
                COD
              </span>
              {p.variants.length > 1 && (
                <span
                  style={{
                    background: 'rgba(30, 96, 145, 0.9)',
                    color: 'var(--surface)',
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '4px',
                    backdropFilter: 'blur(4px)',
                    display: 'inline-block',
                  }}
                >
                  {p.variants.length} Varian
                </span>
              )}
            </>
          )}
        </div>

        {/* Wishlist Heart Button on Top Right */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={isWishlisted ? `Hapus ${p.name} dari wishlist` : `Simpan ${p.name} ke wishlist`}
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.9)',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 2,
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)',
            transition: 'all var(--transition-fast)',
            color: isWishlisted ? 'var(--danger)' : 'var(--muted)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          <HeartIcon size={16} fill={isWishlisted ? 'var(--danger)' : 'none'} />
        </button>
      </Link>

      {/* Product Content Body */}
      <div style={{ padding: 'var(--space-3)', display: 'flex', flexDirection: 'column', flex: 1 }}>
        {/* Rating and Reviews Meta */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
          <StarIcon size={13} fill="var(--unida-gold)" color="var(--unida-gold)" />
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--unida-navy)' }}>
            {mockRating}
          </span>
          <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
            ({mockReviewCount})
          </span>
        </div>

        {/* Product Title */}
        <Link
          to={`/products/${p.id}`}
          style={{
            color: 'var(--unida-text)',
            fontWeight: 600,
            fontSize: 'var(--font-size-small)',
            lineHeight: 1.35,
            marginBottom: 'var(--space-1)',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            minHeight: '2.7em',
            textDecoration: 'none',
          }}
        >
          {p.name}
        </Link>

        {/* Store Link */}
        <Link
          to={`/stores/${p.store_id}`}
          aria-label={`Toko ${storeName ?? '-'}`}
          style={{
            color: 'var(--muted)',
            fontSize: '12px',
            textDecoration: 'none',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            marginTop: 2,
            transition: 'color var(--transition-fast)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--unida-blue)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--muted)')}
        >
          <StoreIcon size={13} />
          <span>{storeName ?? '-'}</span>
        </Link>

        {/* Price & Quick Add Button */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: 'var(--space-3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1 }}>Mulai dari</div>
            <div
              style={{
                fontSize: '15px',
                fontWeight: 800,
                color: 'var(--unida-navy)',
                marginTop: 2,
              }}
            >
              {formatIDR(minPrice)}
            </div>
          </div>

          {!habis && (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={addingCart}
              aria-label={
                p.variants.length > 1
                  ? `Pilih varian ${p.name}`
                  : `Tambah ${p.name} ke keranjang`
              }
              style={{
                width: 32,
                height: 32,
                borderRadius: 'var(--radius-sm)',
                background: addedSuccess
                  ? 'var(--success)'
                  : 'var(--unida-blue)',
                border: 'none',
                color: 'var(--surface)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: addingCart ? 'wait' : 'pointer',
                transition: 'background var(--transition-fast), transform var(--transition-fast)',
                flexShrink: 0,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--unida-blue-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = addedSuccess ? 'var(--success)' : 'var(--unida-blue)')}
            >
              {addedSuccess ? <CheckIcon size={16} /> : <PlusIcon size={16} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
