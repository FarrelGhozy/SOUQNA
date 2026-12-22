import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { SafeImage } from '../../components/common/SafeImage.js';
import { Alert } from '../../components/ui/Alert.js';
import { Avatar } from '../../components/ui/Avatar.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { ChatIcon, HeartIcon, ShareIcon, StarIcon } from '../../components/ui/Icons.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import {
  ProductReviewsSection,
  ProductVariantSelector,
} from '../../features/catalog/components/index.js';
import { catalogService } from '../../services/catalog.service.js';
import { reviewsService } from '../../services/reviews.service.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useCartStore } from '../../stores/useCartStore.js';
import { useChatStore } from '../../stores/useChatStore.js';
import { useToast } from '../../stores/useUIStore.js';
import { useWishlistStore } from '../../stores/useWishlistStore.js';
import type { Product, Review, Store } from '../../types/index.js';
import { formatDateWIB, formatIDR } from '../../utils/format.js';
import {
  applyNoIndexMeta,
  applySeoMeta,
  buildCanonicalUrl,
  resolveSeoImageUrl,
  shareLink,
} from '../../utils/seo.js';

export function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const user = useAuthStore((s) => s.user);
  const addItem = useCartStore((s) => s.addItem);
  const openChat = useChatStore((s) => s.openChat);
  const wished = useWishlistStore((s) => Boolean(productId && s.productIds[productId]));
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);

  const [p, setP] = useState<Product | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sel, setSel] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    let active = true;

    void (async () => {
      try {
        const prod = await catalogService.getProduct(productId);
        if (!active) return;
        if (!prod) {
          setError('Produk tidak ditemukan atau telah dihapus.');
          setP(null);
          return;
        }
        setP(prod);
        setError(null);
        setSel(0);
        setQuantity(1);
        const [s, r] = await Promise.all([
          catalogService.getStore(prod.store_id),
          reviewsService.getReviews(prod.id),
        ]);
        if (!active) return;
        setStore(s);
        setReviews(r);
      } catch {
        if (active) setError('Gagal memuat informasi produk. Coba lagi.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    if (loading) return;
    if (error || !p) {
      applyNoIndexMeta('Produk Tidak Ditemukan | SOUQNA', location.pathname);
      return;
    }

    const prices = p.variants.map((item) => item.price).filter((n) => Number.isFinite(n));
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    const inStock = p.variants.some((item) => item.stock_quantity > 0);
    const priceLabel = minPrice === maxPrice ? formatIDR(minPrice) : `Mulai ${formatIDR(minPrice)}`;
    const canonicalPath = `/products/${encodeURIComponent(p.id)}`;
    const canonicalUrl = buildCanonicalUrl(canonicalPath);
    const resolvedImage = resolveSeoImageUrl(p.image_url);
    const avg =
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : 0;
    const description = [
      priceLabel,
      store?.name,
      p.description || 'Pesan langsung via COD di kampus UNIDA Gontor.',
    ]
      .filter(Boolean)
      .join(' · ');

    const productSchema: Record<string, unknown> = {
      '@type': 'Product',
      name: p.name,
      description,
      image: [resolvedImage.url],
      url: canonicalUrl,
      offers:
        minPrice === maxPrice
          ? {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: 'IDR',
              price: minPrice,
              availability: inStock
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              seller: store ? { '@type': 'Store', name: store.name } : undefined,
            }
          : {
              '@type': 'AggregateOffer',
              url: canonicalUrl,
              priceCurrency: 'IDR',
              lowPrice: minPrice,
              highPrice: maxPrice,
              offerCount: p.variants.length,
              availability: inStock
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            },
    };

    if (reviews.length > 0) {
      productSchema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avg,
        reviewCount: reviews.length,
      };
    }

    applySeoMeta({
      title: `${p.name} — ${priceLabel} | SOUQNA`,
      description,
      canonicalPath,
      robots: p.status === 'published' && store?.status === 'active' ? 'index, follow' : 'noindex, nofollow',
      ogType: 'product',
      imageUrl: p.image_url,
      imageAlt: store ? `${p.name} — ${store.name}` : p.name,
      priceAmount: minPrice,
      availability: inStock ? 'in stock' : 'out of stock',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          productSchema,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Beranda', item: buildCanonicalUrl('/') },
              { '@type': 'ListItem', position: 2, name: 'Katalog', item: buildCanonicalUrl('/search') },
              { '@type': 'ListItem', position: 3, name: p.name, item: canonicalUrl },
            ],
          },
        ],
      },
    });
  }, [loading, error, p, store, reviews, location.pathname]);

  if (loading) {
    return (
      <div className="product-detail-grid">
        <Skeleton height={380} borderRadius="var(--radius-lg)" />
        <div>
          <Skeleton height={24} width="30%" style={{ marginBottom: 16 }} />
          <Skeleton height={36} width="80%" style={{ marginBottom: 16 }} />
          <Skeleton height={32} width="40%" style={{ marginBottom: 24 }} />
          <Skeleton height={100} style={{ marginBottom: 24 }} />
          <Skeleton height={48} width="60%" />
        </div>
      </div>
    );
  }

  if (error || !p) {
    return (
      <div style={{ padding: 'var(--space-8) 0' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span>{error || 'Produk tidak ditemukan.'}</span>
            <Link to="/search">
              <Button variant="secondary" size="sm">Kembali ke Pencarian</Button>
            </Link>
          </div>
        </Alert>
      </div>
    );
  }

  const v = p.variants[sel];
  const habis = p.variants.every((x) => x.stock_quantity === 0);
  const hidden = p.status !== 'published';
  const storeOff = !store || store.status !== 'active';
  const variantHabis = !v || v.stock_quantity === 0;
  const blocked = habis || hidden || storeOff || variantHabis;
  const isOwner = Boolean(
    user &&
      store &&
      ((store.owner_id && store.owner_id === user.id) ||
        (user.hasStore && user.store_id === store.id))
  );

  const handleAddToCart = async (directCheckout = false) => {
    if (!v) return;
    try {
      setAddingToCart(true);
      await addItem(v.id, quantity);
      toast.success(`${p.name} (${v.label}) berhasil ditambahkan ke keranjang.`);
      if (directCheckout) {
        if (!user) {
          navigate('/login', { state: { from: '/checkout' } });
        } else {
          navigate('/checkout');
        }
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menambahkan ke keranjang.');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      toast.info('Silakan masuk akun terlebih dahulu untuk menyimpan wishlist.');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    try {
      const { added } = await toggleWishlist(p.id);
      if (added) {
        toast.success('Disimpan ke wishlist!');
      } else {
        toast.info('Dihapus dari wishlist.');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memperbarui wishlist.');
    }
  };

  const handleChatStore = async () => {
    if (isOwner) {
      toast.info('Ini adalah toko milikmu sendiri.');
      return;
    }
    try {
      await openChat({ storeId: p.store_id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal membuka obrolan toko.');
    }
  };

  const handleShareProduct = async () => {
    const shareUrl = `${window.location.origin}${location.pathname}`;
    const priceText = v ? ` (${formatIDR(v.price)})` : '';
    const result = await shareLink({
      title: `${p.name} | SOUQNA`,
      text: `Lihat ${p.name}${priceText}${store ? ` di ${store.name}` : ''} — SOUQNA`,
      url: shareUrl,
    });
    if (result === 'copied') {
      toast.success('Tautan produk berhasil disalin.');
    } else if (result === 'error') {
      toast.error('Gagal menyalin tautan produk.');
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  return (
    <div className="page-stack-lg">
      <Breadcrumb
        items={[
          { label: 'Beranda', to: '/' },
          { label: 'Katalog', to: '/search' },
          { label: p.name },
        ]}
      />

      <div className="product-detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="card product-detail-media">
            <SafeImage
              key={p.image_url}
              src={p.image_url}
              alt={p.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
            {habis && (
              <div style={{ position: 'absolute', top: 16, left: 16 }}>
                <span className="badge-photo-danger">Stok Habis</span>
              </div>
            )}
          </div>

          {store && (
            <div className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar
                    key={store.logo_url || store.id}
                    src={store.logo_url}
                    name={store.name}
                    size={44}
                    className="store-avatar-circle"
                  />
                  <div>
                    <Link
                      to={`/stores/${store.id}`}
                      style={{ fontWeight: 700, fontSize: '15px', color: 'var(--unida-navy)' }}
                    >
                      {store.name}
                    </Link>
                    <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: 2 }}>
                      {store.status === 'active' ? '✓ Toko Aktif' : 'Toko Nonaktif'} · {store.pickup_location}
                    </div>
                  </div>
                </div>
                {isOwner ? (
                  <Link to="/merchant/orders">
                    <Button variant="secondary" size="sm">
                      Ini tokomu - Kelola Pesanan
                    </Button>
                  </Link>
                ) : (
                  <Button variant="secondary" size="sm" onClick={handleChatStore}>
                    <ChatIcon size={16} />
                    <span>Chat Toko</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-2)' }}>
              {storeOff ? (
                <Badge variant="danger">Toko Nonaktif</Badge>
              ) : hidden ? (
                <Badge variant="warning">Produk Diarsipkan</Badge>
              ) : habis ? (
                <Badge variant="danger">Stok Habis</Badge>
              ) : (
                <Badge variant="success">Tersedia</Badge>
              )}
              {avgRating && (
                <span style={{ fontSize: '13px', color: 'var(--warning)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <StarIcon size={14} fill="var(--warning)" />
                  <span>{avgRating} ({reviews.length} ulasan)</span>
                </span>
              )}
            </div>

            <h1 style={{ fontSize: '26px', lineHeight: 1.3, marginBottom: 'var(--space-2)' }}>
              {p.name}
            </h1>

            <div
              style={{
                fontSize: '28px',
                fontWeight: 800,
                color: 'var(--unida-navy)',
                marginBottom: 'var(--space-4)',
              }}
            >
              {v ? formatIDR(v.price) : '-'}
            </div>
          </div>

          {hidden && <Alert variant="warning">Produk ini sedang disembunyikan oleh penjual.</Alert>}
          {storeOff && <Alert variant="danger">Toko penjual saat ini sedang tidak beroperasi.</Alert>}
          {habis && !hidden && !storeOff && (
            <Alert variant="warning">Semua varian produk ini habis terjual.</Alert>
          )}

          <ProductVariantSelector
            variants={p.variants}
            selectedIndex={sel}
            quantity={quantity}
            storeActive={!storeOff}
            productPublished={!hidden}
            onSelectVariant={(idx) => {
              setSel(idx);
              setQuantity(1);
            }}
            onChangeQuantity={setQuantity}
          />

          <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)', flexWrap: 'wrap' }}>
            <Button
              variant="primary"
              size="lg"
              disabled={blocked}
              loading={addingToCart}
              onClick={() => void handleAddToCart(false)}
              style={{ flex: 1, minWidth: 160 }}
            >
              + Keranjang
            </Button>
            <Button
              variant="gold"
              size="lg"
              disabled={blocked}
              onClick={() => void handleAddToCart(true)}
              style={{ minWidth: 140 }}
            >
              Beli Sekarang
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => void handleToggleWishlist()}
              style={{
                color: wished ? 'var(--danger)' : 'var(--unida-navy)',
                borderColor: wished ? 'var(--danger)' : 'var(--border-strong)',
              }}
              title={wished ? 'Hapus dari Wishlist' : 'Simpan ke Wishlist'}
            >
              <HeartIcon size={16} fill={wished ? 'currentColor' : 'none'} />
              <span>{wished ? 'Disimpan' : 'Wishlist'}</span>
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => void handleShareProduct()}
              title="Bagikan tautan produk"
            >
              <ShareIcon size={16} />
              <span>Bagikan</span>
            </Button>
          </div>

          <div className="card" style={{ marginTop: 'var(--space-4)' }}>
            <div className="card-header">
              <h3 style={{ fontSize: '16px', margin: 0 }}>Deskripsi Produk</h3>
            </div>
            <div className="card-body">
              <p style={{ whiteSpace: 'pre-line', lineHeight: 1.6, margin: 0, fontSize: '14px' }}>
                {p.description || 'Tidak ada deskripsi rinci untuk produk ini.'}
              </p>
              <div
                style={{
                  marginTop: 'var(--space-4)',
                  paddingTop: 'var(--space-3)',
                  borderTop: '1px solid var(--border)',
                  fontSize: '12px',
                  color: 'var(--muted)',
                }}
              >
                Dipublikasikan pada {formatDateWIB(p.created_at)} WIB
              </div>
            </div>
          </div>
        </div>
      </div>

      <ProductReviewsSection reviews={reviews} />
    </div>
  );
}
