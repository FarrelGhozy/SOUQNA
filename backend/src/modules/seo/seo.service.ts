import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { catalogRepository } from '../catalog/catalog.repository.js';
import { catalogService } from '../catalog/catalog.service.js';
import {
  formatRupiahPlain,
  normalizeSeoPath,
  renderSeoHtml,
  renderSitemapXml,
  resolveAbsoluteImageUrl,
  resolveSiteUrl,
  truncateDescription,
  type SeoPageMeta,
  type SitemapEntry,
} from './seo.helpers.js';

const DEFAULT_TITLE = 'SOUQNA — Pasar Kita UNIDA Gontor';
const DEFAULT_DESCRIPTION =
  'Pasar Digital Civitas Akademika Universitas Darussalam Gontor. Belanja mudah, transparan, pembayaran COD di lingkungan kampus.';
const SITEMAP_CACHE_TTL_MS = 60_000;

const PRIVATE_PREFIXES = [
  '/login',
  '/register',
  '/reset-password',
  '/cart',
  '/checkout',
  '/orders',
  '/wishlist',
  '/chat',
  '/me',
  '/become-merchant',
  '/merchant',
  '/admin',
];

function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function getSiteConfig() {
  const siteUrl = resolveSiteUrl(env.SITE_URL);
  return {
    siteUrl,
    defaultOgImage: `${siteUrl}/og-default.jpg`,
  };
}

function buildDefaultMeta(
  siteUrl: string,
  defaultOgImage: string,
  overrides?: Partial<SeoPageMeta>
): SeoPageMeta {
  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: `${siteUrl}/`,
    robots: 'index, follow',
    ogType: 'website',
    siteName: 'SOUQNA',
    image: {
      url: defaultOgImage,
      type: 'image/jpeg',
      width: 1200,
      height: 630,
      alt: 'SOUQNA — Pasar Digital Kampus UNIDA Gontor',
    },
    heading: DEFAULT_TITLE,
    bodyText: DEFAULT_DESCRIPTION,
    ...overrides,
  };
}

function safeDecodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment).trim();
  } catch {
    return '';
  }
}

export class SeoService {
  private sitemapCache: { xml: string; expiresAt: number } | null = null;

  async renderByPath(rawPath: string | undefined): Promise<{ status: number; html: string; cacheControl: string }> {
    const { siteUrl, defaultOgImage } = getSiteConfig();
    const { pathname, searchParams } = normalizeSeoPath(rawPath);

    if (pathname === '/') {
      const meta = buildDefaultMeta(siteUrl, defaultOgImage, {
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              name: 'SOUQNA',
              url: `${siteUrl}/`,
              logo: `${siteUrl}/images/logo-512.png`,
            },
            {
              '@type': 'WebSite',
              name: DEFAULT_TITLE,
              url: `${siteUrl}/`,
              potentialAction: {
                '@type': 'SearchAction',
                target: `${siteUrl}/search?q={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            },
          ],
        },
      });
      return {
        status: 200,
        html: renderSeoHtml(meta),
        cacheControl: 'public, max-age=300',
      };
    }

    if (pathname === '/search' || pathname === '/categories') {
      const q = (searchParams.get('q') || '').trim().slice(0, 80);
      const categoryId = (searchParams.get('categoryId') || '').trim();
      const pageNum = Number(searchParams.get('page') || '1');
      const hasDeepFilter =
        Boolean(searchParams.get('minPrice')) ||
        Boolean(searchParams.get('maxPrice')) ||
        (Number.isFinite(pageNum) && pageNum > 1);

      let categoryName = '';
      if (categoryId) {
        const categories = await catalogService.getCategories();
        const found = categories.find((c) => c.id === categoryId || c.slug === categoryId);
        if (found) categoryName = found.name;
      }

      const title = q
        ? `Cari "${q}" | SOUQNA`
        : categoryName
          ? `${categoryName} | SOUQNA`
          : 'Jelajahi Katalog Produk Kampus | SOUQNA';
      const description = q
        ? `Temukan produk "${q}" dari toko civitas UNIDA Gontor dengan pembayaran COD kampus.`
        : categoryName
          ? `Produk kategori ${categoryName} dari gerai civitas UNIDA Gontor. Pembayaran COD di kampus.`
          : 'Telusuri makanan, buku kuliah, kebutuhan asrama, dan jasa kampus UNIDA Gontor. Bayar COD di tempat.';

      const canonical = `${siteUrl}/search`;
      const meta = buildDefaultMeta(siteUrl, defaultOgImage, {
        title,
        description: truncateDescription(description),
        canonicalUrl: canonical,
        robots: hasDeepFilter ? 'noindex, follow' : 'index, follow',
        heading: title,
        bodyText: description,
      });

      return {
        status: 200,
        html: renderSeoHtml(meta),
        cacheControl: 'public, max-age=120',
      };
    }

    if (pathname.startsWith('/products/')) {
      const rawId = safeDecodeSegment(pathname.slice('/products/'.length).split('/')[0] ?? '');
      if (!rawId) {
        return this.renderNotFound(siteUrl, defaultOgImage, 'Produk Tidak Ditemukan | SOUQNA');
      }
      return this.renderProduct(rawId, siteUrl, defaultOgImage);
    }

    if (pathname.startsWith('/stores/')) {
      const rawId = safeDecodeSegment(pathname.slice('/stores/'.length).split('/')[0] ?? '');
      if (!rawId) {
        return this.renderNotFound(siteUrl, defaultOgImage, 'Toko Tidak Ditemukan | SOUQNA');
      }
      return this.renderStore(rawId, siteUrl, defaultOgImage);
    }

    if (isPrivatePath(pathname)) {
      const meta = buildDefaultMeta(siteUrl, defaultOgImage, {
        canonicalUrl: `${siteUrl}${pathname}`,
        robots: 'noindex, nofollow',
      });
      return {
        status: 200,
        html: renderSeoHtml(meta),
        cacheControl: 'no-store',
      };
    }

    return this.renderNotFound(siteUrl, defaultOgImage, 'Halaman Tidak Ditemukan | SOUQNA');
  }

  private async renderProduct(idOrSlug: string, siteUrl: string, defaultOgImage: string) {
    let product: Awaited<ReturnType<typeof catalogService.getProductById>>;
    try {
      product = await catalogService.getProductById(idOrSlug);
    } catch (err) {
      if (err instanceof AppError && err.statusCode === 404) {
        return this.renderNotFound(siteUrl, defaultOgImage, 'Produk Tidak Ditemukan | SOUQNA');
      }
      throw err;
    }

    const canonicalUrl = `${siteUrl}/products/${encodeURIComponent(product.id)}`;
    const priceLabel =
      product.min_price === product.max_price
        ? formatRupiahPlain(product.min_price)
        : `Mulai ${formatRupiahPlain(product.min_price)}`;
    const title = `${product.name} — ${priceLabel} | SOUQNA`;
    const descBase = [
      priceLabel,
      product.store.name,
      product.description || 'Pesan langsung via COD di kampus UNIDA Gontor.',
    ].join(' · ');
    const description = truncateDescription(descBase, 160);
    const resolvedImg = resolveAbsoluteImageUrl(product.image_url, siteUrl, defaultOgImage);
    const inStock = product.total_stock > 0;
    const isFallbackImage = resolvedImg.url === defaultOgImage;

    const offer: Record<string, unknown> =
      product.min_price === product.max_price
        ? {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: 'IDR',
            price: product.min_price,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Store',
              name: product.store.name,
            },
          }
        : {
            '@type': 'AggregateOffer',
            url: canonicalUrl,
            priceCurrency: 'IDR',
            lowPrice: product.min_price,
            highPrice: product.max_price,
            offerCount: product.variants.length,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          };

    const productSchema: Record<string, unknown> = {
      '@type': 'Product',
      name: product.name,
      description,
      image: [resolvedImg.url],
      category: product.category.name,
      url: canonicalUrl,
      offers: offer,
    };

    if (product.review_count > 0) {
      productSchema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.review_count,
      };
    }

    const meta: SeoPageMeta = {
      title,
      description,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'product',
      siteName: 'SOUQNA',
      image: {
        url: resolvedImg.url,
        type: resolvedImg.type,
        width: isFallbackImage ? 1200 : undefined,
        height: isFallbackImage ? 630 : undefined,
        alt: `${product.name} — ${product.store.name}`,
      },
      priceAmount: product.min_price,
      priceCurrency: 'IDR',
      availability: inStock ? 'in stock' : 'out of stock',
      heading: product.name,
      bodyText: `${priceLabel} — ${product.store.name}. ${truncateDescription(product.description, 280)}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          productSchema,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Beranda', item: `${siteUrl}/` },
              { '@type': 'ListItem', position: 2, name: 'Katalog', item: `${siteUrl}/search` },
              { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
            ],
          },
        ],
      },
    };

    return {
      status: 200,
      html: renderSeoHtml(meta),
      cacheControl: 'public, max-age=60, s-maxage=300',
    };
  }

  private async renderStore(idOrSlug: string, siteUrl: string, defaultOgImage: string) {
    let store: Awaited<ReturnType<typeof catalogService.getStoreById>>;
    try {
      store = await catalogService.getStoreById(idOrSlug);
    } catch (err) {
      if (err instanceof AppError && err.statusCode === 404) {
        return this.renderNotFound(siteUrl, defaultOgImage, 'Toko Tidak Ditemukan | SOUQNA');
      }
      throw err;
    }

    const canonicalUrl = `${siteUrl}/stores/${encodeURIComponent(store.id)}`;
    const deliveryText = store.delivery_available
      ? store.delivery_fee === 0
        ? 'Gratis antar kampus'
        : `Tersedia antar ${formatRupiahPlain(store.delivery_fee)}`
      : 'Ambil di tempat';
    const title = `${store.name} — Toko Kampus | SOUQNA`;
    const descBase = [
      `${store.product_count} produk`,
      store.pickup_location,
      deliveryText,
      store.description,
    ]
      .filter(Boolean)
      .join(' · ');
    const description = truncateDescription(descBase, 160);
    const resolvedImg = resolveAbsoluteImageUrl(store.logo_url, siteUrl, defaultOgImage);
    const isFallbackImage = resolvedImg.url === defaultOgImage;

    const meta: SeoPageMeta = {
      title,
      description,
      canonicalUrl,
      robots: 'index, follow',
      ogType: 'website',
      siteName: 'SOUQNA',
      image: {
        url: resolvedImg.url,
        type: resolvedImg.type,
        width: isFallbackImage ? 1200 : undefined,
        height: isFallbackImage ? 630 : undefined,
        alt: `Logo ${store.name}`,
      },
      heading: store.name,
      bodyText: truncateDescription(descBase, 280),
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Store',
            name: store.name,
            description,
            url: canonicalUrl,
            image: resolvedImg.url,
            address: {
              '@type': 'PostalAddress',
              streetAddress: store.pickup_location,
              addressCountry: 'ID',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Beranda', item: `${siteUrl}/` },
              { '@type': 'ListItem', position: 2, name: store.name, item: canonicalUrl },
            ],
          },
        ],
      },
    };

    return {
      status: 200,
      html: renderSeoHtml(meta),
      cacheControl: 'public, max-age=60, s-maxage=300',
    };
  }

  private renderNotFound(siteUrl: string, defaultOgImage: string, title: string) {
    const meta = buildDefaultMeta(siteUrl, defaultOgImage, {
      title,
      description: 'Halaman yang Anda cari tidak ditemukan atau sudah tidak tersedia di SOUQNA.',
      canonicalUrl: `${siteUrl}/`,
      robots: 'noindex, nofollow',
      heading: title,
      bodyText: 'Halaman yang Anda cari tidak ditemukan atau sudah tidak tersedia.',
    });
    return {
      status: 404,
      html: renderSeoHtml(meta),
      cacheControl: 'no-store',
    };
  }

  async getSitemapXml(): Promise<string> {
    const now = Date.now();
    if (this.sitemapCache && this.sitemapCache.expiresAt > now) {
      return this.sitemapCache.xml;
    }

    const { siteUrl } = getSiteConfig();
    const [products, stores] = await Promise.all([
      catalogRepository.findPublishedProductsForSitemap(),
      catalogRepository.findActiveStoresForSitemap(),
    ]);

    const entries: SitemapEntry[] = [
      { loc: `${siteUrl}/`, changefreq: 'daily', priority: '1.0' },
      { loc: `${siteUrl}/search`, changefreq: 'daily', priority: '0.8' },
      ...products.map((p): SitemapEntry => ({
        loc: `${siteUrl}/products/${encodeURIComponent(p.id)}`,
        lastmod: p.updatedAt.toISOString().slice(0, 10),
        changefreq: 'daily',
        priority: '0.9',
      })),
      ...stores.map((s): SitemapEntry => ({
        loc: `${siteUrl}/stores/${encodeURIComponent(s.id)}`,
        lastmod: s.updatedAt.toISOString().slice(0, 10),
        changefreq: 'weekly',
        priority: '0.7',
      })),
    ];

    const xml = renderSitemapXml(entries);
    this.sitemapCache = { xml, expiresAt: now + SITEMAP_CACHE_TTL_MS };
    return xml;
  }
}

export const seoService = new SeoService();
