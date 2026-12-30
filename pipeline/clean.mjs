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
  t = t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u00ad]/g, ' ').replace(/\s+/g, ' ').trim();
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

const IP4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/;
/** Public IPv4 only: private, reserved, loopback and multicast ranges are mistakes or traps. */
export function ip4(s) {
  if (!IP4.test(s)) return '';
  const [a, b, c] = s.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254)) return '';
  if ((a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || (b === 0 && c === 2))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113)) return '';
  return s.split('.').map(Number).join('.');
}
export const refang = (s) => String(s).trim().replace(/^h[xt]{2}p/i, 'http').replace(/\[(?:\.|dot)\]|\(\.\)|\{\.\}/gi, '.').replace(/\[:\]/g, ':').replace(/\[:\/\/\]/g, '://');
/** What an indicator is, and the one spelling under which it is indexed. Shared with the search page. */
export function indicator(raw) {
  const s = refang(raw);
  if (!s || s.length > 2048) return null;
  const low = s.toLowerCase();
  if (/^[\da-f]{32}$/.test(low)) return { kind: 'md5', value: low };
  if (/^[\da-f]{40}$/.test(low)) return { kind: 'sha1', value: low };
  if (/^[\da-f]{64}$/.test(low)) return { kind: 'sha256', value: low };
  if (/^cve-\d{4}-\d{4,7}$/.test(low)) return { kind: 'cve', value: low.toUpperCase() };
  const ip = ip4(s.replace(/:\d{1,5}$/, ''));
  if (ip) return { kind: 'ip', value: ip };
  if (/^https?:\/\//.test(low))
    try {
      const u = new URL(s);
      return u.hostname.includes('.') ? { kind: 'url', value: `${u.hostname}${u.port ? `:${u.port}` : ''}${u.pathname}${u.search}` } : null;
    } catch {
      return null;
    }
  if (/^(?=.{4,253}$)(?:[a-z\d_](?:[a-z\d_-]{0,61}[a-z\d])?\.)+(?:[a-z]{2,24}|xn--[a-z\d-]{2,59})$/.test(low)) return { kind: 'domain', value: low };
  return null;
}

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
