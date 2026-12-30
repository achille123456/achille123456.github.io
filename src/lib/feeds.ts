/** Every feed is public, keyless and read straight from the agency that produces it. */
export type Kind = 'quake' | 'fire' | 'storm' | 'volcano';
export interface Ev {
  id: string;
  kind: Kind;
  t: number;
  lat: number;
  lon: number;
  title: string;
  url: string;
  mag?: number;
  depth?: number;
  tsunami?: boolean;
  /** Storm track or later positions: [time, lat, lon, wind in knots] */
  track?: [number, number, number, number | null][];
  size?: number;
  unit?: string;
}
export interface Snapshot {
  at: number | null;
  quakes: Ev[];
  events: Ev[];
  kp: { t: number; v: number }[];
}

export interface Victim {
  t: number;
  cc: string | null;
  group: string;
  sector: string | null;
}
export interface Cyber {
  at: number | null;
  origins: { cc: string; n: number; share: number }[];
  victims: Victim[];
  pairs: { from: string; to: string; share: number }[];
}
/** Share per country on one side of the origin → target pairs, or the best available substitute. */
export function rank(c: Cyber, side: 'from' | 'to'): { cc: string; share: number }[] {
  const m = new Map<string, number>();
  let sum = 0;
  const add = (cc: string, n: number) => {
    m.set(cc, (m.get(cc) ?? 0) + n);
    sum += n;
  };
  if (c.pairs.length) for (const p of c.pairs) add(p[side], p.share);
  else if (side === 'from') for (const o of c.origins) add(o.cc, o.n);
  else for (const v of c.victims) if (v.cc) add(v.cc, 1);
  return [...m].map(([cc, n]) => ({ cc, share: (n / sum) * 100 })).sort((a, b) => b.share - a.share);
}

export const URLS = {
  quakes: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',
  events: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30',
  kp: 'https://services.swpc.noaa.gov/json/planetary_k_index_1m.json',
  aurora: 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',
  sats: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=json',
  stations: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json',
};

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const web = (u: unknown) => {
  try {
    return typeof u === 'string' && /^https?:$/.test(new URL(u).protocol) ? u : '';
  } catch {
    return '';
  }
};

/** A normal week holds about 400 earthquakes; beyond this the page would only slow down. */
const MOST = 3000;
const rows = (l: any): any[] => (Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []);

export function parseQuakes(j: any): Ev[] {
  const out: Ev[] = [];
  for (const f of rows(j?.features)) {
    const p = f?.properties,
      c = f?.geometry?.coordinates;
    if (
      !p ||
      !c ||
      !num(c[0]) ||
      !num(c[1]) ||
      !num(p.mag) ||
      !num(p.time) ||
      Math.abs(c[1]) > 90 ||
      Math.abs(c[0]) > 180
    )
      continue;
    if (p.type && p.type !== 'earthquake') continue;
    out.push({
      id: String(f.id),
      kind: 'quake',
      t: p.time,
      lat: c[1],
      lon: c[0],
      mag: Math.min(10, p.mag),
      depth: num(c[2]) ? c[2] : undefined,
      title: String(p.place ?? '').slice(0, 200),
      url: web(p.url),
      tsunami: p.tsunami === 1,
    });
  }
  return out.sort((a, b) => b.t - a.t).slice(0, MOST);
}

const KIND: Record<string, Kind> = { wildfires: 'fire', severeStorms: 'storm', volcanoes: 'volcano' };
export function parseEonet(j: any): Ev[] {
  const out: Ev[] = [];
  for (const e of rows(j?.events)) {
    const kind = KIND[e?.categories?.[0]?.id];
    if (!kind) continue;
    const pts = rows(e.geometry)
      .map((g: any) => {
        const c = g.type === 'Point' ? g.coordinates : g.coordinates?.[0]?.[0];
        return {
          t: Date.parse(g.date),
          lat: c?.[1],
          lon: c?.[0],
          m: num(g.magnitudeValue) ? g.magnitudeValue : null,
          u: g.magnitudeUnit,
        };
      })
      .filter((g: any) => num(g.t) && num(g.lat) && num(g.lon) && Math.abs(g.lat) <= 90 && Math.abs(g.lon) <= 180)
      .sort((a: any, b: any) => a.t - b.t);
    if (!pts.length) continue;
    const last = pts[pts.length - 1];
    out.push({
      id: String(e.id),
      kind,
      t: last.t,
      lat: last.lat,
      lon: last.lon,
      title: String(e.title ?? '').slice(0, 200),
      url: web(e.sources?.[0]?.url) || web(e.link),
      size: last.m ?? undefined,
      unit: last.u ?? undefined,
      ...(pts.length > 1 && { track: pts.map((p: any) => [p.t, p.lat, p.lon, p.m]) }),
    });
  }
  return out.sort((a, b) => b.t - a.t).slice(0, MOST);
}

/** The index restarts from zero every three hours; until the new period has thirty minutes of data, the previous one stands. */
export function parseKp(j: any): Snapshot['kp'] {
  const log = rows(j)
    .map((r: any) => ({
      t: Date.parse(String(r.time_tag) + (/Z$/.test(r.time_tag) ? '' : 'Z')),
      v: Number(r.estimated_kp ?? r.kp_index),
    }))
    .filter((r) => num(r.t) && r.v >= 0 && r.v <= 9);
  while (log.length > 1 && log.at(-1)!.v === 0 && log.at(-1)!.t % (3 * 36e5) < 18e5) log.pop();
  return log;
}

export async function getJSON(url: string, ms = 20000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), referrerPolicy: 'no-referrer' } as RequestInit);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

/** Position of an event at time t, or null if it had not started yet. */
export function at(e: Ev, t: number): { t: number; lat: number; lon: number } | null {
  if (!e.track) return e.t <= t ? e : null;
  let hit = null;
  for (const p of e.track) {
    if (p[0] > t) break;
    hit = p;
  }
  return hit && { t: hit[0], lat: hit[1], lon: hit[2] };
}
