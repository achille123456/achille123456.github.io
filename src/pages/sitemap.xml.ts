import type { APIRoute } from 'astro';
import { HREFLANG, LANGS, TOPICS, path } from '../i18n';
import { snap } from '../lib/server';
export const GET: APIRoute = ({ site }) => {
  const abs = (p: string) => new URL(p, site).href,
    mod = new Date(snap.at ?? Date.now()).toISOString();
  const urls = ([undefined, ...TOPICS, 'about'] as const).flatMap((at) =>
    LANGS.map(
      (l) =>
        `<url><loc>${abs(path(l, at))}</loc>${at === 'about' ? '' : `<lastmod>${mod}</lastmod>`}${LANGS.map((m) => `<xhtml:link rel="alternate" hreflang="${HREFLANG[m]}" href="${abs(path(m, at))}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${abs(path('en', at))}"/></url>`,
    ),
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('\n')}</urlset>`,
    { headers: { 'content-type': 'application/xml' } },
  );
};
