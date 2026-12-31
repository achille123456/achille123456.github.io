/** Reads the data files: the live copy first, then the one published with the site. */
const LIVE = (import.meta.env.PUBLIC_LIVE as string | undefined) ?? '';
const ORIGINS = [LIVE && `${LIVE}/v1`, '/v1'].filter(Boolean) as string[];
const kept = new Map<string, Promise<unknown>>();

async function one(url: string, max: number, ms: number) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = await r.text();
  if (b.length > max) throw new Error('answer too large');
  return JSON.parse(b);
}
let snap = 0;
/**
 * The moment the figures speak of: that of the collection, not that of the reader's clock. "Seven days" then counts the
 * same lines on every page and in both languages, and an old copy never passes for a quiet week.
 */
export const moment = () => snap || Date.now();
export function load<T>(file: string, { fresh = false, max = 12e6, ms = 20e3 } = {}): Promise<T> {
  if (!fresh && kept.has(file)) return kept.get(file) as Promise<T>;
  const p = (async () => {
    let err: unknown;
    for (const o of ORIGINS)
      try {
        const x = await one(`${o}/${file}`, max, ms),
          at = Date.parse(x?.at);
        if (at > snap && at < Date.now() + 36e5) snap = at;
        return x;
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
export type EvType =
  'ransom' | 'incident' | 'kev' | 'cve' | 'advisory' | 'report' | 'apt' | 'malware' | 'c2' | 'ot' | 'pkg';
export type AttackKind =
  | 'ransomware'
  | 'leak'
  | 'ddos'
  | 'phishing'
  | 'bec'
  | 'credentials'
  | 'spying'
  | 'botnet'
  | 'supply'
  | 'cloud'
  | 'zeroday'
  | 'exploit'
  | 'defaced'
  | 'ot';
export interface Ev {
  id: string;
  type: EvType;
  src: string;
  at: string;
  day?: 1;
  pub: string;
  seen: string;
  /** First time collected here, and the status it had before with the day it changed. */
  first?: string;
  was?: [Ev['status'], string];
  cc: CC | null;
  /** What the country is: where the organisation is, or only where a machine is hosted. */
  loc?: 'victim' | 'host';
  sev: 'critical' | 'high' | 'medium' | 'low';
  status: 'claimed' | 'reported' | 'confirmed' | 'official' | 'observed' | 'unverified' | 'disputed';
  /** 1 look now, 4 for information. Not a severity, not a confidence. */
  pri: 1 | 2 | 3 | 4;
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
  act?: [id: string, name: string][];
  t?: string[];
  ip?: string;
  port?: number | null;
  as?: [number, string] | null;
  /** The sector was read in the name of the organisation, no source gives it. */
  by?: 'name';
  /** Who confirms: the organisation itself, or a notice filed with an authority. */
  ok?: 'site' | 'filed';
  mal?: string[];
  /** Kinds of attack and effects read in the headline. */
  k?: AttackKind[];
  hit?: ('maybe' | 'stopped' | 'people' | 'money')[];
  /** Temporary name a vendor gives to a group it follows. */
  grp?: string;
}
export type Win = 'h1' | 'd1' | 'd7' | 'd30';
interface Count {
  rw?: number;
  inc?: number;
  a?: number;
  c2?: number;
  ph?: number;
  nw?: number;
}
export interface Place {
  sc?: number;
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
  /** Exploited flaws used by the groups said to have targeted the country; industrial claims over 30 days. */
  vx?: number;
  ot30?: number;
}
export interface Summary {
  at: string;
  /** id, minutes between two readings, last answer, last attempt failed, last five attempts */
  srcs?: [string, number, string | null, 0 | 1, string][];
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
    | 'critEpss'
    | 'news24'
    | 'news7'
    | 'inc1'
    | 'inc7'
    | 'incOk30'
    | 'kev1'
    | 'kev7'
    | 'groups7'
    | 'now1'
    | 'camps'
    | 'camps30'
    | 'named30'
    | 'ics30'
    | 'ot30'
    | 'packs7'
    | 'malware'
    | 'eu',
    number
  > & { obsSince: string | null; published14: number | null; services: Record<string, number> };
  /** Thirty days up to today, and the total of the seven days before the last seven. */
  pulse?: {
    days: string[];
    inc: number[];
    claims: number[];
    kev: number[];
    crit: number[];
    ips: (number | null)[];
    before: { claims: number; kev: number; crit: number; ips: number | null };
  };
  countries: Record<CC, Place>;
  windows: Record<Win, { cc: Record<CC, Count>; all: Count & { rwAll?: number } }>;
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
  /** Last 30 days to the hour, and the 30 before. */
  two?: Record<'ransom' | 'press' | 'kev', [number, number]>;
  geo: Record<string, Record<CC, number>>;
  attack: Record<string, Record<CC, number>>;
}
export interface Group {
  g: string;
  n: number;
  n7: number;
  n30: number;
  p30: number;
  n90: number;
  first: string;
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
  /** The day a second tracker of claims begins. */
  wide?: string;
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
  /** Since the first known claims. Absent until the yearly files have been read once. */
  all?: number;
  years?: [string, number][];
  files?: string[];
  ccAll?: [CC, number][];
  old?: string[];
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
  /** Last modified, and whether a patch is listed. */
  m?: string | null;
  fx?: 1;
  vec?: string;
  ver?: string[];
  /** What CISA asks to do. */
  do?: string;
  /** Public exploits: Metasploit modules, Exploit-DB numbers, or marked by NVD. */
  x?: { m?: string[]; e?: number[]; p?: 1 };
  /** CISA SSVC: exploitation 0-2, automatable, total impact, day read. */
  ss?: [0 | 1 | 2, 0 | 1, 0 | 1, string | null];
  eu?: [string, string];
  /** Industrial advisory about it. */
  ot?: string;
  pr: 1 | 2 | 3 | 4;
  wy: string[];
}
export type AlertKind = 'ransom' | 'flaw' | 'group' | 'phish' | 'supply' | 'malware' | 'ioc' | 'vital';
export interface Alert {
  id: string;
  k: AlertKind;
  sev: Ev['sev'];
  conf: number;
  at: string;
  by: 'official' | 'research' | 'press' | 'claim' | 'count';
  cc: CC | null;
  /** The title of the source, or a rule and its values. */
  t: string | [string, string | number, number?];
  why: [string, (string | number)?, (string | number)?][];
  src: [string, string | null][];
  cve?: string[];
  act?: [string, string][];
  to: [string, string] | null;
}
export interface Sector {
  n30: number;
  p30: number;
  n365: number;
  inc: number;
  by: number[];
  cc: [CC, number][];
  g: [string, number][];
  z: Record<string, [n30: number, n365: number, by: number[], g: [string, number][], inc: number]>;
  claims: Claim[];
  press: [at: string, title: string, url: string, cc: CC | null, who: string | null][];
  actors: [id: string, name: string, said: string[]][];
  camps: [id: string, name: string, from: string | null, to: string | null][];
  adv: number;
  vulns: [
    cve: string,
    product: string,
    at: string | null,
    cvss: number | null,
    why: ['eq' | 'act' | 'news', string][],
  ][];
  news: [at: string, title: string, url: string, cc: CC | null, src: string][];
  alerts: string[];
}
export interface Sectors {
  at: string;
  months: string[];
  zones: Record<string, CC[]>;
  fields: Record<string, Sector>;
}
export interface Alerts {
  at: string;
  rows: Alert[];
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
  v?: string[];
  mot?: [string, 1?];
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
  v?: string[];
  ot?: 1;
}
export interface Report {
  id: string;
  src: string;
  title: string;
  at: string | null;
  url: string;
  n: number;
  t?: string[];
  v?: string[];
  mal?: string[];
  ioc?: string[];
  act?: string[];
}
export interface Knowledge {
  actors: Actor[];
  soft: [string, string, 0 | 1][];
  camps: Camp[];
  tactics: [string, string][];
  tech: [string, string, string[], number][];
  reports: Report[];
}
/** value · 0 address, 1 name · tool · port or 0 · country of the host · network · first · last · 1 when it left · source · ATT&CK */
export type Server = [
  v: string,
  name: 0 | 1,
  tool: string,
  port: number,
  cc: CC | null,
  as: number,
  first: string | null,
  last: string | null,
  gone: 0 | 1,
  src: string,
  soft: string | null,
];
export interface Servers {
  at: string;
  since: string;
  days: [day: string, listed: number, came: number, left: number, back: number][];
  nets: Record<string, string>;
  rows: Server[];
}
/** What the listed command servers show to the Internet, as Shodan saw it. */
export type Shown = [
  ip: string,
  read: string,
  ports: number[],
  soft: string[],
  names: string[],
  tags: string[],
  flaws: string[],
];
export interface Exposed {
  at: string;
  all: number;
  asked: number;
  known: number;
  flawed: number;
  ports: [number, number][];
  soft: [string, number][];
  tags: [string, number][];
  flaws: [string, number][];
  rows: Shown[];
}
/** Malware with time: ties proved by a sentence, and the life of each gang. */
export type Rel = 'after' | 'from' | 'variant' | 'alike';
export type Kin = [child: string, parent: string, rel: Rel, said: string, unsure: 0 | 1, att: string | 0];
export type Gang = [
  g: string,
  n: number,
  first: string,
  last: string,
  by: number[],
  cc: [CC, number][],
  state: 0 | 1 | 2,
];
export interface Evolution {
  at: string;
  kin: Kin[];
  gangs: { years: number[]; rows: Gang[] };
  dated: [name: string, kind: string, year: number][];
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
  nets: Net[];
}
export interface Net {
  as: number;
  name: string;
  n: number;
  at: number;
  c2: number;
  ph: number;
  sc?: number;
  cc?: CC | null;
}
export interface Source {
  id: string;
  name: string;
  parent?: string;
  kind: string;
  home: string;
  licence?: string;
  every?: number;
  /** Needs an account with the publisher. */
  api?: 1;
  status: 'ok' | 'degraded' | 'stale' | 'error' | 'off' | 'refused';
  state: 'on' | 'link' | 'late' | 'stale' | 'down' | 'key' | 'out';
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
/** One address: value, country, sources (bits), activities, number of public lists, last seen, confidence, operator. */
export type Ip = [string, CC | null, number, string, number, string | null, number, number | null];
export interface News {
  id: string;
  src: string;
  title: string;
  url: string;
  at: string;
  lang: 'en' | 'fr';
  cat: string[];
  cc: CC | null;
  cves?: string[];
  /** Nothing about security was found in the title: context, never an alert. */
  off?: 1;
  act?: string[];
  also: [string, string][];
}
export interface Period {
  /** 2026-W52 or 2026-12 */
  k: string;
  w: 0 | 1;
  from: string;
  to: string;
  open?: 1;
  claims: [number, number];
  press: [number, number];
  kev: [number, number];
  news: number;
  busy?: [string, number];
  groups: [string, number, number][];
  active: number;
  fresh: string[];
  cc: [CC, number, number][];
  sec: [string, number, number][];
  tech: [string, number][];
  flaws: [string, string, number | null][];
  told: [string, string, string, CC | null][];
}
export interface Dz {
  at: string;
  claims: {
    id: string;
    pub: string;
    at: string;
    g: string;
    v: string | null;
    d: string | null;
    s: string | null;
    url: string | null;
  }[];
  past?: Dz['claims'];
  press: { title: string; url: string; at: string }[];
  news: News[];
  ips: [...Ip, string | null][];
  total: number;
  ops: Net[];
  c2: Infra['c2'];
  actors: { name: string; from: CC | null; conf: number | null; what: string; ref: string | null }[];
  around: [CC, number, number, number, number?][];
}

/** name, kind, aliases, ATT&CK number, first year, servers seen, claims 30 d, reports, number of groups, ransomware group, 1 described + 2 industrial */
export type Mal = [
  string,
  string,
  string[],
  string | null,
  number | null,
  number,
  number,
  number,
  number,
  string | null,
  number,
];
export type MalFile = Record<string, { w?: string; r?: string[]; os?: string[]; u?: string[] }>;
export interface Campaigns {
  at: string;
  camps: Camp[];
  reports: Report[];
}
type Tech = [
  id: string,
  name: string,
  tactics: string[],
  what: string,
  groups: number,
  camps: number,
  soft: number,
  on: string[],
];
export interface Matrix {
  at: string;
  ent: { tactics: [string, string, string][]; tech: Tech[] };
  ics: { tactics: [string, string, string][]; tech: Tech[]; assets: { id: string; name: string; what: string }[] };
  soft: [string, string, 0 | 1, string[]][];
  mob: { tactics: [string, string, string][]; tech: Tech[] };
  gics: [string, string, string[], string[]][];
  gmob: [string, string, string[], string[]][];
  /** Sectors named in the studies of each group. */
  sec: Record<string, string[]>;
}
export interface Defend {
  at: string;
  cure: [id: string, name: string, what: string][];
  by: Record<string, { m: [id: string, how: string][]; d: [id: string, name: string, on: string[], data: string[]][] }>;
}
export interface Ot {
  at: string;
  adv: {
    id: string;
    title: string;
    at: string;
    mod?: string;
    vendor: string;
    products: string[];
    sum: string;
    sectors: string[];
    where: string;
    from: string;
    cves: string[];
    cvss: number | null;
    vec: string | null;
    fix?: true;
    quiet?: true;
    med?: true;
    ex?: string[];
    url: string;
  }[];
  months: string[];
  advBy: number[];
  claimsBy: number[];
  vendors: [string, number][];
  sectors: [string, number][];
  claims30: number;
  claimsPrev: number;
  sec30: [string, number][];
  cc30: [CC, number][];
  groups30: [string, number][];
  press: [string, string, string, CC | null, string, string][];
  camps: string[];
}
export interface Supply {
  at: string;
  /** id, name, ecosystem, day, number of versions, who reported it, versions */
  pk: [string, string, string, string, number, string[], string[]][];
  days: string[];
  byDay: number[];
  eco: [string, number][];
  d7: number;
  d30: number;
  flaws: string[];
  actors: string[];
  camps: string[];
  news: string[];
}
export interface Spotlight {
  sec?: [string, number][];
  g?: [string, number][];
  last?: string;
  act?: [id: string, name: string][];
  vx?: [string, string][];
  nw?: [string, string, string, string][];
  in?: [string, string, string, string | null][];
}
export interface Africa {
  at: string;
  zones: Record<string, CC[]>;
  months: string[];
  by: Record<string, number[]>;
  claims: Claim[];
  press: [string, string, string, CC, string | null][];
  news: [string, string, string, CC | null, string][];
  /** country, claims 30 d, claims 12 m, press 12 m, attacking addresses 24 h, command servers, phishing, groups */
  table: [CC, number, number, number, number, number, number, number][];
}
export type Curve = [string | null, number[]];
export interface Trends {
  at: string;
  /** The day a second tracker of claims begins. */
  wide?: string;
  months: string[];
  claims: number[];
  press: number[];
  kev: number[];
  kevRansom: number[];
  ics: number[];
  reports: number[];
  named: number[];
  packs: number[];
  sec: Curve[];
  cc: Curve[];
  g: Curve[];
}

/** One claim of the leak monitor. See docs: the text of the claim is never part of it. */
export type Leak = [
  id: string,
  group: string,
  who: string | null,
  site: string | null,
  cc: CC | null,
  sector: string | null,
  /** First seen on the group's site by a tracker. */
  pub: string,
  /** Date of the attack, as estimated by the tracker. */
  at: string | null,
  /** First seen by Tellurion; null for what was there before the monitor opened. */
  seen: string | null,
  bytes: number | null,
  nature: number[],
  status: 0 | 1 | 2 | 3 | 4,
  conf: number,
  sev: 0 | 1 | 2 | 3,
  why: string[],
  on: string[],
  srcs: [src: string, url: string, at: string][],
  news: [url: string, title: string | null, at: string | null][],
  ok: 'site' | 'filed' | null,
  log: [at: string, from: number, to: number][],
  again: string[],
  same: [id: string, group: string, pub: string][],
  byName: 0 | 1,
];
export interface Span {
  n: number;
  prev: number;
  st: number[];
  sev: number[];
  z: number;
  zn: number;
  cc: [string, number][];
  sec: [string, number][];
  data: [string, number][];
  noCc: number;
  noSec: number;
  only: [number, number];
}
export interface Crew {
  g: string;
  n: number;
  n7: number;
  p7: number;
  n30: number;
  p30: number;
  first: string;
  last: string;
  m: number[];
  cc: [string, number][];
  sec: [string, number][];
  z: number;
  zn: number;
  ok: number;
  v: [string, string, string][];
}
export type LeakAlert = [
  kinds: string[],
  sev: 0 | 1 | 2 | 3,
  at: string,
  id: string | null,
  group?: string,
  n?: number,
  usual?: number,
];
/** A verified breach. */
export type Breach = [
  id: string,
  title: string,
  domain: string | null,
  cc: CC | null,
  day: string | null,
  added: string,
  accounts: number,
  kinds: number[],
  verified: 0 | 1,
  log: 0 | 1,
];
export interface Breaches {
  at: string;
  n30: number;
  n365: number;
  a365: number;
  all: number;
  apart: number;
  kinds: string[];
  top: [string, number][];
  rows: Breach[];
}
export interface Leaks {
  at: string;
  /** The day a second tracker of claims begins. */
  wide?: string;
  since: string;
  read: { rlive: string | null; rlook: string | null; rpress: string | null; months: Record<string, string> };
  months: string[];
  zones: Record<string, string[]>;
  total: number;
  d1: Span;
  d7: Span;
  d30: Span;
  d365: Span;
  days: string[];
  perDay: number[];
  perMonth: number[];
  groups: Crew[];
  alerts: LeakAlert[];
  rows: Leak[];
}
