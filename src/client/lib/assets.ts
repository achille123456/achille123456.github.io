/** What a reader owns, compared in the browser with what the site knows. Nothing typed here is ever sent. */
import { within } from './versions.ts';

const n4 = (s: string) => {
  const p = s.split('.');
  if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || Number(x) > 255)) return null;
  return p.reduce((n, x) => n * 256 + Number(x), 0);
};
export type Asset =
  | { kind: 'net'; text: string; from: number; to: number }
  | { kind: 'asn'; text: string; asn: number }
  | { kind: 'domain'; text: string }
  | { kind: 'bad'; text: string };
/** An IPv4 address, a range no wider than /16, a network number, or a domain. */
export function asset(line: string): Asset {
  const text = line
      .trim()
      .toLowerCase()
      .replace(/\[\.\]/g, '.')
      .slice(0, 253),
    as = text.match(/^as\s?(\d{1,10})$/),
    m = text.match(/^([\d.]+)(?:\/(\d{1,2}))?$/);
  if (as) return { kind: 'asn', text: `AS${as[1]}`, asn: Number(as[1]) };
  if (m) {
    const n = n4(m[1]),
      bits = m[2] === undefined ? 32 : Number(m[2]);
    if (n === null || bits < 16 || bits > 32) return { kind: 'bad', text };
    const size = 2 ** (32 - bits),
      from = Math.floor(n / size) * size;
    return { kind: 'net', text, from, to: from + size - 1 };
  }
  const d = text
    .replace(/^https?:\/\//, '')
    .replace(/[/:?#].*$/, '')
    .replace(/\.$/, '');
  return /^(?=.{4,253}$)(?:[a-z\d_](?:[a-z\d_-]{0,61}[a-z\d])?\.)+[a-z][a-z\d-]{1,62}$/.test(d)
    ? { kind: 'domain', text: d }
    : { kind: 'bad', text };
}
export const inNet = (ip: string, a: { from: number; to: number }) => {
  const n = n4(ip);
  return n !== null && n >= a.from && n <= a.to;
};
/** The domain itself or one under it, never one that merely ends with the same letters. */
export const under = (x: string | null | undefined, d: string) => {
  const s = x
    ?.toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/:?#].*$/, '')
    .replace(/^www\./, '');
  return !!s && (s === d || s.endsWith(`.${d}`));
};
const words = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z\d.+]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
/** "Cisco ASA 9.16.2": every word must be in the name of the vendor, the product or the flaw; the version is kept apart. */
export function wanted(line: string) {
  const all = words(line.slice(0, 200)),
    version = all.length > 1 && /^v?\d+(\.\d+)+$/.test(all.at(-1)!) ? all.at(-1)!.replace(/^v/, '') : null;
  return { words: version ? all.slice(0, -1) : all, version };
}
export function concerns<F extends { ve: string; p: string; n?: string; ver?: string[] }>(line: string, flaws: F[]) {
  const q = wanted(line);
  // One or two letters would match by chance.
  if (!q.words.some((w) => w.length > 2)) return { version: q.version, hits: [] as { flaw: F; inside: boolean }[] };
  return {
    version: q.version,
    hits: flaws
      .filter((f) => {
        const has = new Set(words(`${f.ve} ${f.p} ${f.n ?? ''}`));
        return q.words.every((w) => has.has(w));
      })
      .map((flaw) => ({ flaw, inside: !!q.version && within(q.version, flaw.ver) })),
  };
}
