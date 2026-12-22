import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const DEFAULT_SITE_URL = 'https://souqna.utc.web.id';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const rawSiteUrl = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || DEFAULT_SITE_URL).trim();
  const safeSiteUrl = /^https?:\/\//i.test(rawSiteUrl)
    ? rawSiteUrl.replace(/\/+$/, '')
    : DEFAULT_SITE_URL;

  return {
    plugins: [
      react(),
      {
        name: 'souqna-inject-site-url',
        transformIndexHtml(html) {
          return html.replaceAll('%VITE_SITE_URL%', safeSiteUrl);
        },
      },
    ],
    server: { port: 5173 },
    build: {
      chunkSizeWarningLimit: 1000,
    },
  };
});
