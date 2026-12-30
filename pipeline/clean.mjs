/** Everything a provider sends passes through these before it is stored. Nothing here trusts its input. */
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { ISO } from './countries.mjs';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç' };
const decode = (s) =>
  s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (m, d, x, n) => {
    if (n) return ENT[n.toLowerCase()] ?? m;
    const c = d ? Number(d) : parseInt(x, 16);
    return c > 31 && c < 0x110000 && (c < 0xd800 || c > 0xdfff) ? String.fromCodePoint(c) : ' ';
  });
/** Plain text: no markup, no control characters, no invisible or direction-changing ones, bounded length. */
export function text(s, max = 200) {
  if (typeof s !== 'string') return '';
  let t = decode(decode(s.slice(0, 60000)));
  t = t.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/[<>]/g, ' ');
  // eslint-disable-next-line no-control-regex
  t = t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u00ad]/g, ' ').replace(/\S*[a-z2-7]{16,56}\.onion\S*/gi, ' ').replace(/\s+/g, ' ').trim();
  if ([...t].length <= max) return t;
  return [...t].slice(0, max - 1).join('').replace(/\s+\S{0,20}$/, '') + '…';
}
/** http(s) link without credentials, or ''. Onion addresses are never republished. */
export function link(s) {
  try {
    const u = new URL(String(s).trim());
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.hostname.endsWith('.onion')) return '';
    return u.href.length > 600 ? '' : u.href;
  } catch {
    return '';
  }
}
export const country = (c) => (typeof c === 'string' && ISO.has(c) ? c : null);
export const cve = (s) => (/^CVE-\d{4}-\d{4,7}$/.test(s) ? s : '');
export const cves = (s) => [...new Set(String(s).toUpperCase().match(/CVE-\d{4}-\d{4,7}/g) ?? [])].slice(0, 30);
export const list = (l, max = 5000) => (Array.isArray(l) ? l.slice(0, max).filter((x) => x && typeof x === 'object') : []);
/** ISO date, never in the future by more than a day (a wrong clock upstream must not pin an item to the top). */
export function date(s, now = Date.now()) {
  if (typeof s !== 'string' && typeof s !== 'number') return null;
  let v = String(s).trim();
  if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v) && !/(Z|[+-]\d\d:?\d\d)$/.test(v)) v = v.replace(' ', 'T') + 'Z';
  const t = Date.parse(v);
  if (!(t > Date.parse('1999-01-01')) || t > now + 864e5) return null;
  return new Date(Math.min(t, now)).toISOString();
}
export const sha = (s) => createHash('sha256').update(s).digest('hex');
export const id = (prefix, s) => `${prefix}-${sha(s).slice(0, 14)}`;

export { indicator, ip4, refang } from './indicator.mjs';

/** RSS or RDF items, by regular expression on purpose: no XML engine, so no external entities and no expansion bombs. */
export function feed(xml, max = 60) {
  const out = [];
  for (const m of String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const tag = (n) => {
      const t = m[1].match(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`))?.[1] ?? '';
      return t.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1');
    };
    out.push({ title: tag('title'), link: decode(tag('link')), body: tag('description'), date: tag('pubDate') || tag('dc:date') });
    if (out.length >= max) break;
  }
  return out;
}

/** Regular files of a .tar.gz, in memory: nothing is ever written to disk, so no path can escape. */
export function* untar(gz, { max = 60e6, pick = () => true } = {}) {
  const b = gunzipSync(gz, { maxOutputLength: max });
  let long = '';
  for (let o = 0; o + 512 <= b.length; ) {
    const str = (a, n) => b.toString('utf8', o + a, o + a + n).replace(/\0[\s\S]*$/, '');
    if (!b[o]) break;
    const size = parseInt(str(124, 12).trim(), 8),
      kind = str(156, 1) || '0';
    if (!(size >= 0) || o + 512 + size > b.length) throw new Error('damaged archive');
    const data = b.subarray(o + 512, o + 512 + size);
    if (kind === 'L') long = data.toString('utf8').replace(/\0+$/, '');
    else {
      const name = long || [str(345, 155), str(0, 100)].filter(Boolean).join('/');
      long = '';
      if (kind === '0' && size < 5e6 && pick(name)) yield { name: name.replace(/^[^/]*\//, ''), text: () => data.toString('utf8') };
    }
    o += 512 + Math.ceil(size / 512) * 512;
  }
}
