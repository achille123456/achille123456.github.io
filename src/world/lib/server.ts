// Build-time helpers: the snapshot rendered into the static HTML.
import { readFileSync } from 'node:fs';
import type { City } from '../../lib/geo';
import type { Snapshot } from './feeds';
import type { Cyber } from './feeds';
import type { Lang } from '../i18n';

export interface Headline {
  t: number;
  title: string;
  url: string;
  src: string;
  cc: string | null;
}
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
export const cities: City[] = read('public/data/cities.json');
export const snap: Snapshot & { news: Partial<Record<Lang, { at: number; items: Headline[] }>>; cyber: Cyber | null } =
  read('src/world/data/snapshot.json');
export const headlines = (l: Lang) => snap.news[l]?.items ?? [];
export const ld = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');

import { road, type Cam } from './lives';
const roads: Cam[] = read('public/data/cams.json').map(road);
/** A few road cameras spread over each network, for the video wall. */
export const roadSample = (n: number) =>
  (['L', 'C'] as const).flatMap((k) => {
    const l = roads.filter((c) => c.k === k);
    return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(((i + 0.5) * l.length) / n)]);
  });
export const roadCount = roads.length;
export const earthDay: string | null = (() => {
  try {
    return read('src/world/data/earth.json').day;
  } catch {
    return null;
  }
})();
