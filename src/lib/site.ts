/** Figures written into the pages when they are published, for search engines and for readers without JavaScript. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Breaches, Claim, Ev, Group, News, Ransom, Series, Summary, Vuln } from '../client/lib/data';
import LIST from '../data/countries.json';
import { countryPath, LOCALE, slugOf, type Lang } from '../i18n';
import './arabic';
export { LOCALE };

const read = <T>(f: string): T | null => {
  const p = `${process.cwd()}/public/v1/${f}`;
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null;
};
export const summary = read<Summary>('summary.json');
export const events = read<{ events: Ev[] }>('events.json')?.events ?? [];
export const ransom = read<Ransom>('ransomware.json');
export const news = read<{ items: News[] }>('news.json')?.items ?? [];
export const breaches = read<Breaches>('breaches.json')?.rows ?? [];
export const series = read<Series>('series.json');
/** Flaws used in real attacks, the latest first: each one has its page. */
export const flaws = (read<{ vulns: Vuln[] }>('vulns.json')?.vulns ?? [])
  .filter((v) => v.k && /^CVE-\d{4}-\d+$/.test(v.c))
  .sort((a, b) => (b.a ?? '').localeCompare(a.a ?? '') || b.c.localeCompare(a.c));
/** Ransomware groups, the most active first. Two names that give the same address share the first one's page. */
export const gangs = (() => {
  const seen = new Set<string>();
  return (ransom?.groups ?? []).filter((g: Group) => {
    const s = slugOf(g.g);
    return s && !seen.has(s) && !!seen.add(s);
  });
})();
export const nameOf = (l: Lang, cc: string) => new Intl.DisplayNames(LOCALE[l], { type: 'region' }).of(cc) ?? cc;
/** Every organisation ever named by a group: a search engine must not find them through the page of that group. */
const victims = (() => {
  const dir = `${process.cwd()}/public/v1/victims`,
    l = existsSync(dir) ? readdirSync(dir).flatMap((f) => read<{ rows: Claim[] }>(`victims/${f}`)?.rows ?? []) : [],
    // Some claims bear the name of a country, or a plain word: neither is anyone's name in a sentence.
    lands = new Set((LIST as [string, ...unknown[]][]).map((c) => nameOf('en', c[0])));
  return [...new Set(l.flatMap((c) => [c[4], c[5]]))].filter(
    (n): n is string => !!n && n.length > 4 && !lands.has(n) && (/\p{Lu}/u.test(n) || n.includes('.')),
  );
})();
const whole = (s: string, n: string) => {
  const edge = (c = ' ') => !/[\p{L}\d]/u.test(c);
  for (let i = s.indexOf(n); i >= 0; i = s.indexOf(n, i + 1)) if (edge(s[i - 1]) && edge(s[i + n.length])) return true;
  return false;
};
/** What is said of a group, unless it names one of those organisations. */
export const said = (g: Group) =>
  g.what &&
  g.what.length > 40 &&
  !/ransomware\.live|ransomlook/i.test(g.what) &&
  !victims.some((n) => n.toLowerCase() !== g.g && whole(g.what!, n))
    ? g.what
    : undefined;
/** Names of the techniques, by number. */
export const techs = new Map(
  (read<{ tech: [string, string][] }>('actors.json')?.tech ?? []).map((x) => [x[0], x[1]] as const),
);
export const num = (l: Lang, n: number) => new Intl.NumberFormat(LOCALE[l]).format(n);
export const CODES = (LIST as [string, ...unknown[]][]).map((c) => c[0]);
export const urlOf = (l: Lang, cc: string) => countryPath(l, slugOf(nameOf(l === 'fr' ? l : 'en', cc)));
/** Day and month, in words. */
export const dated = (l: Lang, s: string) =>
  (l === 'ar' ? '\u200f' : '') +
  new Intl.DateTimeFormat(LOCALE[l], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(s));
/** Day, month and year. */
export const full = (l: Lang, s: string) =>
  (l === 'ar' ? '\u200f' : '') +
  new Intl.DateTimeFormat(LOCALE[l], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s));
/** Countries and territories about which there is something to say, including those too small for the map. */
export const known = [...new Set([...CODES, ...Object.keys(summary?.countries ?? {})])].filter((cc) => {
  const p = summary?.countries[cc];
  return p && (p.rw365 || p.inc365 || p.a || p.c2 || p.apt);
});
/** JSON-LD is data, but it sits in a script tag: nothing in it may close that tag. */
export const ld = (x: unknown) =>
  JSON.stringify(x)
    .replace(/</g, '\\u003c')
    .replace(/[\u2028\u2029]/g, '');
