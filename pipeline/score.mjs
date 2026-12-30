/**
 * Confidence, 0 to 100. Same rule for everyone, also shown on the site:
 *   the source sets the start, a second independent source adds 15, age takes away.
 */
export const BASE = {
  kev: 98,
  certfr: 95,
  cisa: 95,
  nvd: 90,
  talos: 90,
  eset: 90,
  unit42: 88,
  misp: 60,
  attack: 90,
  rlook: 40,
  rpress: 70,
  rlive: 40,
  c2intel: 65,
  feodo: 88,
  blocklist: 60,
  dshield: 60,
  phishdb: 60,
  ipsum: 45,
  threatfox: 75,
  urlhaus: 80,
  bazaar: 85,
  otx: 55,
  tweetfeed: 55,
  iscdiary: 85,
  certeu: 95,
  gti: 90,
  fortiguard: 88,
  csaf: 95,
  osv: 85,
  lab: 85,
  abuseipdb: 70,
};
/** Days after which an address or a name loses half its confidence. File hashes do not age. */
const HALF = { ip: 14, domain: 60, url: 30 };
export function confidence(records, kind, now = Date.now()) {
  let top = 0;
  const from = new Set();
  for (const r of records) {
    const last = r.last ? Date.parse(r.last) : null,
      half = HALF[kind],
      age = half && last ? 0.5 ** (Math.max(0, now - last) / 864e5 / half) : 1,
      // IPsum adds up other lists: the more of them agree, the better.
      base = r.src === 'ipsum' ? Math.min(90, 30 + 7 * (r.n ?? 3)) : (BASE[r.src] ?? 40);
    top = Math.max(top, base * age);
    from.add(r.src);
  }
  return Math.round(Math.min(99, top + (from.size > 1 ? 15 : 0)));
}
/** Sources that looked at the thing itself, and for which it belongs to the attack. The others only saw it take part. */
const OWN = new Set([
    'c2intel',
    'feodo',
    'threatfox',
    'urlhaus',
    'bazaar',
    'phishdb',
    'talos',
    'unit42',
    'eset',
    'otx',
  ]),
  CHECKED = new Set(['feodo', 'urlhaus', 'bazaar', 'talos', 'unit42', 'eset']);
/**
 * How worried to be, with the reasons. One source that checks nothing is never enough to call a thing malicious:
 * it stays "to be checked", whatever its score. A single source that examined it stops at "moderate".
 */
export function risk(records, conf) {
  const from = new Set(records.map((r) => r.src)),
    own = [...from].some((s) => OWN.has(s)),
    checked = [...from].some((s) => CHECKED.has(s)),
    why = [`${from.size > 1 ? 'many' : 'one'}_${checked ? 'checked' : 'seen'}`, own ? 'own' : 'part'];
  if (!from.size) return { level: 'none', why: [] };
  if (conf < 50) return { level: 'check', why: [...why, 'faded'] };
  if (from.size < 2 && !checked) return { level: 'check', why };
  return { level: own && from.size > 1 && conf >= 70 ? 'high' : 'medium', why };
}
/** Age of the last sighting. A file never changes: its fingerprint keeps its meaning. */
export function freshness(last, kind, now = Date.now()) {
  if (!HALF[kind]) return 'still';
  if (!last) return 'undated';
  const d = (now - Date.parse(last)) / 864e5;
  return d <= 2 ? 'fresh' : d <= 30 ? 'recent' : d <= 90 ? 'old' : 'past';
}
