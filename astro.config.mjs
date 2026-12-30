import { defineConfig } from 'astro/config';

// The address written into canonical links and the sitemap. It must be one we own, so there is no default.
const site = process.env.SITE_URL;
if (!site)
  console.warn('SITE_URL is not set: links in this build point to localhost. Fine for a test, not for a release.');

export default defineConfig({
  site: site ?? 'http://localhost:4321',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'never', assets: 'a' },
  // No inline script or style, so that the security policy can refuse them all.
  vite: { build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0 } },
});
