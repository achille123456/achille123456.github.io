/** Reads the public data: first the live copy, then the one published with the site. Checked again while the page stays open. */
const LIVE = (import.meta.env.PUBLIC_LIVE as string | undefined) ?? '';
const ORIGINS = [LIVE && `${LIVE}/v1`, '/v1'].filter(Boolean) as string[];
const kept = new Map<string, Promise<unknown>>();

async function one(url: string, max: number) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20e3), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = await r.text();
  if (b.length > max) throw new Error('answer too large');
  return JSON.parse(b);
}
export function load<T>(file: string, { fresh = false, max = 12e6 } = {}): Promise<T> {
  if (!fresh && kept.has(file)) return kept.get(file) as Promise<T>;
  const p = (async () => {
    let err: unknown;
    for (const o of ORIGINS)
      try {
        return await one(`${o}/${file}`, max);
      } catch (e) {
        err = e;
      }
    throw err;
  })();
  kept.set(file, p);
  // A failure is forgotten, so that "try again" really tries.
  p.catch(() => kept.delete(file));
  return p as Promise<T>;
}
/** Calls back when a file has really changed. Every five minutes, and only while the page is looked at. */
export function watch<T extends { at: string }>(file: string, then: (x: T) => void) {
  let at = '';
  void load<T>(file).then(
    (x) => (at = x.at),
    () => {},
  );
  setInterval(() => {
    if (document.hidden) return;
    load<T>(file, { fresh: true }).then(
      (x) => {
        if (x.at === at) return;
        at = x.at;
        then(x);
      },
      () => {},
    );
  }, 5 * 6e4);
}

export type CC = string;
export interface Ev {
  id: string;
  type: 'ransom' | 'incident' | 'kev' | 'cve' | 'advisory' | 'report';
  src: string;
  at: string;
  day?: 1;
  pub: string;
  seen: string;
  cc: CC | null;
  sev: 'critical' | 'high' | 'medium' | 'low';
  status: 'claimed' | 'reported' | 'official';
  conf: number;
  url: string;
  title?: string;
  g?: string;
  sector?: string | null;
  press?: string | null;
  rel?: string[];
  who?: string;
  dom?: string;
  via?: string;
  cve?: string[];
  cvss?: number;
  ransom?: true;
  sum?: string;
  n?: number;
  act?: string[];
}
export interface Place {
  a?: number;
  d?: number;
  c2?: number;
  ph?: number;
  rw30?: number;
  rw365?: number;
  inc30?: number;
  inc365?: number;
  apt?: number;
  from?: number;
}
export interface Summary {
  at: string;
  level: 'green' | 'yellow' | 'orange' | 'red' | null;
  kpi: Record<
    | 'obs24'
    | 'new24'
    | 'critical7'
    | 'claims1'
    | 'claims7'
    | 'claims30'
    | 'claimsPrev30'
    | 'groups30'
    | 'incidents30'
    | 'kev30'
    | 'kev'
    | 'kevRansom'
    | 'c2'
    | 'phishing'
    | 'ips'
    | 'actors'
    | 'attributed'
    | 'reports'
    | 'indicators'
    | 'critEpss',
    number
  > & { obsSince: string | null; published14: number | null; services: Record<string, number> };
  countries: Record<CC, Place>;
  shards?: number[];
  ports: { port: number; n: number; src: number; dst: number }[];
  top30: [CC, number][];
  sectors30: [string, number][];
  flows: { apt: [CC, CC, number, string[]][]; web: [CC, CC, number][] | null; ddos: [CC, CC, number][] | null };
}
export interface Series {
  days: string[];
  ransom: number[];
  press: number[];
  kev: number[];
  geo: Record<string, Record<CC, number>>;
  attack: Record<string, Record<CC, number>>;
}
export interface Group {
  g: string;
  n: number;
  n30: number;
  last: string;
  cc: [CC, number][];
  sec: [string, number][];
  m: number[];
  what?: string;
  url?: string;
  ttp?: string[];
  att?: string;
}
export interface Ransom {
  months: string[];
  groups: Group[];
  d1: number;
  d7: number;
  d30: number;
  p30: number;
  total: number;
  press: number;
  cc30: [CC, number][];
  cc365: [CC, number][];
  sec30: [string, number][];
  sec365: [string, number][];
  noCountry30: number;
  noSector30: number;
}
export interface Vuln {
  c: string;
  k?: 1;
  ve: string;
  p: string;
  n?: string;
  w: string;
  a?: string;
  d?: string | null;
  r?: 1;
  s: number | null;
  sv: string | null;
  av: string | null;
  cwe: string[];
  pub: string | null;
  e: number | null;
  q: number | null;
  u: string[];
  adv?: [string, string, string][];
}
export interface Actor {
  id: string;
  name: string;
  alias: string[];
  what: string;
  url: string;
  t: string[];
  s: string[];
  c: string[];
  from: CC | null;
  conf: number | null;
  to: CC[];
  type: string | null;
  sectors: string[];
  refs: string[];
  mod?: string;
}
export interface Camp {
  id: string;
  name: string;
  what: string;
  from?: string;
  to?: string;
  url: string;
  g: string[];
  t: string[];
  s: string[];
}
export interface Report {
  id: string;
  src: string;
  title: string;
  at: string | null;
  url: string;
  n: number;
  t?: string[];
  act: string[];
}
export interface Knowledge {
  actors: Actor[];
  soft: [string, string, 0 | 1][];
  camps: Camp[];
  tactics: [string, string][];
  tech: [string, string, string[], number][];
  reports: Report[];
}
export interface Infra {
  c2: {
    v: string;
    k: 'ip' | 'domain';
    tool: string;
    port: number | null;
    cc: CC | null;
    first: string | null;
    soft: string | null;
  }[];
  top: { v: string; n: number; t: number; cc: CC | null }[];
  overlap: [string, string, number][];
}
export interface Source {
  id: string;
  name: string;
  parent?: string;
  kind: string;
  home: string;
  licence?: string;
  every?: number;
  status: 'ok' | 'degraded' | 'stale' | 'error' | 'off' | 'refused';
  why?: string;
  key?: string;
  quota?: string;
  ok?: string | null;
  tried?: string | null;
  ms?: number | null;
  n?: number | null;
  err?: string;
  up?: number | null;
  runs?: string;
}
export interface Health {
  at: string;
  sources: Source[];
  stats: { events: number; dropped: number; indicators: number };
}
/** One claim: id, published, attacked, group, organisation, website, country, sector, reference, press article. */
export type Claim = [
  string,
  string,
  string,
  string,
  string | null,
  string | null,
  CC | null,
  string | null,
  string | null,
  string | null,
];
/** One address: value, country, sources (bits), activities, number of public lists, last seen, confidence. */
export type Ip = [string, CC | null, number, string, number, string | null, number];
