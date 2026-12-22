export interface SeoImageMeta {
  url: string;
  type?: string;
  width?: number;
  height?: number;
  alt: string;
}

export interface SeoPageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'product';
  siteName?: string;
  image: SeoImageMeta;
  priceAmount?: number;
  priceCurrency?: string;
  availability?: 'in stock' | 'out of stock';
  heading: string;
  bodyText: string;
  jsonLd?: Record<string, unknown>;
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

const DEFAULT_SITE_URL = 'https://souqna.utc.web.id';
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function resolveSiteUrl(raw: string | undefined): string {
  const candidate = (raw || '').trim().replace(/\/+$/, '');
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

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function escapeXml(value: string): string {
  return escapeHtml(value);
}

/** Escape karakter berbahaya agar aman disisipkan ke dalam <script type="application/ld+json">. */
export function escapeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function truncateDescription(text: string | null | undefined, maxLen = 160): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[.,;:\s-]+$/, '')}…`;
}

export function formatRupiahPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp${safe.toLocaleString('id-ID')}`;
}

export function inferImageMimeType(url: string): string | undefined {
  const clean = url.split('?')[0]?.split('#')[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return undefined;
}

export function resolveAbsoluteImageUrl(
  rawUrl: string | null | undefined,
  siteUrl: string,
  fallbackUrl: string
): { url: string; type?: string } {
  const value = (rawUrl || '').trim();
  if (!value) {
    return { url: fallbackUrl, type: 'image/jpeg' };
  }

  let candidate = '';
  if (value.startsWith('/') && !value.startsWith('//')) {
    candidate = `${siteUrl}${value}`;
  } else {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { url: fallbackUrl, type: 'image/jpeg' };
      }
      candidate = parsed.toString();
    } catch {
      return { url: fallbackUrl, type: 'image/jpeg' };
    }
  }

  const cleanPath = candidate.split('?')[0]?.split('#')[0]?.toLowerCase() ?? '';
  // SVG ditolak oleh WhatsApp, Telegram, Facebook, dan X sebagai og:image.
  if (cleanPath.endsWith('.svg')) {
    return { url: fallbackUrl, type: 'image/jpeg' };
  }

  return {
    url: candidate,
    type: inferImageMimeType(candidate),
  };
}

export function normalizeSeoPath(rawPath: string | undefined): {
  pathname: string;
  searchParams: URLSearchParams;
} {
  const input = (rawPath || '/').trim();
  if (!input || input.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input)) {
    return { pathname: '/', searchParams: new URLSearchParams() };
  }
  const safeInput = input.startsWith('/') ? input : `/${input}`;
  if (safeInput.includes('..') || /%2e%2e/i.test(safeInput) || safeInput.includes('\\')) {
    return { pathname: '/', searchParams: new URLSearchParams() };
  }
  try {
    const parsed = new URL(safeInput, 'http://souqna.local');
    const cleanPath = parsed.pathname.replace(/\/{2,}/g, '/');
    const normalized =
      cleanPath.length > 1 && cleanPath.endsWith('/') ? cleanPath.slice(0, -1) : cleanPath;
    return { pathname: normalized || '/', searchParams: parsed.searchParams };
  } catch {
    return { pathname: '/', searchParams: new URLSearchParams() };
  }
}

export function renderSeoHtml(meta: SeoPageMeta): string {
  const siteName = meta.siteName || 'SOUQNA';
  const tags: string[] = [
    `<meta charset="UTF-8" />`,
    `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`,
    `<meta name="theme-color" content="#0B2A4A" />`,
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
    `<meta property="og:locale" content="id_ID" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.image.url)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.image.alt)}" />`,
  ];

  if (meta.image.type) {
    tags.push(`<meta property="og:image:type" content="${escapeHtml(meta.image.type)}" />`);
  }
  if (meta.image.width && meta.image.height) {
    tags.push(`<meta property="og:image:width" content="${meta.image.width}" />`);
    tags.push(`<meta property="og:image:height" content="${meta.image.height}" />`);
  }

  if (meta.ogType === 'product' && meta.priceAmount !== undefined) {
    tags.push(`<meta property="product:price:amount" content="${meta.priceAmount}" />`);
    tags.push(
      `<meta property="product:price:currency" content="${escapeHtml(meta.priceCurrency || 'IDR')}" />`
    );
    if (meta.availability) {
      tags.push(
        `<meta property="product:availability" content="${escapeHtml(meta.availability)}" />`
      );
    }
  }

  tags.push(
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.image.url)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(meta.image.alt)}" />`
  );

  if (meta.jsonLd) {
    tags.push(
      `<script type="application/ld+json">${escapeJsonLd(meta.jsonLd)}</script>`
    );
  }

  return [
    '<!doctype html>',
    '<html lang="id">',
    '<head>',
    ...tags.map((t) => `  ${t}`),
    '</head>',
    '<body>',
    '  <main>',
    `    <h1>${escapeHtml(meta.heading)}</h1>`,
    `    <p>${escapeHtml(meta.bodyText)}</p>`,
    `    <p><a href="${escapeHtml(meta.canonicalUrl)}">Buka di ${escapeHtml(siteName)}</a></p>`,
    '  </main>',
    '</body>',
    '</html>',
  ].join('\n');
}

export function renderSitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map((entry) => {
    const parts = [`    <loc>${escapeXml(entry.loc)}</loc>`];
    if (entry.lastmod) parts.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    if (entry.changefreq) parts.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    if (entry.priority) parts.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
    return `  <url>\n${parts.join('\n')}\n  </url>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n');
}
