/** Figures written into the world pages when they are published. */
import { readFileSync } from 'node:fs';
import type { City } from '../../lib/geo';
import type { Snapshot } from './feeds';
import type { Lang } from '../i18n';
import { road, type Cam } from './lives';

export interface Headline {
  t: number;
  title: string;
  url: string;
  src: string;
  cc: string | null;
}
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
/** Collected by pipeline/world.mjs. A missing file leaves an empty list, never a broken page. */
const maybe = <T>(p: string, none: T): T => {
  try {
    return read(p);
  } catch {
    return none;
  }
};
export const cities: City[] = read('public/data/cities.json');
export const snap = maybe<Snapshot>('public/data/world/snapshot.json', { at: null, quakes: [], events: [], kp: [] });
export const headlines = (l: Lang) =>
  maybe<{ items: Headline[] }>(`public/data/world/news-${l}.json`, { items: [] }).items;

const roads: Cam[] = read('public/data/cams.json').map(road);
/** A few road cameras spread over each network, for the video wall. */
export const roadSample = (n: number) =>
  (['L', 'C'] as const).flatMap((k) => {
    const l = roads.filter((c) => c.k === k);
    return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(((i + 0.5) * l.length) / n)]);
  });
export const roadCount = roads.length;
export const earthDay = maybe<{ day: string | null }>('src/world/data/earth.json', { day: null }).day;
