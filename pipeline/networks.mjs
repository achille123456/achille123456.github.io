/** Who announces an address: operator number, operator name, country of registration. Tables built by scripts/make-networks.mjs. */
import { gunzipSync } from 'node:zlib';
import codes from '../src/data/ip-codes.mjs';
import { ISO } from './countries.mjs';
import { v6 } from './indicator.mjs';

/** Index of the last start that is not after q. */
function find(l, q) {
  let lo = 0,
    hi = l.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (l[m] <= q) lo = m;
    else hi = m - 1;
  }
  return lo;
}
export function networks(bin4, net) {
  const v = new DataView(bin4.buffer, bin4.byteOffset, bin4.byteLength),
    n = v.getUint32(0, true),
    start = Uint32Array.from({ length: n }, (_, i) => v.getUint32(4 + i * 4, true)),
    land = (i) => (ISO.has(codes[i]) ? codes[i] : null);
  let T = null;
  if (net) {
    const b = new Uint8Array(gunzipSync(net)).buffer,
      [x, y, z] = new Uint32Array(b, 0, 3);
    let o = 16;
    const take = (A, k) => {
        const a = new A(b, o, k);
        o += a.byteLength;
        return a;
      },
      sum = (a, zero) => {
        for (let i = 0, s = zero; i < a.length; i++) a[i] = s += a[i];
        return a;
      };
    const a6 = sum(take(BigUint64Array, x), 0n),
      c6 = sum(take(BigUint64Array, y), 0n),
      a4 = sum(take(Uint32Array, z), 0);
    T = { a6, c6, a4, i4: take(Uint32Array, z), i6: take(Uint32Array, x), k6: take(Uint32Array, y) };
    T.names = JSON.parse(new TextDecoder().decode(new Uint8Array(b, o)));
  }
  const number = (ip) => ip.split('.').reduce((a, x) => a * 256 + Number(x), 0);
  return {
    /** Country code, or null. */
    where(ip) {
      if (!ip.includes(':')) return land(v.getUint8(4 + n * 4 + find(start, number(ip))));
      return T ? land(T.k6[find(T.c6, v6(ip) >> 64n)]) : null;
    },
    /** [number, name], or null when nobody announces the address. */
    who(ip) {
      if (!T) return null;
      const i = ip.includes(':') ? T.i6[find(T.a6, v6(ip) >> 64n)] : T.i4[find(T.a4, number(ip))];
      return i ? T.names[i] : null;
    },
  };
}
