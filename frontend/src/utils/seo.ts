export interface SeoMetaInput {
  title: string;
  description: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: 'website' | 'product';
  imageUrl?: string | null;
  imageAlt?: string;
  priceAmount?: number;
  availability?: 'in stock' | 'out of stock';
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_SITE_URL = 'https://souqna.utc.web.id';
export const DEFAULT_SEO_TITLE = 'SOUQNA — Pasar Kita UNIDA Gontor';
export const DEFAULT_SEO_DESCRIPTION =
  'Pasar Digital Civitas Akademika Universitas Darussalam Gontor. Belanja mudah, transparan, pembayaran COD di lingkungan kampus.';

export function resolveFrontendSiteUrl(raw?: string): string {
  const envUrl =
    raw ??
    (typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_SITE_URL as string | undefined)
      : undefined);
  const candidate = (envUrl || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    }
  } catch {
    return DEFAULT_SITE_URL;
  }
  return DEFAULT_SITE_URL;
}

export function truncateSeoText(text: string | null | undefined, maxLen = 160): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[.,;:\s-]+$/, '')}…`;
}

export function resolveSeoImageUrl(
  rawUrl: string | null | undefined,
  siteUrl: string = resolveFrontendSiteUrl()
): { url: string; type?: string } {
  const fallback = `${siteUrl}/og-default.jpg`;
  const value = (rawUrl || '').trim();
  if (!value) return { url: fallback, type: 'image/jpeg' };

  let candidate = '';
  if (value.startsWith('/') && !value.startsWith('//')) {
    candidate = `${siteUrl}${value}`;
  } else {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { url: fallback, type: 'image/jpeg' };
      }
      candidate = parsed.toString();
    } catch {
      return { url: fallback, type: 'image/jpeg' };
    }
  }

  const cleanPath = candidate.split('?')[0]?.split('#')[0]?.toLowerCase() ?? '';
  if (cleanPath.endsWith('.svg')) {
    return { url: fallback, type: 'image/jpeg' };
  }

  let type: string | undefined;
  if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) type = 'image/jpeg';
  else if (cleanPath.endsWith('.png')) type = 'image/png';
  else if (cleanPath.endsWith('.webp')) type = 'image/webp';

  return { url: candidate, type };
}

export function buildCanonicalUrl(path = '/', siteUrl: string = resolveFrontendSiteUrl()): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${siteUrl}${normalized}`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string): void {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | null | undefined): void {
  const id = 'souqna-jsonld';
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  const script = existing instanceof HTMLScriptElement ? existing : document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMeta(input: SeoMetaInput): void {
  if (typeof document === 'undefined') return;

  const siteUrl = resolveFrontendSiteUrl();
  const title = input.title.trim() || DEFAULT_SEO_TITLE;
  const description = truncateSeoText(input.description, 160) || DEFAULT_SEO_DESCRIPTION;
  const canonicalUrl = buildCanonicalUrl(input.canonicalPath ?? '/', siteUrl);
  const robots = input.robots ?? 'index, follow';
  const ogType = input.ogType ?? 'website';
  const resolvedImage = resolveSeoImageUrl(input.imageUrl, siteUrl);
  const imageAlt = input.imageAlt || title;

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:locale', 'id_ID');
  upsertMeta('property', 'og:site_name', 'SOUQNA');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', resolvedImage.url);
  upsertMeta('property', 'og:image:alt', imageAlt);
  if (resolvedImage.type) {
    upsertMeta('property', 'og:image:type', resolvedImage.type);
  } else {
    removeMeta('property', 'og:image:type');
  }

  if (resolvedImage.url === `${siteUrl}/og-default.jpg`) {
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
  } else {
    removeMeta('property', 'og:image:width');
    removeMeta('property', 'og:image:height');
  }

  if (ogType === 'product' && input.priceAmount !== undefined) {
    upsertMeta('property', 'product:price:amount', String(Math.round(input.priceAmount)));
    upsertMeta('property', 'product:price:currency', 'IDR');
    if (input.availability) {
      upsertMeta('property', 'product:availability', input.availability);
    } else {
      removeMeta('property', 'product:availability');
    }
  } else {
    removeMeta('property', 'product:price:amount');
    removeMeta('property', 'product:price:currency');
    removeMeta('property', 'product:availability');
  }

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', resolvedImage.url);
  upsertMeta('name', 'twitter:image:alt', imageAlt);

  upsertJsonLd(input.jsonLd ?? null);
}

export function applyDefaultSeoMeta(): void {
  const siteUrl = resolveFrontendSiteUrl();
  applySeoMeta({
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    canonicalPath: '/',
    robots: 'index, follow',
    ogType: 'website',
    imageAlt: 'SOUQNA — Pasar Digital Kampus UNIDA Gontor',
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
          name: DEFAULT_SEO_TITLE,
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
}

export function applyNoIndexMeta(title: string, path: string): void {
  applySeoMeta({
    title,
    description: DEFAULT_SEO_DESCRIPTION,
    canonicalPath: path,
    robots: 'noindex, nofollow',
    jsonLd: null,
  });
}

export type ShareLinkResult = 'shared' | 'copied' | 'cancelled' | 'error';

export async function shareLink(
  payload: { title: string; text: string; url: string },
  nav: Pick<Navigator, 'share' | 'clipboard'> | undefined =
    typeof navigator !== 'undefined' ? navigator : undefined
): Promise<ShareLinkResult> {
  if (!nav) return 'error';

  if (typeof nav.share === 'function') {
    try {
      await nav.share(payload);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      if (err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (nav.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(payload.url);
      return 'copied';
    } catch {
      return 'error';
    }
  }

  return 'error';
}
