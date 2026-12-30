/** What an indicator is, and the one spelling under which it is indexed. Same file for the collection and for the browser. */
const IP4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/;
/** Public IPv4 only: private, reserved, loopback and multicast ranges are mistakes or traps. */
export function ip4(s) {
  if (!IP4.test(s)) return '';
  const [a, b, c] = s.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254))
    return '';
  if (
    (a === 172 && b >= 16 && b < 32) ||
    (a === 192 && (b === 168 || (b === 0 && c === 2))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  )
    return '';
  return s.split('.').map(Number).join('.');
}
/** IPv6 as a number, or null. The browser already knows how to read every spelling. */
export function v6(s) {
  if (!/^[\da-f:.]{2,45}$/i.test(s) || !s.includes(':')) return null;
  let h;
  try {
    h = new URL(`http://[${s}]/`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  const [a, b] = h.split('::'),
    left = a ? a.split(':') : [],
    right = b ? b.split(':') : [],
    all = b === undefined ? left : [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return all.reduce((n, x) => (n << 16n) | BigInt(`0x${x}`), 0n);
}
/** Public IPv6 in its shortest spelling, or ''. Only 2000::/3 is routed; documentation and tunnel ranges are left out. */
export function ip6(s) {
  const n = v6(s);
  if (n === null || n >> 125n !== 1n) return '';
  const top = n >> 96n;
  if (top === 0x20010db8n || top === 0x20010000n || n >> 112n === 0x2002n || n >> 108n === 0x3fff0n) return '';
  return new URL(`http://[${s}]/`).hostname.slice(1, -1);
}
export const refang = (s) =>
  String(s)
    .trim()
    .replace(/^h[xt]{2}p/i, 'http')
    .replace(/\[(?:\.|dot)\]|\(\.\)|\{\.\}/gi, '.')
    .replace(/\[:\]/g, ':')
    .replace(/\[:\/\/\]/g, '://');
export function indicator(raw) {
  if (String(raw).length > 4096) return null;
  const s = refang(raw);
  if (!s || s.length > 2048) return null;
  const low = s.toLowerCase();
  if (/^[\da-f]{32}$/.test(low)) return { kind: 'md5', value: low };
  if (/^[\da-f]{40}$/.test(low)) return { kind: 'sha1', value: low };
  if (/^[\da-f]{64}$/.test(low)) return { kind: 'sha256', value: low };
  if (/^cve-\d{4}-\d{4,7}$/.test(low)) return { kind: 'cve', value: low.toUpperCase() };
  const ip = ip4(s.replace(/:\d{1,5}$/, ''));
  if (ip) return { kind: 'ip', value: ip };
  const six = ip6(s.replace(/^\[|\](:\d{1,5})?$/g, ''));
  if (six) return { kind: 'ip', value: six };
  if (/^https?:\/\//.test(low))
    try {
      const u = new URL(s);
      return u.hostname.includes('.')
        ? { kind: 'url', value: `${u.hostname}${u.port ? `:${u.port}` : ''}${u.pathname}${u.search}` }
        : null;
    } catch {
      return null;
    }
  if (/^(?=.{4,253}$)(?:[a-z\d_](?:[a-z\d_-]{0,61}[a-z\d])?\.)+(?:[a-z]{2,24}|xn--[a-z\d-]{2,59})$/.test(low))
    return { kind: 'domain', value: low };
  return null;
}
