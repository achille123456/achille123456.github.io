/**
 * Cyber attacks, by country. Nothing here is simulated:
 *   origins  blocklist.de: machines its member servers reported for a real attack (SSH, mail, web logins) in the last hour,
 *            placed by registry country
 *   victims  ransomware.live: organisations named by ransomware groups (names are deliberately dropped)
 *   pairs    Cloudflare Radar: share of blocked web attacks per origin → target country, last 24 h.
 *            Needs CLOUDFLARE_RADAR_TOKEN (free, "Radar: Read"); without it the other two still work.
 */
import codes from '../data/ip-codes.mjs';
import { read, reply } from './guard.mjs';

export const SOURCES = {
  reports: 'https://api.blocklist.de/getlast.php?time=3600',
  victims: 'https://api.ransomware.live/v2/recentvictims',
  pairs: 'https://api.cloudflare.com/client/v4/radar/attacks/layer7/top/attacks?dateRange=1d&limit=60&format=json',
};
// Shodan and Censys scan the whole Internet for research; counting them as attackers would be wrong.
const RESEARCH =
  /^(66\.240\.(192|205|219|236)|71\.6\.(135|146|158|165|167|199)|80\.82\.77|198\.20\.(69|70|87|99)|207\.90\.244|162\.142\.125|167\.94\.(138|145|146)|167\.248\.133|206\.168\.3[2-5]|199\.45\.15[45]|185\.142\.236|93\.174\.95|94\.102\.49|82\.221\.105)\./;

export function ipCountry(bin, ip) {
  const v = new DataView(bin.buffer, bin.byteOffset, bin.byteLength),
    n = v.getUint32(0, true);
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return '';
  const p = ip.split('.').map(Number);
  if (p.some((x) => x > 255)) return '';
  const q = ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
  let lo = 0,
    hi = n - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (v.getUint32(4 + m * 4, true) <= q) lo = m;
    else hi = m - 1;
  }
  return codes[v.getUint8(4 + n * 4 + lo)] ?? '';
}
/** One line per address; a machine counts once, however often it was reported. IPv6 (about 1 %) is not in the country table. */
export function parseReports(list, bin) {
  const m = new Map();
  let sum = 0;
  for (const ip of new Set(String(list).split(/\s+/))) {
    const cc = RESEARCH.test(ip) ? '' : ipCountry(bin, ip);
    if (cc) {
      m.set(cc, (m.get(cc) ?? 0) + 1);
      sum++;
    }
  }
  return [...m].map(([cc, n]) => ({ cc, n, share: (n / sum) * 100 })).sort((a, b) => b.n - a.n);
}
const list = (l) => (Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []);
const land = (cc) => typeof cc === 'string' && /^[A-Z]{2}$/.test(cc);
const words = (s, n) =>
  typeof s === 'string' ? s.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : '';
export function parseVictims(json, now = Date.now()) {
  return list(json)
    .slice(0, 2000)
    .map((v) => {
      const d = String(v.discovered),
        t = Date.parse(/Z$|[+-]\d\d:\d\d$/.test(d) ? d : `${d.replace(' ', 'T')}Z`),
        sector = words(v.activity, 60);
      return {
        t: Math.min(t, now),
        cc: land(v.country) ? v.country : null,
        group: words(v.group, 40),
        sector: sector && !/^(Not Found|Other)$/.test(sector) ? sector : null,
      };
    })
    .filter((v) => v.t > now - 14 * 864e5 && v.group)
    .sort((a, b) => b.t - a.t)
    .slice(0, 100);
}
export const parsePairs = (j) =>
  list(j?.result?.top_0)
    .slice(0, 200)
    .map((r) => ({ from: r.originCountryAlpha2, to: r.targetCountryAlpha2, share: Number(r.value) }))
    .filter((r) => land(r.from) && land(r.to) && r.share > 0 && r.share <= 100);

export async function getCyber({ bin, token, log } = {}) {
  const now = Date.now();
  const [s, v, p] = await Promise.allSettled([
    read(SOURCES.reports, { as: 'text', ms: 12000 }).then((l) => parseReports(l, bin)),
    read(SOURCES.victims, { ms: 12000 }).then((l) => parseVictims(l, now)),
    token
      ? read(SOURCES.pairs, { ms: 12000, headers: { authorization: `Bearer ${token}` } }).then(parsePairs)
      : Promise.resolve([]),
  ]);
  const val = (r, n) => {
    log?.(n, r.status === 'fulfilled' ? r.value.length : String(r.reason?.cause?.message ?? r.reason?.message));
    return r.status === 'fulfilled' ? r.value : [];
  };
  return {
    at: now,
    origins: val(s, 'blocklist.de'),
    victims: val(v, 'ransomware.live'),
    pairs: val(p, 'Cloudflare Radar'),
  };
}
let bin;
export async function cyberResponse(token) {
  // The address table ships with the code: fetching it from the request's own host would let a forged Host header replace it.
  bin ??= Uint8Array.from(atob((await import('../data/ip4.mjs')).default), (c) => c.charCodeAt(0));
  const data = await getCyber({ bin, token });
  return reply(data, data.origins.length + data.victims.length + data.pairs.length > 0, 300, 900);
}
