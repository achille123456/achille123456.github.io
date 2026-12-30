/**
 * node scripts/make-networks.mjs <folder with the two unpacked packages>
 * Builds src/data/net.bin.gz: which operator announces an address (IPv4 and IPv6), and the country of IPv6 ranges.
 * Source: IPtoASN, public domain, from the npm packages @ip-location-db/iptoasn-asn and iptoasn-country.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import codes from '../src/data/ip-codes.mjs';
import { v6 } from '../pipeline/indicator.mjs';

const dir = process.argv[2],
  rows = (f) =>
    readFileSync(`${dir}/${f}`, 'utf8')
      .trim()
      .split('\n')
      .map((l) => {
        const [a, b, c, ...d] = l.split(',');
        return [a, b, c, d.join(',').replace(/^"|"$/g, '').replaceAll('""', '"')];
      });
const names = new Map(),
  index = (asn, name) => {
    if (!names.has(asn)) names.set(asn, [names.size + 1, name.slice(0, 48).trim()]);
    return names.get(asn)[0];
  };
const n4 = (s) => s.split('.').reduce((a, x) => a * 256 + Number(x), 0),
  n6 = (s) => v6(s) >> 64n;
/** Ranges become a list of starts; a hole gets the value 0. Neighbours with the same value are merged. */
function starts(list, one, zero) {
  const out = [];
  let end = null;
  for (const [a, b, v] of list) {
    if (end !== null && a > end + one) out.push([end + one, 0]);
    if (!out.length || out.at(-1)[1] !== v) out.push([a, v]);
    end = b;
  }
  out.push([end + one, 0]);
  return out[0][0] > zero ? [[zero, 0], ...out] : out;
}
const a4 = starts(
    rows('a/package/iptoasn-asn-ipv4.csv').map(([a, b, c, d]) => [n4(a), n4(b), index(c, d)]),
    1,
    0,
  ),
  a6 = starts(
    rows('a/package/iptoasn-asn-ipv6.csv')
      .map(([a, b, c, d]) => [n6(a), n6(b), index(c, d)])
      .filter((r, i, l) => !i || r[0] > l[i - 1][0]),
    1n,
    0n,
  ),
  c6 = starts(
    rows('c/package/iptoasn-country-ipv6.csv')
      .map(([a, b, c]) => [n6(a), n6(b), Math.max(0, codes.indexOf(c))])
      .filter((r, i, l) => !i || r[0] > l[i - 1][0]),
    1n,
    0n,
  );
const asns = JSON.stringify([[0, ''], ...[...names].map(([a, [, n]]) => [Number(a), n])]);
const u32 = (l) => Buffer.from(Uint32Array.from(l).buffer),
  u64 = (l) => Buffer.from(BigUint64Array.from(l).buffer);
// Differences between neighbours compress far better than the values themselves.
const step = (l, zero) => l.map((x, i) => x - (i ? l[i - 1] : zero));
const parts = [
  u64(
    step(
      a6.map((r) => r[0]),
      0n,
    ),
  ),
  u64(
    step(
      c6.map((r) => r[0]),
      0n,
    ),
  ),
  u32(
    step(
      a4.map((r) => r[0]),
      0,
    ),
  ),
  u32(a4.map((r) => r[1])),
  u32(a6.map((r) => r[1])),
  u32(c6.map((r) => r[1])),
  Buffer.from(asns),
];
const out = gzipSync(Buffer.concat([u32([a6.length, c6.length, a4.length, 0]), ...parts]), { level: 9 });
writeFileSync(new URL('../src/data/net.bin.gz', import.meta.url), out);
console.log(`${a4.length} + ${a6.length} ranges, ${names.size} operators, ${out.length} bytes`);
