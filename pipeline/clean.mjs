/** Everything a provider sends passes through these before it is stored. Nothing here trusts its input. */
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { ISO } from './countries.mjs';

const ENT = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  ecirc: 'ê',
  ccedil: 'ç',
};
const decode = (s) =>
  s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (m, d, x, n) => {
    if (n) return ENT[n.toLowerCase()] ?? m;
    const c = d ? Number(d) : parseInt(x, 16);
    return c > 31 && c < 0x110000 && (c < 0xd800 || c > 0xdfff) ? String.fromCodePoint(c) : ' ';
  });
/**
 * Whole elements out, tags and content. Written by hand: every step below must take a time proportional to
 * the length of the text, or a hostile provider could stall the collection with a few kilobytes (ReDoS).
 */
function without(s, name) {
  const low = s.toLowerCase();
  let out = '',
    from = 0;
  for (;;) {
    const a = low.indexOf(`<${name}`, from),
      z = a < 0 ? -1 : low.indexOf(`</${name}`, a);
    if (z < 0) return out + s.slice(from);
    const end = low.indexOf('>', z);
    out += `${s.slice(from, a)} `;
    if (end < 0) return out;
    from = end + 1;
  }
}
/** Plain text: no markup, no control characters, no invisible or direction-changing ones, bounded length. */
export function text(s, max = 200) {
  if (typeof s !== 'string') return '';
  let t = decode(decode(s.slice(0, 60000)));
  t = without(without(t, 'script'), 'style')
    .replace(/<[^<>]*>/g, ' ')
    .replace(/[<>]/g, ' ');
  // eslint-disable-next-line no-control-regex
  t = t
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u00ad]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/\.onion/i.test(t))
    t = t
      .split(' ')
      .filter((w) => !/\.onion/i.test(w))
      .join(' ');
  const l = [...t];
  if (l.length <= max) return t;
  const cut = l.slice(0, max - 1).join(''),
    sp = cut.lastIndexOf(' ');
  return `${sp >= cut.length - 21 && sp > 0 ? cut.slice(0, sp) : cut}…`;
}
/**
 * http(s) link without credentials, or ''. Onion addresses are never republished, nor links to a bare IP address or
 * a local name: a compromised provider would use them to aim a visitor's browser at their own network.
 */
export function link(s) {
  try {
    const u = new URL(String(s).trim());
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || /\.onion\b/i.test(u.href)) return '';
    if (!/\.[a-z][a-z\d-]*\.?$/i.test(u.hostname) || /\.(local|localhost|internal|lan|home|arpa)\.?$/i.test(u.hostname))
      return '';
    return u.href.length > 600 ? '' : u.href;
  } catch {
    return '';
  }
}
export const country = (c) => (typeof c === 'string' && ISO.has(c) ? c : null);
export const cve = (s) => (/^CVE-\d{4}-\d{4,7}$/.test(s) ? s : '');
export const cves = (s) =>
  [
    ...new Set(
      String(s)
        .toUpperCase()
        .match(/CVE-\d{4}-\d{4,7}/g) ?? [],
    ),
  ].slice(0, 30);
export const list = (l, max = 5000) =>
  Array.isArray(l) ? l.slice(0, max).filter((x) => x && typeof x === 'object') : [];
/** ISO date, never in the future by more than a day (a wrong clock upstream must not pin an item to the top). */
export function date(s, now = Date.now()) {
  if (typeof s !== 'string' && typeof s !== 'number') return null;
  let v = String(s)
    .trim()
    .replace(/ CET$/, ' +0100')
    .replace(/ CEST$/, ' +0200');
  if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v) && !/(Z|[+-]\d\d:?\d\d)$/.test(v)) v = v.replace(' ', 'T') + 'Z';
  const t = Date.parse(v);
  if (!(t > Date.parse('1999-01-01')) || t > now + 864e5) return null;
  return new Date(Math.min(t, now)).toISOString();
}
export const sha = (s) => createHash('sha256').update(s).digest('hex');
export const id = (prefix, s) => `${prefix}-${sha(s).slice(0, 14)}`;

export { indicator, ip4, ip6, refang } from './indicator.mjs';

/** RSS or RDF items, read as text on purpose: no XML engine, so no external entities and no expansion bombs. */
export function feed(xml, max = 60) {
  const out = [],
    s = String(xml);
  for (
    let z = s.indexOf('</item>'), from = 0;
    z >= 0 && out.length < max;
    from = z + 7, z = s.indexOf('</item>', from)
  ) {
    const chunk = s.slice(from, z),
      a = Math.max(chunk.lastIndexOf('<item>'), chunk.lastIndexOf('<item '));
    if (a < 0) continue;
    const item = chunk.slice(a);
    const tag = (n) => {
      const e = item.indexOf(`</${n}>`),
        o = e < 0 ? -1 : Math.max(item.indexOf(`<${n}>`), item.indexOf(`<${n} `)),
        g = o < 0 ? -1 : item.indexOf('>', o);
      if (g < 0 || g >= e) return '';
      const v = item.slice(g + 1, e).trim();
      return v.startsWith('<![CDATA[') && v.endsWith(']]>') ? v.slice(9, -3) : v;
    };
    out.push({
      title: tag('title'),
      link: decode(tag('link')),
      body: tag('description'),
      date: tag('pubDate') || tag('dc:date'),
    });
  }
  return out;
}

/** Regular files of a .tar.gz, in memory: nothing is ever written to disk, so no path can escape. */
export function* untar(gz, { max = 60e6, pick = () => true } = {}) {
  const b = gunzipSync(gz, { maxOutputLength: max });
  let long = '';
  for (let o = 0; o + 512 <= b.length;) {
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
      if (kind === '0' && size < 5e6 && pick(name))
        yield { name: name.replace(/^[^/]*\//, ''), text: () => data.toString('utf8') };
    }
    o += 512 + Math.ceil(size / 512) * 512;
  }
}
