import { dict, slugOf, countryPath, LANGS, LOCALE } from '../../i18n';
export const lang = LANGS.find((l) => l === document.documentElement.lang) ?? 'en';
export const t = dict(lang);
const loc = LOCALE[lang];
const nf = new Intl.NumberFormat(loc),
  cf = new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 }),
  names = new Intl.DisplayNames(loc, { type: 'region' }),
  english = new Intl.DisplayNames('en-GB', { type: 'region' }),
  rel = new Intl.RelativeTimeFormat(loc, { numeric: 'auto', style: 'short' });
import { QUIET } from '../../../pipeline/quiet-list.mjs';
/** Claims and attacks there are not published here: no figure, and above all no zero, which would be false. */
export const quiet = (cc?: string | null) => !!cc && QUIET.includes(cc);
export const num = (n: number) => nf.format(n);
/** Whole numbers run up to their value. The final text is there from the start: only the display moves. */
export function roll(el: HTMLElement, calm: boolean) {
  const end = el.textContent ?? '',
    v = Number(end.replace(/\D/g, ''));
  if (calm || document.hidden || v < 5 || num(v) !== end) return el;
  const t0 = performance.now(),
    step = (t: number) => {
      const k = Math.min(1, Math.max(0, t - t0) / 1100);
      el.textContent = k < 1 ? num(Math.round(v * (1 - (1 - k) ** 4))) : end;
      if (k < 1) requestAnimationFrame(step);
    };
  requestAnimationFrame(step);
  return el;
}
export const short = (n: number) => (n < 10000 ? nf.format(n) : cf.format(n));
export const pct = (x: number, d = 0) =>
  new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: d }).format(x);
const called = (l: Intl.DisplayNames, cc: string) => {
  try {
    return l.of(cc) ?? cc;
  } catch {
    return cc;
  }
};
export const place = (cc: string) => called(names, cc);
export const placeUrl = (cc: string) => countryPath(lang, slugOf(called(lang === 'fr' ? names : english, cc)));
/** French puts a space before the colon and says "1er" for the first of the month. */
export const colon = lang === 'fr' ? '\u00a0:' : ':';
/** In Arabic a mark of direction comes first, or a date written after a Latin word would be cut in two. */
const mark = lang === 'ar' ? '\u200f' : '';
const first = (s: string) => (lang === 'fr' ? s.replace(/^1 /, '1er ') : `${mark}${s}`);
export const day = (d: string | number | Date) =>
  first(
    new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(d),
    ),
  );
export const dayShort = (d: string | number | Date) =>
  first(new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d)));
export const month = (m: string, long = false) =>
  new Intl.DateTimeFormat(loc, {
    month: long ? 'long' : 'short',
    ...(long ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${m}-15`));
/** Some sources give a day, not an hour: an invented 00:00 is never shown. */
export const when = (iso: string, onlyDay = false) =>
  onlyDay || /T(00:00|12:00):00/.test(iso)
    ? day(iso)
    : `${mark}${new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(new Date(iso))} UTC`;
export function ago(iso: string, now = Date.now()) {
  const m = (Date.parse(iso) - now) / 6e4,
    a = Math.abs(m);
  if (/T00:00:00/.test(iso) && a > 1440) return rel.format(Math.round(m / 1440), 'day');
  return a < 60
    ? rel.format(Math.round(m), 'minute')
    : a < 1440
      ? rel.format(Math.round(m / 60), 'hour')
      : a < 43200
        ? rel.format(Math.round(m / 1440), 'day')
        : rel.format(Math.round(m / 43200), 'month');
}
/** Disarmed spelling: cannot be clicked, nor turned into a link by a chat or a mail program. */
export const defang = (v: string) => v.replace(/^http/i, 'hxxp').replace(/\.(?=[^./]*(?:[/:?]|$))/, '[.]');
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Names of sources, for people. */
export const SOURCE: Record<string, string> = {
  rlive: 'ransomware.live',
  rlook: 'RansomLook',
  rpress: 'ransomware.live',
  kev: 'CISA KEV',
  nvd: 'NIST NVD',
  epss: 'FIRST EPSS',
  certfr: 'CERT-FR',
  cisa: 'CISA',
  talos: 'Cisco Talos',
  unit42: 'Unit 42',
  eset: 'ESET',
  blocklist: 'blocklist.de',
  dshield: 'SANS ISC / DShield',
  c2intel: 'C2IntelFeeds',
  phishdb: 'Phishing.Database',
  phishdom: 'Phishing.Database',
  ipsum: 'IPsum',
  tweetfeed: 'TweetFeed',
  iscdiary: 'SANS ISC',
  attack: 'MITRE ATT&CK',
  misp: 'MISP Galaxy',
  radar: 'Cloudflare Radar',
  hibp: 'Have I Been Pwned',
  shodan: 'Shodan InternetDB',
  threatfox: 'ThreatFox',
  urlhaus: 'URLhaus',
  bazaar: 'MalwareBazaar',
  otx: 'AlienVault OTX',
  certeu: 'CERT-EU',
  msrc: 'Microsoft',
  gti: 'Google Threat Intelligence',
  fortiguard: 'FortiGuard',
  feodo: 'Feodo Tracker',
  thn: 'The Hacker News',
  bleeping: 'BleepingComputer',
  krebs: 'Krebs on Security',
  secweek: 'SecurityWeek',
  record: 'The Record',
  darkread: 'Dark Reading',
  cyberscoop: 'CyberScoop',
  zataz: 'ZATAZ',
  ncsc: 'NCSC (UK)',
  certeucti: 'CERT-EU',
  talosblog: 'Cisco Talos',
  u42blog: 'Unit 42',
  securelist: 'Securelist',
  csaf: 'CISA ICS',
  osv: 'OpenSSF / OSV',
  msf: 'Metasploit',
  edb: 'Exploit-DB',
  ssvc: 'CISA SSVC',
  euvd: 'ENISA EUVD',
  families: 'MISP Galaxy',
  attackics: 'MITRE ATT&CK ICS',
  attackmobile: 'MITRE ATT&CK Mobile',
  abuseipdb: 'AbuseIPDB',
};
/** One colour per kind of thing, the same everywhere: globe, lists and charts. */
export const HUE = {
  attack: '#2fbf7c',
  ransom: '#ff4f5a',
  c2: '#8b6cf0',
  phish: '#d6409f',
  kev: '#d9a520',
  incident: '#f0862a',
  scan: '#a0aca4',
  ot: '#a9c832',
  apt: '#d1ded5',
} as const;

/** Added under the charts of claims over a year: the coverage changed on that day. */
export const widened = (d: string | undefined) => (d ? ` · ${t('wide', { d: day(d) })}` : '');
/** Known for two days: the pages, written every three hours, surely have it. */
export const settled = (d: string) => Date.now() - Date.parse(d) > 2 * 864e5;
