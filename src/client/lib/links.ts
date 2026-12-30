/** The correlation file, read once and turned into neighbourhoods. Shared by the graph and by every detailed sheet. */
import { path, sector, type Key } from '../../i18n';
import { load } from './data';
import { h } from './dom';
import { groupName } from './events';
import { day, lang, month, place, SOURCE, t } from './fmt';

export type Kind = 'a' | 'g' | 'k' | 'm' | 'v' | 't' | 'r' | 'p' | 'd' | 'o' | 'i' | 's' | 'c';
export type How = 'doc' | 'claim' | 'match';
export interface Item {
  i: number;
  kind: Kind;
  key: string;
  name: string;
  /** Number of links: a technique used by a hundred groups brings nobody together. */
  deg: number;
}
export interface Tie {
  a: Item;
  b: Item;
  rel: string;
  src: string;
  date: string | null;
  conf: number;
  how: How;
  n?: number;
}
interface Raw {
  at: string;
  rels: string[];
  how: How[];
  srcs: string[];
  dates: string[];
  nodes: [Kind, string, string?][];
  edges: [number, number, number, number, number, number, number, number?][];
  urls: Record<string, string>;
}
export interface Web {
  at: string;
  items: Item[];
  get: (id: string) => Item | undefined;
  of: (x: Item) => Tie[];
  count: number;
  url: (x: Item) => string | null;
}
let made: Promise<Web> | null = null;
export const idOf = (x: Item) => `${x.kind}:${x.key}`;
export function links(): Promise<Web> {
  made ??= load<Raw>('links.json').then((R) => {
    const items = R.nodes.map(([kind, key, name], i): Item => ({ i, kind, key, name: name ?? key, deg: 0 })),
      by = new Map(items.map((x) => [idOf(x), x])),
      near: number[][] = items.map(() => []);
    R.edges.forEach(([a, b], i) => {
      near[a].push(i);
      near[b].push(i);
      items[a].deg++;
      items[b].deg++;
    });
    const tie = (i: number): Tie => {
      const [a, b, r, s, d, conf, w, n] = R.edges[i];
      return {
        a: items[a],
        b: items[b],
        rel: R.rels[r],
        src: R.srcs[s],
        date: R.dates[d] ?? null,
        conf,
        how: R.how[w],
        n,
      };
    };
    return {
      at: R.at,
      items,
      count: R.edges.length,
      get: (id) => by.get(id),
      of: (x) => near[x.i].map(tie),
      url: (x) => R.urls[idOf(x)] ?? null,
    };
  });
  made.catch(() => (made = null));
  return made;
}
export const other = (e: Tie, x: Item) => (e.a.i === x.i ? e.b : e.a);
/** How a thing is written for a reader. */
export const label = (x: Item) =>
  x.kind === 'c'
    ? place(x.key)
    : x.kind === 's'
      ? sector(lang, x.key)
      : x.kind === 'g'
        ? groupName(x.key)
        : x.kind === 't'
          ? `${x.key} ${x.name === x.key ? '' : x.name}`.trim()
          : x.kind === 'v'
            ? x.key
            : x.name;
export const kindName = (k: Kind) => t(`lk_k_${k}` as Key);
/** The sheet of a thing on this site, or null when it has none. */
export function sheet(x: Item): string | null {
  const to = (m: Parameters<typeof path>[1], k = x.key) => `${path(lang, m)}#${encodeURIComponent(k)}`;
  switch (x.kind) {
    case 'a':
      return to('actors');
    case 'g':
      return to('ransomware');
    case 'k':
    case 'r':
      return to('campaigns');
    case 'm':
      return to('malware');
    case 'v':
      return to('vulns');
    case 't':
      return to('matrix');
    case 'i':
      return to('ioc');
    case 'o':
      return `${path(lang, 'ransomware')}?p=60&q=${encodeURIComponent(x.name)}`;
    default:
      return null;
  }
}
export const graphUrl = (id: string) => `${path(lang, 'graph')}?n=${encodeURIComponent(id)}`;
/** "uses" seen from one side, "used by" from the other. */
export const verb = (e: Tie, from: Item) => t(`lk_${e.rel}${e.a.i === from.i ? '' : '_r'}` as Key);
export const dated = (d: string | null) => (!d ? t('lk_nodate') : d.length === 7 ? month(d, true) : day(d));
export const howTag = (w: How) => h('span', { class: `how ${w}` }, t(`lk_h_${w}` as Key));
export const origin = (e: Tie) => SOURCE[e.src] ?? e.src;
/**
 * What deserves to be seen first: documented before claimed, recent before old, and rare before common, because a
 * thing tied to everything explains nothing.
 */
export function weight(e: Tie, x: Item) {
  const y = other(e, x),
    age = e.date ? (Date.now() - Date.parse(e.date.length === 7 ? `${e.date}-15` : e.date)) / 864e5 : 900;
  return (
    e.conf / 10 +
    (e.how === 'doc' ? 3 : e.how === 'match' ? 2 : 0) +
    (age < 30 ? 4 : age < 365 ? 2 : 0) -
    Math.log2(y.deg + 1) * 0.8 +
    Math.min(4, Math.log2((e.n ?? 0) + 1))
  );
}
/** Several sources can write the same link: one line per pair and meaning, with all its sources. */
export function gather(l: Tie[], x: Item) {
  const by = new Map<string, { y: Item; e: Tie; also: Tie[] }>();
  for (const e of l) {
    const y = other(e, x),
      k = `${y.i} ${e.rel} ${e.a.i === x.i}`,
      had = by.get(k);
    if (!had) by.set(k, { y, e, also: [] });
    else if (e.conf > had.e.conf) by.set(k, { y, e, also: [...had.also, had.e] });
    else had.also.push(e);
  }
  return [...by.values()].sort((p, q) => weight(q.e, x) - weight(p.e, x));
}
/**
 * Shortest chains between two things. Countries, sectors and very common techniques are not crossed: almost
 * everything meets there, and it would prove nothing.
 */
export function chain(W: Web, from: Item, to: Item, ok: (e: Tie) => boolean, max = 5): Tie[] | null {
  const hub = (x: Item) => x.i !== from.i && x.i !== to.i && ('cs'.includes(x.kind) || (x.kind === 't' && x.deg > 15)),
    back = new Map<number, Tie | null>([[from.i, null]]);
  let edge = [from];
  for (let step = 0; step < max && edge.length; step++) {
    const next: Item[] = [];
    for (const x of edge)
      for (const e of W.of(x).sort((p, q) => q.conf - p.conf)) {
        const y = other(e, x);
        if (back.has(y.i) || hub(y) || !ok(e)) continue;
        back.set(y.i, e);
        if (y.i === to.i) {
          const out: Tie[] = [];
          for (let z = y, b = back.get(z.i); b; b = back.get(z.i)) {
            out.unshift(b);
            z = other(b, z);
          }
          return out;
        }
        next.push(y);
      }
    edge = next;
  }
  return null;
}
