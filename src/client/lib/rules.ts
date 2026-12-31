/**
 * The rules of a watch list, and nothing else: no page, no storage. A rule names one thing to follow and the level from
 * which it speaks. The same comparison is used by the bell, by the page and by the tests.
 */
export const KINDS = ['g', 'a', 'cc', 'sec', 'cve', 'mal', 'word', 'ioc', 'ty'] as const;
export type Kind = (typeof KINDS)[number];
/** 0 information, 1 watch, 2 high, 3 critical. */
export type Level = 0 | 1 | 2 | 3;
export interface Rule {
  id: string;
  k: Kind;
  v: string;
  /** What the reader sees; the value itself is kept for the comparison. */
  n: string;
  min: Level;
  on: boolean;
  /** Only what was collected after this moment is announced. */
  at: string;
}
export interface Mark {
  id: string;
  t: string;
  u: string;
  at: string;
}
export interface File {
  id: string;
  n: string;
  note: string;
  items: Mark[];
  at: string;
}
export interface Done {
  id: string;
  r: string;
  t: string;
  l: Level;
  at: string;
  ack: string;
}
export interface Shelf {
  v: 1;
  rules: Rule[];
  files: File[];
  done: Done[];
  asked: string[];
}
/** One event of pulse.json. */
export interface Beat {
  id: string;
  k: string;
  at: string;
  n?: string;
  was?: [string, string];
  sev: 'critical' | 'high' | 'medium' | 'low';
  st: string;
  cc?: string;
  sec?: string;
  g?: string;
  act?: string[];
  mal?: string[];
  cve?: string[];
  t?: string[];
  ip?: string;
  who?: string;
  x?: string;
  u: string;
}
const flat = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\d.]+/g, ' ')
    .trim();
export const level = (sev: Beat['sev']): Level => ({ low: 0, medium: 1, high: 2, critical: 3 })[sev] as Level;
export function hit(r: Rule, b: Beat) {
  switch (r.k) {
    case 'g':
      return b.g === r.v;
    case 'a':
      return !!b.act?.includes(r.v);
    case 'cc':
      return b.cc === r.v;
    case 'sec':
      return b.sec === r.v;
    case 'cve':
      return !!b.cve?.includes(r.v.toUpperCase());
    case 'mal':
      return !!b.mal?.some((m) => flat(m) === flat(r.v));
    case 'ty':
      return b.k === r.v;
    case 'ioc':
      return b.ip === r.v;
    case 'word': {
      const q = flat(r.v);
      // Whole words only: "ion" must not ring for "million".
      return (
        q.length > 2 && ` ${flat([b.x, b.who, b.g, ...(b.mal ?? []), ...(b.cve ?? [])].join(' '))} `.includes(` ${q} `)
      );
    }
  }
}
/** When it became known here, or its date of publication when it was there from the start. */
export const known = (b: Beat) => (b.was && b.was[1] > (b.n ?? b.at) ? b.was[1] : (b.n ?? b.at));
/** What a list of rules finds, newest first, each event once with every rule it answers. */
export function match(rules: Rule[], beats: Beat[]) {
  const out: { b: Beat; r: Rule[]; l: Level }[] = [];
  for (const b of beats) {
    const l = level(b.sev),
      r = rules.filter((x) => x.on && l >= x.min && hit(x, b));
    if (r.length) out.push({ b, r, l });
  }
  return out.sort((a, b) => (known(a.b) < known(b.b) ? 1 : -1));
}
export const unread = (m: ReturnType<typeof match>, done: Done[]) => {
  const old = new Set(done.map((d) => d.id));
  return m.filter(({ b, r }) => !old.has(b.id) && r.some((x) => known(b) > x.at));
};
export const blank = (): Shelf => ({ v: 1, rules: [], files: [], done: [], asked: [] });
const LIMIT = { rules: 100, files: 40, items: 200, done: 300, asked: 20 };
/**
 * Whatever was stored or imported is read as if a stranger had written it: every field is checked, cut to size, and what does
 * not fit is left out. A link can only lead to this site or to a secure address.
 */
export function clean(x: unknown): Shelf {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>,
    list = (l: unknown, n: number) =>
      (Array.isArray(l) ? l.slice(0, n) : []).filter((y): y is Record<string, unknown> => !!y && typeof y === 'object'),
    // eslint-disable-next-line no-control-regex
    txt = (s: unknown, n: number) =>
      typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n) : '',
    date = (s: unknown) =>
      typeof s === 'string' && Number.isFinite(Date.parse(s)) ? new Date(s).toISOString() : new Date(0).toISOString(),
    lev = (n: unknown): Level => (n === 1 || n === 2 || n === 3 ? n : 0),
    link = (s: unknown) => {
      const u = txt(s, 600);
      return /^\/(?!\/)[^\\\s]*$/.test(u) || /^https:\/\/[^\s\\]+$/.test(u) ? u : '';
    };
  return {
    v: 1,
    rules: list(o.rules, LIMIT.rules)
      .filter((r) => KINDS.includes(r.k as Kind) && txt(r.v, 120))
      .map((r) => ({
        id: txt(r.id, 40) || txt(`${r.k}:${r.v}`, 40),
        k: r.k as Kind,
        v: txt(r.v, 120),
        n: txt(r.n, 120) || txt(r.v, 120),
        min: lev(r.min),
        on: r.on !== false,
        at: date(r.at),
      })),
    files: list(o.files, LIMIT.files).map((f, i) => ({
      id: txt(f.id, 40) || `f${i}`,
      n: txt(f.n, 80) || '–',
      note: txt(f.note, 20000),
      at: date(f.at),
      items: list(f.items, LIMIT.items)
        .map((m) => ({ id: txt(m.id, 200), t: txt(m.t, 240), u: link(m.u), at: date(m.at) }))
        .filter((m) => m.t && m.u),
    })),
    done: list(o.done, LIMIT.done).map((d) => ({
      id: txt(d.id, 60),
      r: txt(d.r, 120),
      t: txt(d.t, 240),
      l: lev(d.l),
      at: date(d.at),
      ack: date(d.ack),
    })),
    asked: (Array.isArray(o.asked) ? o.asked : [])
      .map((s) => txt(s, 120))
      .filter(Boolean)
      .slice(0, LIMIT.asked),
  };
}
/** Two shelves together: nothing is lost, and what exists in both is kept once. */
export function join(a: Shelf, b: Shelf): Shelf {
  const once = <T extends { id: string }>(l: T[]) => [...new Map(l.map((x) => [x.id, x])).values()];
  return clean({
    v: 1,
    rules: once([...b.rules, ...a.rules]),
    files: once([...b.files, ...a.files]),
    done: once([...a.done, ...b.done]).sort((x, y) => (x.ack < y.ack ? 1 : -1)),
    asked: [...new Set([...a.asked, ...b.asked])],
  });
}
