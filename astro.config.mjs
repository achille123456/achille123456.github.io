import { defineConfig } from 'astro/config';

// The address written into canonical links, the sitemap and the embed code. It must be one we own:
// there is deliberately no default domain, since whoever registered it could take over every embedded globe.
const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: vercel, CF_PAGES_URL: pages } = process.env;
const site = SITE_URL ?? (vercel ? `https://${vercel}` : pages?.replace(/^https:\/\/[\da-f]{8}\./, 'https://'));
if (!site)
  console.warn('SITE_URL is not set: links in this build point to localhost. Fine for a test, not for a release.');

export default defineConfig({
  site: site ?? 'http://localhost:4321',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never', assets: 'a' },
  // No inline script or style, so that the security policy can refuse them all.
  vite: { build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0 } },
});
