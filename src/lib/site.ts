/** Figures written into the pages when they are published, for search engines and for readers without JavaScript. */
import { existsSync, readFileSync } from 'node:fs';
import type { Ev, Health, News, Ransom, Series, Summary } from '../client/lib/data';
import LIST from '../data/countries.json';
import { countryPath, slugOf, type Lang } from '../i18n';

const read = <T>(f: string): T | null => {
  const p = `${process.cwd()}/public/v1/${f}`;
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null;
};
export const summary = read<Summary>('summary.json');
export const events = read<{ events: Ev[] }>('events.json')?.events ?? [];
export const ransom = read<Ransom>('ransomware.json');
export const news = read<{ items: News[] }>('news.json')?.items ?? [];
export const series = read<Series>('series.json');
export const health = read<Health>('health.json');
export const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR' };
export const num = (l: Lang, n: number) => new Intl.NumberFormat(LOCALE[l]).format(n);
export const nameOf = (l: Lang, cc: string) => new Intl.DisplayNames(LOCALE[l], { type: 'region' }).of(cc) ?? cc;
export const CODES = (LIST as [string, ...unknown[]][]).map((c) => c[0]);
export const urlOf = (l: Lang, cc: string) => countryPath(l, slugOf(nameOf(l, cc)));
/** Countries and territories about which there is something to say, including those too small for the map. */
export const known = [...new Set([...CODES, ...Object.keys(summary?.countries ?? {})])].filter((cc) => {
  const p = summary?.countries[cc];
  return p && (p.rw365 || p.inc365 || p.a || p.c2 || p.apt || p.from);
});
/** JSON-LD is data, but it sits in a script tag: nothing in it may close that tag. */
export const ld = (x: unknown) =>
  JSON.stringify(x)
    .replace(/</g, '\\u003c')
    .replace(/[\u2028\u2029]/g, '');
