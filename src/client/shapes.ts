/** Arrangements of points: clusters, helix, towers, planet. Each takes real items and gives every one its place. */
import { spot } from './spots';
import { rnd, type Shape, type V3 } from './scene';

export const C = {
  white: [1, 0.93, 0.86],
  red: [1, 0.24, 0.26],
  deep: [0.78, 0.12, 0.42],
  cyan: [0.2, 0.86, 0.55],
  violet: [0.6, 0.47, 1],
  orange: [1, 0.52, 0.13],
  green: [0.2, 0.85, 0.55],
  gold: [0.95, 0.74, 0.2],
  teal: [0.71, 0.86, 0.23],
  pink: [1, 0.36, 0.75],
  ice: [0.88, 1, 0.93],
  blue: [0.1, 0.64, 0.37],
} satisfies Record<string, V3>;
const gauss = (n: number) => (rnd(n) + rnd(n + 0.31) + rnd(n + 0.62) - 1.5) * 0.9;
type Paint = (i: number) => [V3, size: number, glow: number];
const colours = (n: number, paint: Paint) => {
  const col = new Float32Array(n * 4),
    size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [c, s, g] = paint(i);
    col.set([...c, g], i * 4);
    size[i] = s;
  }
  return { col, size };
};

/** Little galaxies, the biggest in the middle: one per value of `key`. */
export function clusters(
  id: string,
  label: string,
  n: number,
  key: (i: number) => string,
  name: (k: string) => string,
  paint: Paint,
  sub: (n: number) => string,
  tags = 14,
): Shape {
  const m = new Map<string, number[]>(),
    { col, size } = colours(n, paint),
    pos = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) (m.get(key(i)) ?? m.set(key(i), []).get(key(i))!).push(i);
  const l = [...m].sort((a, b) => b[1].length - a[1].length);
  let area = 0;
  const put = l.map(([k, v], i) => {
    const r = 0.02 + 0.0125 * Math.sqrt(v.length);
    const R = i ? Math.sqrt(area) * 1.42 + r * 0.45 : 0;
    area += r * r * 1.5;
    return { k, v, r, R, a: i * 2.39996 };
  });
  const far = Math.max(...put.map((p) => p.R + p.r), 0.4),
    K = 1.12 / far;
  for (const p of put) {
    const x = Math.cos(p.a) * p.R * K,
      z = Math.sin(p.a) * p.R * K,
      y = -0.12 + gauss(p.a) * 0.1,
      r = p.r * K;
    p.v.forEach((i, j) => {
      const u = Math.sqrt((j + 0.5) / p.v.length),
        a = j * 2.39996 + u * 1.6,
        w = r * u;
      pos.set([x + Math.cos(a) * w, y + gauss(i + 0.13) * r * 0.42 * (1.15 - u), z + Math.sin(a) * w, size[i]], i * 4);
    });
  }
  return {
    id,
    label,
    pos,
    col,
    pitch: 0.72,
    tags: put
      .slice(0, tags)
      .filter((p) => p.k)
      .map((p) => ({
        p: [Math.cos(p.a) * p.R * K, -0.1 + p.r * K * 0.3, Math.sin(p.a) * p.R * K],
        text: name(p.k),
        sub: sub(p.v.length),
      })),
  };
}
/** Time as a spring: one turn is one week, the present at the top. */
export function helix(
  id: string,
  label: string,
  times: number[],
  paint: Paint,
  tag: (t: number) => string,
  now = Date.now(),
): Shape {
  const n = times.length,
    { col, size } = colours(n, paint),
    pos = new Float32Array(n * 4),
    old = Math.max(7 * 864e5, now - Math.min(...times)),
    Y = (t: number) => 0.8 - 1.42 * ((now - t) / old),
    A = (t: number) => ((now - t) / (7 * 864e5)) * 6.283;
  times.forEach((t, i) => {
    const r = 0.74 + gauss(i) * 0.13,
      a = A(t);
    pos.set([Math.cos(a) * r, Y(t) + gauss(i + 0.4) * 0.035, Math.sin(a) * r, size[i]], i * 4);
  });
  const w: number[] = [],
    K = 260;
  for (let i = 0; i < K; i++)
    for (const j of [i, i + 1]) {
      const t = now - (old * j) / K,
        a = A(t);
      w.push(Math.cos(a) * 0.74, Y(t), Math.sin(a) * 0.74, ...C.blue, 0.42, 1 - (j / K) * 6 + 6);
    }
  const step = Math.max(1, Math.round(old / 864e5 / 7 / 6)),
    tags = Array.from({ length: 7 }, (_, i) => now - i * step * 7 * 864e5)
      .filter((t) => t >= now - old)
      .map((t) => ({ p: [Math.cos(A(t)) * 0.98, Y(t), Math.sin(A(t)) * 0.98] as V3, text: tag(t) }));
  return { id, label, pos, col, wires: new Float32Array(w), tags, pitch: 0.26, yaw: -1.3 };
}
/** Towers standing on a floor. `cell` gives the place on the floor (0–1, 0–1); points of the same place pile up. */
export function towers(
  id: string,
  label: string,
  n: number,
  cell: (i: number) => [number, number, string],
  paint: Paint,
  o: { w: number; d: number; step: number; per: number; spread: number; high?: number; base?: number; pitch?: number },
): Shape {
  const { col, size } = colours(n, paint),
    pos = new Float32Array(n * 4),
    pile = new Map<string, number>();
  // No tower taller than `high`: the floors get thinner for all, so heights still compare.
  const all = new Map<string, number>();
  let top = 1;
  for (let i = 0; i < n; i++) {
    const k = cell(i)[2],
      c = (all.get(k) ?? 0) + 1;
    all.set(k, c);
    top = Math.max(top, c);
  }
  const step = Math.min(o.step, (o.high ?? 1.7) / Math.ceil(top / o.per));
  for (let i = 0; i < n; i++) {
    const [u, v, k] = cell(i),
      j = pile.get(k) ?? 0;
    pile.set(k, j + 1);
    const q = j % o.per,
      s = Math.ceil(Math.sqrt(o.per)),
      dx = o.per > 1 ? ((q % s) / (s - 1) - 0.5) * o.spread : 0,
      dz = o.per > 1 ? (Math.floor(q / s) / (s - 1) - 0.5) * o.spread : 0;
    pos.set(
      [(u - 0.5) * o.w + dx, (o.base ?? -0.95) + (Math.floor(j / o.per) + 0.5) * step, (v - 0.5) * o.d + dz, size[i]],
      i * 4,
    );
  }
  return { id, label, pos, col, pitch: o.pitch ?? 0.5 };
}
/** Curve that keeps neighbours together: consecutive addresses stay side by side on the floor. */
export function hilbert(side: number, d: number): [number, number] {
  let x = 0,
    y = 0;
  for (let s = 1, t = d; s < side; s *= 2) {
    const rx = 1 & (t / 2),
      ry = 1 & (t ^ rx);
    if (!ry) {
      if (rx) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    t = Math.floor(t / 4);
  }
  return [x, y];
}
let land: Promise<Float32Array> | null = null;
const G = 0.72;
const on = (lat: number, lon: number, r: number): V3 => {
  const a = (lat * Math.PI) / 180,
    b = (lon * Math.PI) / 180;
  return [Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r];
};
/** The continents as faint dots, read from the same picture the globe uses to know which country is where. */
const continents = () =>
  (land ??= (async () => {
    const b = await createImageBitmap(await (await fetch('/data/countries.png')).blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      }),
      c = document.createElement('canvas'),
      out: number[] = [];
    c.width = 720;
    c.height = 360;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingEnabled = false;
    x.drawImage(b, 0, 0, 720, 360);
    const d = x.getImageData(0, 0, 720, 360).data;
    for (let lat = -58; lat < 84; lat += 1.55)
      for (let lon = -180, s = 1.55 / Math.max(0.12, Math.cos((lat * Math.PI) / 180)); lon < 180; lon += s)
        if (d[(Math.floor((90 - lat) * 2) * 720 + Math.floor((lon + 180) * 2)) * 4])
          out.push(...on(lat, lon, G), 1.35, 0.13, 0.3, 0.5, 0);
    return new Float32Array(out);
  })().catch(() => new Float32Array(0)));
/** Every item above its country, never at an exact place: the more there are, the higher the beam. */
export async function planet(
  id: string,
  label: string,
  n: number,
  cc: (i: number) => string | null,
  paint: Paint,
  name: (c: string) => string,
  sub: (n: number) => string,
): Promise<Shape> {
  const { col, size } = colours(n, paint),
    pos = new Float32Array(n * 4),
    m = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const c = cc(i),
      k = c && spot.has(c) ? c : '';
    (m.get(k) ?? m.set(k, []).get(k)!).push(i);
  }
  const l = [...m].filter(([k]) => k).sort((a, b) => b[1].length - a[1].length),
    top = l[0]?.[1].length ?? 1;
  for (const [c, v] of l) {
    const s = spot.get(c)!,
      h = 0.03 + 0.5 * Math.sqrt(v.length / top),
      per = Math.max(5, Math.ceil(v.length / 46)),
      layers = Math.ceil(v.length / per);
    v.forEach((i, j) => {
      const q = j % per,
        r = Math.sqrt((q + 0.5) / per) * (0.35 + Math.min(3.2, 0.42 * Math.sqrt(per))),
        a = q * 2.39996,
        lat = s.lat + Math.sin(a) * r,
        p = on(
          lat,
          s.lon + (Math.cos(a) * r) / Math.max(0.3, Math.cos((lat * Math.PI) / 180)),
          G + 0.01 + (h * (Math.floor(j / per) + 0.5)) / layers,
        );
      pos.set([...p, size[i]], i * 4);
    });
  }
  // Those without a known country form a ring round the planet: not hidden, not placed at random on a map.
  (m.get('') ?? []).forEach((i) => {
    const a = rnd(i) * 6.283,
      r = 1.14 + gauss(i) * 0.05;
    pos.set([Math.cos(a) * r, gauss(i + 0.2) * 0.02, Math.sin(a) * r, size[i] * 0.8], i * 4);
  });
  return {
    id,
    label,
    pos,
    col,
    decor: await continents(),
    pitch: 0.36,
    yaw: -0.1,
    tags: l.slice(0, 12).map(([c, v]) => {
      const s = spot.get(c)!;
      return { p: on(s.lat, s.lon, G + 0.05 + 0.5 * Math.sqrt(v.length / top)), text: name(c), sub: sub(v.length) };
    }),
  };
}
export const lines = (l: [V3, V3, V3, number, number?][]) =>
  new Float32Array(
    l.flatMap(([a, b, c, o, f]) => [
      ...a,
      ...c,
      o,
      f === undefined ? -1 : f,
      ...b,
      ...c,
      o,
      f === undefined ? -1 : f + 1,
    ]),
  );
/** Points that repel each other and lines that pull: linked things end up close. Fixed number of steps, so a fixed cost. */
export function network(n: number, links: [number, number][], steps = 130) {
  const p = Array.from({ length: n }, (_, i): V3 => {
      const u = 1 - (2 * (i + 0.5)) / n,
        s = Math.sqrt(1 - u * u),
        a = i * 2.39996;
      return [s * Math.cos(a), u, s * Math.sin(a)];
    }),
    deg = new Float32Array(n);
  for (const [a, b] of links) {
    deg[a]++;
    deg[b]++;
  }
  for (let s = 0; s < steps; s++) {
    const heat = 0.09 * (1 - s / steps),
      f = new Float64Array(n * 3);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const x = p[i][0] - p[j][0],
          y = p[i][1] - p[j][1],
          z = p[i][2] - p[j][2],
          q = 0.0032 / (x * x + y * y + z * z + 0.002);
        f[i * 3] += x * q;
        f[i * 3 + 1] += y * q;
        f[i * 3 + 2] += z * q;
        f[j * 3] -= x * q;
        f[j * 3 + 1] -= y * q;
        f[j * 3 + 2] -= z * q;
      }
    for (const [a, b] of links)
      for (let k = 0; k < 3; k++) {
        const d = (p[b][k] - p[a][k]) * 0.16;
        f[a * 3 + k] += d / Math.sqrt(deg[a]);
        f[b * 3 + k] -= d / Math.sqrt(deg[b]);
      }
    for (let i = 0; i < n; i++) {
      const g = Math.hypot(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]) || 1,
        m = Math.min(heat, g) / g;
      for (let k = 0; k < 3; k++) p[i][k] = p[i][k] * 0.985 + f[i * 3 + k] * m;
    }
  }
  const r = p.map((q) => Math.hypot(...q)).sort((a, b) => a - b)[Math.floor(n * 0.94)] || 1;
  return {
    p: p.map((q) => {
      const l = Math.hypot(...q),
        k = Math.min(1.25, l / r) / (l || 1);
      return [q[0] * k * 0.98, q[1] * k * 0.86, q[2] * k * 0.98] as V3;
    }),
    deg,
  };
}
