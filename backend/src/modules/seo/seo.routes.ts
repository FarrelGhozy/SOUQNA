import { Elysia, t } from 'elysia';
import { seoService } from './seo.service.js';

export const seoRoutes = new Elysia({ prefix: '/seo' })
  .get(
    '/render',
    async ({ query, request }) => {
      const targetPath = request.headers.get('x-seo-original-uri') || query.path;
      const result = await seoService.renderByPath(targetPath);
      return new Response(result.html, {
        status: result.status,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': result.cacheControl,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
    {
      query: t.Object({
        path: t.Optional(t.String()),
      }),
      detail: {
        hide: true,
      },
    }
  )
  .get(
    '/sitemap.xml',
    async () => {
      const xml = await seoService.getSitemapXml();
      return new Response(xml, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    },
    {
      detail: {
        hide: true,
      },
    }
  );
