import type { APIContext } from 'astro';
import { LANGS, MODULES, flawPath, gangPath, path, type Lang } from '../i18n';
import { TOPICS, path as world } from '../world/i18n';
import { flaws, gangs, known, summary, urlOf } from '../lib/site';
export function GET({ site }: APIContext) {
  const abs = (p: string) => new URL(p, site).href,
    all = (f: (l: Lang) => string) => Object.fromEntries(LANGS.map((l) => [l, f(l)])) as Record<Lang, string>,
    pages: Record<Lang, string>[] = [
      ...MODULES.map((m) => all((l) => path(l, m))),
      ...[undefined, ...TOPICS].map((t) => all((l) => world(l, t))),
      ...known.map((cc) => all((l) => urlOf(l, cc))),
    ],
    at = summary?.at.slice(0, 10),
    // Dated from what is known of each one, not from the day the site was built.
    sheets = [
      ...gangs.map((g) => [all((l) => gangPath(l, g.g)), g.last.slice(0, 10)] as const),
      ...flaws.map((v) => [all((l) => flawPath(l, v.c)), [v.m, v.a].filter(Boolean).sort().at(-1)] as const),
    ];
  const one = (p: Record<Lang, string>, l: Lang, at?: string | null) =>
    `<url><loc>${abs(p[l])}</loc>${at ? `<lastmod>${at}</lastmod>` : ''}${LANGS.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${abs(p[x])}"/>`).join('')}</url>`;
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pages.map((p) => [p, at] as const), ...sheets].flatMap(([p, d]) => LANGS.map((l) => one(p, l, d))).join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
}
