import { describe, expect, it } from 'bun:test';
import {
  escapeHtml,
  escapeJsonLd,
  formatRupiahPlain,
  normalizeSeoPath,
  renderSeoHtml,
  renderSitemapXml,
  resolveAbsoluteImageUrl,
  resolveSiteUrl,
  truncateDescription,
} from '../../src/modules/seo/seo.helpers.js';

describe('SEO helpers', () => {
  it('resolveSiteUrl memvalidasi protokol dan menghapus trailing slash', () => {
    expect(resolveSiteUrl('https://souqna.utc.web.id///')).toBe('https://souqna.utc.web.id');
    expect(resolveSiteUrl('http://localhost:5173/')).toBe('http://localhost:5173');
    expect(resolveSiteUrl('javascript:alert(1)')).toBe('https://souqna.utc.web.id');
    expect(resolveSiteUrl('')).toBe('https://souqna.utc.web.id');
  });

  it('escapeHtml dan escapeJsonLd mencegah XSS breakout', () => {
    expect(escapeHtml('"><script>alert(1)</script>&\'')).toBe(
      '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;&#39;'
    );
    const jsonLd = escapeJsonLd({ name: '</script><script>evil()&test' });
    expect(jsonLd).not.toContain('</script>');
    expect(jsonLd).toContain('\\u003c/script\\u003e');
    expect(jsonLd).toContain('\\u0026');
  });

  it('truncateDescription merapikan whitespace dan memotong di batas kata', () => {
    expect(truncateDescription('  Halo\n\ndunia   kampus  ', 50)).toBe('Halo dunia kampus');
    const longText = 'Ayam geprek renyah khas Kantin Sehat dan Halal UNIDA lengkap dengan nasi hangat, lalapan segar, dan es teh manis jumbo.';
    const truncated = truncateDescription(longText, 60);
    expect(truncated.length).toBeLessThanOrEqual(60);
    expect(truncated.endsWith('…')).toBe(true);
  });

  it('formatRupiahPlain memformat nominal tanpa NaN atau negatif', () => {
    expect(formatRupiahPlain(12000)).toBe('Rp12.000');
    expect(formatRupiahPlain(-500)).toBe('Rp0');
    expect(formatRupiahPlain(Number.NaN)).toBe('Rp0');
  });

  it('resolveAbsoluteImageUrl menangani relative, absolut, SVG, dan protokol berbahaya', () => {
    const site = 'https://souqna.utc.web.id';
    const fallback = `${site}/og-default.jpg`;

    expect(resolveAbsoluteImageUrl('/images/products/ayam.jpg', site, fallback)).toEqual({
      url: 'https://souqna.utc.web.id/images/products/ayam.jpg',
      type: 'image/jpeg',
    });
    expect(
      resolveAbsoluteImageUrl('https://api-souqna.utc.web.id/api/v1/media/products/a.webp', site, fallback)
    ).toEqual({
      url: 'https://api-souqna.utc.web.id/api/v1/media/products/a.webp',
      type: 'image/webp',
    });
    expect(resolveAbsoluteImageUrl('/placeholder.svg', site, fallback)).toEqual({
      url: fallback,
      type: 'image/jpeg',
    });
    expect(resolveAbsoluteImageUrl('javascript:alert(1)', site, fallback)).toEqual({
      url: fallback,
      type: 'image/jpeg',
    });
    expect(resolveAbsoluteImageUrl('', site, fallback)).toEqual({
      url: fallback,
      type: 'image/jpeg',
    });
  });

  it('normalizeSeoPath menolak open redirect dan path traversal', () => {
    expect(normalizeSeoPath('/products/prod-01/')).toEqual({
      pathname: '/products/prod-01',
      searchParams: expect.any(URLSearchParams),
    });
    expect(normalizeSeoPath('/search?q=ayam&categoryId=cat-01').searchParams.get('categoryId')).toBe(
      'cat-01'
    );
    expect(normalizeSeoPath('https://evil.example/phish').pathname).toBe('/');
    expect(normalizeSeoPath('//evil.example/phish').pathname).toBe('/');
    expect(normalizeSeoPath('/products/../../etc/passwd').pathname).toBe('/');
  });

  it('renderSeoHtml menyertakan OG, Twitter, product meta, dan escaping JSON-LD', () => {
    const html = renderSeoHtml({
      title: 'Ayam "Geprek" <Spesial> — Rp12.000 | SOUQNA',
      description: 'Lezat & halal.',
      canonicalUrl: 'https://souqna.utc.web.id/products/prod-01',
      robots: 'index, follow',
      ogType: 'product',
      image: {
        url: 'https://api-souqna.utc.web.id/api/v1/media/products/ayam.webp',
        type: 'image/webp',
        alt: 'Foto Ayam Geprek',
      },
      priceAmount: 12000,
      priceCurrency: 'IDR',
      availability: 'in stock',
      heading: 'Ayam Geprek',
      bodyText: 'Lezat & halal.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: 'Ayam </script> Geprek',
      },
    });

    expect(html).toContain('<meta property="og:type" content="product" />');
    expect(html).toContain('<meta property="product:price:amount" content="12000" />');
    expect(html).toContain('<meta property="product:price:currency" content="IDR" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('&quot;Geprek&quot; &lt;Spesial&gt;');
    expect(html).toContain('\\u003c/script\\u003e');
  });

  it('renderSitemapXml menghasilkan XML valid dengan escape karakter khusus', () => {
    const xml = renderSitemapXml([
      {
        loc: 'https://souqna.utc.web.id/',
        changefreq: 'daily',
        priority: '1.0',
      },
      {
        loc: 'https://souqna.utc.web.id/products/p&1',
        lastmod: '2026-12-22',
        changefreq: 'daily',
        priority: '0.9',
      },
    ]);

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('<loc>https://souqna.utc.web.id/products/p&amp;1</loc>');
    expect(xml).toContain('<lastmod>2026-12-22</lastmod>');
  });
});
