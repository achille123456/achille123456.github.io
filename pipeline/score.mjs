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
