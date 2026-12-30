import type { APIContext } from 'astro';
import { LANGS, MODULES, path, type Lang } from '../i18n';
import { TOPICS, path as world } from '../world/i18n';
import { known, summary, urlOf } from '../lib/site';
export function GET({ site }: APIContext) {
  const abs = (p: string) => new URL(p, site).href,
    pages: Record<Lang, string>[] = [
      ...MODULES.map((m) => ({ en: path('en', m), fr: path('fr', m) })),
      ...([undefined, ...TOPICS, 'about'] as const).map((t) => ({ en: world('en', t), fr: world('fr', t) })),
      ...known.map((cc) => ({ en: urlOf('en', cc), fr: urlOf('fr', cc) })),
    ],
    at = summary?.at.slice(0, 10);
  const one = (p: Record<Lang, string>, l: Lang) =>
    `<url><loc>${abs(p[l])}</loc>${at ? `<lastmod>${at}</lastmod>` : ''}${LANGS.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${abs(p[x])}"/>`).join('')}</url>`;
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.flatMap((p) => LANGS.map((l) => one(p, l))).join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
}
