import { defineConfig } from 'vite';

/**
 * Link previews (WhatsApp, Instagram, X, Discord…) need the preview image's full address.
 * Set SITE_URL in Cloudflare Pages → Settings → Variables (e.g. https://oru-chaya.pages.dev);
 * otherwise the deployment's own address (CF_PAGES_URL) is used, and locally just a relative path.
 */
const site = (process.env.SITE_URL || process.env.CF_PAGES_URL || '').replace(/\/$/, '');

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  server: { host: true },
  plugins: [{ name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) }],
});
