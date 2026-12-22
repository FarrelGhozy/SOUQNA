import { describe, expect, it } from 'bun:test';
import {
  buildCanonicalUrl,
  resolveFrontendSiteUrl,
  resolveSeoImageUrl,
  shareLink,
  truncateSeoText,
} from '../utils/seo.js';

describe('frontend SEO helpers', () => {
  it('resolveFrontendSiteUrl membersihkan trailing slash dan menolak skema berbahaya', () => {
    expect(resolveFrontendSiteUrl('https://souqna.utc.web.id///')).toBe('https://souqna.utc.web.id');
    expect(resolveFrontendSiteUrl('ftp://example.com')).toBe('https://souqna.utc.web.id');
    expect(resolveFrontendSiteUrl('')).toBe('https://souqna.utc.web.id');
  });

  it('buildCanonicalUrl dan truncateSeoText menghasilkan nilai rapi', () => {
    expect(buildCanonicalUrl('/products/prod-01', 'https://souqna.utc.web.id')).toBe(
      'https://souqna.utc.web.id/products/prod-01'
    );
    expect(buildCanonicalUrl('stores/store-01', 'https://souqna.utc.web.id')).toBe(
      'https://souqna.utc.web.id/stores/store-01'
    );
    const out = truncateSeoText('Deskripsi panjang untuk pengujian pemotongan otomatis di batas kata yang rapi dan mudah dibaca.', 55);
    expect(out.length).toBeLessThanOrEqual(55);
    expect(out.endsWith('…')).toBe(true);
  });

  it('resolveSeoImageUrl memakai fallback JPG untuk kosong, SVG, dan protokol ilegal', () => {
    const site = 'https://souqna.utc.web.id';
    expect(resolveSeoImageUrl(null, site)).toEqual({
      url: `${site}/og-default.jpg`,
      type: 'image/jpeg',
    });
    expect(resolveSeoImageUrl('/placeholder.svg', site)).toEqual({
      url: `${site}/og-default.jpg`,
      type: 'image/jpeg',
    });
    expect(resolveSeoImageUrl('javascript:alert(1)', site)).toEqual({
      url: `${site}/og-default.jpg`,
      type: 'image/jpeg',
    });
    expect(resolveSeoImageUrl('/images/products/ayam.jpg', site)).toEqual({
      url: `${site}/images/products/ayam.jpg`,
      type: 'image/jpeg',
    });
    expect(resolveSeoImageUrl('https://api-souqna.utc.web.id/api/v1/media/products/x.webp', site)).toEqual({
      url: 'https://api-souqna.utc.web.id/api/v1/media/products/x.webp',
      type: 'image/webp',
    });
  });

  it('shareLink mendukung navigator.share, abort, dan fallback clipboard', async () => {
    const payload = { title: 'Produk', text: 'Deskripsi', url: 'https://souqna.utc.web.id/products/prod-01' };

    const shared = await shareLink(payload, {
      share: async () => {},
      clipboard: { writeText: async () => {} } as unknown as Clipboard,
    });
    expect(shared).toBe('shared');

    const cancelled = await shareLink(payload, {
      share: async () => {
        const err = new Error('cancelled');
        err.name = 'AbortError';
        throw err;
      },
      clipboard: { writeText: async () => {} } as unknown as Clipboard,
    });
    expect(cancelled).toBe('cancelled');

    let copiedUrl = '';
    const copied = await shareLink(payload, {
      share: undefined as unknown as Navigator['share'],
      clipboard: {
        writeText: async (text: string) => {
          copiedUrl = text;
        },
      } as unknown as Clipboard,
    });
    expect(copied).toBe('copied');
    expect(copiedUrl).toBe(payload.url);

    const errored = await shareLink(payload, undefined);
    expect(errored).toBe('error');
  });
});
