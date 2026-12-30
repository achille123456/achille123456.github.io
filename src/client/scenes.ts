/** The 3D scene of each page. */
import { sector } from '../i18n';
import type { Claim, Ev, Ip, Knowledge, News, Series, Source, Vuln } from './lib/data';
import { groupName, headline } from './lib/events';

import { ago, dayShort, defang, lang, num, pct, place, SOURCE, t } from './lib/fmt';
import { sky, type V3 } from './scene';
import { C, clusters, helix, hilbert, lines, network, planet, towers } from './shapes';

const age = (iso: string) => (Date.now() - Date.parse(iso)) / 864e5;
const fresh = (d: number): [V3, number, number] =>
  d < 1 ? [C.white, 5.6, 1] : d < 7 ? [C.red, 4, 0.6] : [C.deep, 3.1, 0.3];
const hue = (c: V3) => {
  if (sky) sky.hue = c;
};

export async function victims(all: Claim[], open: (c: Claim) => void) {
  if (!sky?.ok) return;
  hue([0.9, 0.16, 0.24]);
  const l = all.filter((c) => age(c[1]) < 60).slice(0, 9000),
    n = l.length,
    paint = (i: number) => fresh(age(l[i][1]));
  sky.show({
    note: t('z_ransom', { n: num(n) }),
    shapes: [
      clusters('g', t('z_group'), n, (i) => l[i][3], groupName, paint, num),
      await planet('p', t('z_earth'), n, (i) => l[i][6], paint, place, num),
      clusters(
        's',
        t('z_sector'),
        n,
        (i) => l[i][7] ?? '',
        (k) => sector(lang, k),
        paint,
        num,
      ),
      helix(
        't',
        t('z_time'),
        l.map((c) => Date.parse(c[1])),
        paint,
        dayShort,
      ),
    ],
    tip: (i) => {
      const c = l[i];
      return [
        c[4] ?? t('r_masked'),
        [t('k_group'), groupName(c[3])],
        ...(c[6] ? [[t('f_country'), place(c[6])] as [string, string]] : []),
        [t('k_pub'), ago(c[1])],
      ];
    },
    pick: (i) => open(l[i]),
  });
}
export async function addresses(rows: Ip[], go: (r: Ip) => void) {
  if (!sky?.ok) return;
  hue([0.1, 0.6, 0.95]);
  const v = (s: string) => s.split('.').reduce((a, x) => a * 256 + Number(x), 0),
    l = rows
      .filter((r) => !r[0].includes(':')) // IPv6 does not fit on this grid
      .map((r) => [v(r[0]), r] as const)
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1]),
    n = l.length;
  const paint = (i: number): [V3, number, number] => {
    const [, , b, , , , conf] = l[i];
    return [
      b & 4 ? C.violet : b & 8 ? C.orange : b & 3 ? C.cyan : b & 32 ? C.pink : C.blue,
      1.9 + conf / 60,
      conf >= 90 ? 0.7 : 0.1,
    ];
  };
  const cell = (i: number): [number, number, string] => {
    const [a, b] = l[i][0].split('.').map(Number),
      [x, y] = hilbert(16, a),
      [p, q] = hilbert(16, b),
      X = (x * 16 + p) >> 2,
      Y = (y * 16 + q) >> 2;
    return [(X + 0.5) / 64, (Y + 0.5) / 64, `${X},${Y}`];
  };
  sky.show({
    note: t('z_ips', { n: num(n) }),
    shapes: [
      towers('c', t('z_space'), n, cell, paint, {
        w: 2.1,
        d: 2.1,
        step: 0.021,
        high: 1.5,
        per: 4,
        spread: 0.017,
        pitch: 0.55,
      }),
      await planet('p', t('z_earth'), n, (i) => l[i][1], paint, place, num),
    ],
    tip: (i) => [
      defang(l[i][0]),
      [t('f_country'), l[i][1] ? place(l[i][1]!) : '–'],
      [t('f_conf'), `${l[i][6]}/100`],
      ...(l[i][3] ? [[t('x_what'), l[i][3].slice(0, 40)] as [string, string]] : []),
    ],
    pick: (i) => go(l[i]),
  });
}
export function flaws(all: Vuln[], open: (v: Vuln) => void) {
  if (!sky?.ok) return;
  hue([0.14, 0.75, 0.5]);
  const l = all.filter((v) => v.s !== null),
    n = l.length,
    d = (v: Vuln) => Date.parse(v.a ?? v.pub ?? '2022-01-01'),
    old = Date.parse('2021-10-01'),
    span = Date.now() - old;
  const paint = (i: number): [V3, number, number] => {
    const v = l[i];
    return [
      v.r ? C.red : v.k ? C.gold : C.ice,
      age(v.a ?? v.pub ?? '2022') < 30 ? 5 : 3.1,
      age(v.a ?? v.pub ?? '2022') < 30 ? 0.9 : 0.25,
    ];
  };
  const pos = new Float32Array(n * 4),
    col = new Float32Array(n * 4);
  l.forEach((v, i) => {
    const [c, s, g] = paint(i),
      j = ((i * 0.618) % 1) - 0.5;
    pos.set(
      [
        ((v.s! - 6.5) / 3.5) * 0.92 + j * 0.05,
        -0.62 + (v.e ?? 0) * 1.32,
        -0.68 + 1.36 * Math.max(0, (d(v) - old) / span) + (((i * 0.414) % 1) - 0.5) * 0.04,
        s,
      ],
      i * 4,
    );
    col.set([...c, g], i * 4);
  });
  const X = 0.96,
    Z = 0.71,
    Y0 = -0.65,
    Y1 = 0.73,
    frame: [V3, V3][] = [
      [
        [-X, Y0, -Z],
        [X, Y0, -Z],
      ],
      [
        [-X, Y0, Z],
        [X, Y0, Z],
      ],
      [
        [-X, Y0, -Z],
        [-X, Y0, Z],
      ],
      [
        [X, Y0, -Z],
        [X, Y0, Z],
      ],
      [
        [-X, Y0, -Z],
        [-X, Y1, -Z],
      ],
      [
        [X, Y0, -Z],
        [X, Y1, -Z],
      ],
      [
        [-X, Y1, -Z],
        [X, Y1, -Z],
      ],
      [
        [X, Y1, -Z],
        [X, Y1, Z],
      ],
      [
        [X, Y0, Z],
        [X, Y1, Z],
      ],
    ];
  sky.show({
    note: t('z_vulns', { n: num(n) }),
    shapes: [
      {
        id: 'r',
        label: t('z_risk'),
        pos,
        col,
        wires: lines(frame.map(([a, b]) => [a, b, C.blue, 0.3])),
        pitch: 0.24,
        yaw: -0.5,
        tags: [
          { p: [X, Y0 + 0.02, -Z], text: 'CVSS 10', sub: t('z_severe') },
          { p: [-X, Y1 + 0.08, -Z], text: 'EPSS 100 %', sub: t('z_likely') },
          { p: [X, Y1 + 0.08, Z], text: t('z_now') },
        ],
      },
      clusters(
        'v',
        t('z_vendor'),
        n,
        (i) => l[i].ve,
        (k) => k,
        paint,
        num,
      ),
      helix(
        't',
        t('z_time'),
        l.map((v) => Math.max(Date.now() - 365 * 864e5, d(v))),
        paint,
        dayShort,
      ),
    ],
    tip: (i) => [
      l[i].c,
      [`${l[i].ve} ${l[i].p}`.slice(0, 44), ''],
      ['CVSS', l[i].s!.toFixed(1)],
      ...(l[i].e !== null ? [['EPSS', pct(l[i].e!, 1)] as [string, string]] : []),
    ],
    pick: (i) => open(l[i]),
  });
}
export function web(K: Knowledge, open: (id: string) => void) {
  if (!sky?.ok) return;
  hue([0.45, 0.35, 0.95]);
  const act = K.actors.filter((a) => a.s.length),
    use = new Map<string, number>();
  for (const a of act) for (const s of a.s) use.set(s, (use.get(s) ?? 0) + 1);
  // A tool used by one group ties nobody to anybody: left out here, listed in the group's file.
  const soft = K.soft.filter((s) => (use.get(s[0]) ?? 0) > 1),
    at = new Map(soft.map((s, i) => [s[0], act.length + i])),
    n = act.length + soft.length,
    links = act.flatMap((a, i) => a.s.filter((s) => at.has(s)).map((s) => [i, at.get(s)!] as [number, number]));
  const { p, deg } = network(n, links),
    pos = new Float32Array(n * 4),
    col = new Float32Array(n * 4);
  p.forEach((q, i) => {
    const g = i < act.length;
    pos.set([...q, (g ? 4.4 : 3) + Math.sqrt(deg[i]) * (g ? 0.55 : 0.6)], i * 4);
    col.set([...(g ? C.ice : C.violet), g ? 0.55 : 0.35], i * 4);
  });
  const big = act
    .map((a, i) => [a.name, i] as const)
    .sort((a, b) => deg[b[1]] - deg[a[1]])
    .slice(0, 16);
  sky.show({
    note: t('z_actors', { n: num(act.length), m: num(soft.length) }),
    shapes: [
      {
        id: 'n',
        label: '',
        pos,
        col,
        pitch: 0.2,
        wires: lines(links.map(([a, b], i) => [p[a], p[b], C.violet, 0.26, (i * 0.618) % 1])),
        tags: big.map(([text, i]) => ({ p: [p[i][0], p[i][1] + 0.05, p[i][2]], text })),
      },
    ],
    tip: (i) =>
      i < act.length
        ? [
            act[i].name,
            [t('a_from'), act[i].from ? place(act[i].from!) : t('a_unknown')],
            [t('a_tools'), num(act[i].s.length)],
          ]
        : [soft[i - act.length][1], [t('a_users', { n: use.get(soft[i - act.length][0])! }), '']],
    pick: (i) => {
      if (i < act.length) open(act[i].id);
    },
  });
}
/** The index as it is: 256 columns. Returns what opens one of them. */
export function vault(count: number[]) {
  if (!sky?.ok || !count.length) return () => {};
  hue([0.1, 0.65, 0.85]);
  const of: number[] = [],
    N = count.length,
    pos: number[] = [];
  count.forEach((c, s) => {
    const a = (s / N) * 6.28318,
      k = Math.max(1, Math.round(c / 10));
    for (let j = 0; j < k; j++) {
      of.push(s);
      pos.push(Math.sin(a) * 0.88, -0.56 + j * 0.036, Math.cos(a) * 0.88, 3.2);
    }
  });
  const paint = (hit = -1) =>
    new Float32Array(
      of.flatMap((s, i) => {
        const y = pos[i * 4 + 1] + 0.56;
        return s === hit
          ? [...C.white, 1]
          : hit >= 0
            ? [0.05, 0.2, 0.32, 0]
            : [0.12 + y * 0.3, 0.66 - y * 0.2, 0.95, 0.12];
      }),
    );
  sky.show({
    note: t('z_ioc'),
    shapes: [{ id: 'v', label: '', pos: new Float32Array(pos), col: paint(), pitch: 0.4 }],
    tip: (i) => [of[i].toString(16).padStart(2, '0'), [t('kd_ioc'), num(count[of[i]])]],
  });
  return (s: number) => sky!.paint(paint(s), -(s / N) * 6.28318);
}
export async function year(D: Series) {
  if (!sky?.ok) return;
  hue([0.85, 0.2, 0.4]);
  const l: [number, string | null][] = [];
  D.days.forEach((d, i) => {
    let left = D.ransom[i];
    for (const [c, n] of Object.entries(D.geo[d] ?? {})) for (let k = 0; k < n && left > 0; k++, left--) l.push([i, c]);
    while (left-- > 0) l.push([i, null]);
  });
  const n = l.length,
    t0 = Date.parse(D.days[0]),
    off = (new Date(t0).getUTCDay() + 6) % 7,
    W = Math.ceil((D.days.length + off) / 7),
    top = Math.max(...D.ransom),
    days = new Map<number, number>();
  const high = l.map(([d]) => {
      const k = days.get(d) ?? 0;
      days.set(d, k + 1);
      return k / top;
    }),
    mixc = (k: number): V3 =>
      k < 0.35 ? [0.6 + k * 1.1, 0.24, 0.88 - k * 0.9] : k < 0.7 ? [1, 0.18 + k * 0.3, 0.34] : [1, 0.8, 0.62],
    paint = (i: number): [V3, number, number] => [mixc(high[i] * 1.5), 3, high[i] > 0.4 ? 0.7 : 0.25];
  const s = towers(
    'y',
    t('z_year'),
    n,
    (i) => {
      const d = l[i][0] + off,
        w = Math.floor(d / 7);
      return [(w + 0.5) / W, ((d % 7) + 0.5) / 7, String(d)];
    },
    paint,
    { w: 2.3, d: 1.1, step: 0.06, high: 1.35, base: -0.6, per: 4, spread: 0.022, pitch: 0.34 },
  );
  s.yaw = -0.35;
  s.tags = [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const i = Math.round(k * (D.days.length - 1));
    return { p: [(k - 0.5) * 2.3, -0.66, 0.68], text: dayShort(D.days[i]) };
  });
  sky.show({
    note: t('z_analytics', { n: num(n) }),
    shapes: [s, await planet('p', t('z_earth'), n, (i) => l[i][1], paint, place, num)],
    tip: (i) => [
      dayShort(D.days[l[i][0]]),
      [t('n_ransom'), num(D.ransom[l[i][0]])],
      ...(l[i][1] ? [[t('f_country'), place(l[i][1]!)] as [string, string]] : []),
    ],
  });
}
const KIND: Record<Ev['type'], V3> = {
  ransom: C.red,
  incident: C.pink,
  kev: C.gold,
  cve: C.gold,
  advisory: C.cyan,
  report: C.violet,
  apt: C.white,
  malware: C.violet,
  ot: C.teal,
  pkg: C.orange,
  c2: C.violet,
};
export async function timeline(all: Ev[], open: (e: Ev) => void, one = false) {
  if (!sky?.ok || !all.length) return;
  hue(one ? [0.9, 0.2, 0.3] : [0.16, 0.5, 0.95]);
  const n = all.length,
    paint = (i: number): [V3, number, number] => {
      const d = age(all[i].pub);
      return [d < 1 ? C.white : KIND[all[i].type], (d < 1 ? 5.2 : 3.3) + (one ? 1.4 : 0), d < 1 ? 1 : 0.35];
    },
    spring = helix(
      't',
      t('z_time'),
      all.map((e) => Date.parse(e.pub)),
      paint,
      dayShort,
    );
  sky.show({
    note: t(one ? 'z_country' : 'z_incidents', { n: num(n) }),
    shapes: one
      ? [spring]
      : [
          spring,
          clusters(
            'k',
            t('z_type'),
            n,
            (i) => all[i].type,
            (k) => t(`e_${k as Ev['type']}`),
            paint,
            num,
          ),
          await planet('p', t('z_earth'), n, (i) => all[i].cc, paint, place, num),
        ],
    tip: (i) => [headline(all[i]).slice(0, 90), [t(`e_${all[i].type}`), ago(all[i].pub)]],
    pick: (i) => open(all[i]),
  });
}
export function streams(all: Source[]) {
  if (!sky?.ok) return;
  hue([0.12, 0.7, 0.75]);
  const l = all.filter((s) => s.status !== 'refused' && s.status !== 'off'),
    pos: number[] = [],
    col: number[] = [],
    of: number[] = [],
    wires: Parameters<typeof lines>[0] = [],
    tags: { p: V3; text: string; sub?: string }[] = [];
  l.forEach((s, i) => {
    const a = i * 2.39996,
      u = 1 - (2 * (i + 0.5)) / l.length,
      q = Math.sqrt(1 - u * u * 0.7),
      c: V3 = [Math.cos(a) * q * 0.98, u * 0.72, Math.sin(a) * q * 0.98],
      good = s.status === 'ok',
      k = Math.round(14 + 26 * Math.log10(1 + (s.n ?? 0))),
      r = 0.025 + k / 1500;
    for (let j = 0; j < k; j++) {
      const y = 1 - (2 * (j + 0.5)) / k,
        w = Math.sqrt(1 - y * y),
        b = j * 2.39996;
      pos.push(c[0] + Math.cos(b) * w * r, c[1] + y * r, c[2] + Math.sin(b) * w * r, 2.6);
      col.push(...(good ? C.cyan : C.red), 0.25);
      of.push(i);
    }
    for (const p of [0, 0.33, 0.66]) wires.push([c, [0, 0, 0], good ? C.cyan : C.red, 0.2, p + ((i * 0.618) % 1)]);
    tags.push({ p: [c[0], c[1] + r + 0.03, c[2]], text: s.name, sub: s.n ? num(s.n) : undefined });
  });
  for (let j = 0; j < 320; j++) {
    const y = 1 - (2 * (j + 0.5)) / 320,
      w = Math.sqrt(1 - y * y),
      b = j * 2.39996;
    pos.push(Math.cos(b) * w * 0.13, y * 0.13, Math.sin(b) * w * 0.13, 2.4);
    col.push(...C.ice, 0.5);
    of.push(-1);
  }
  sky.show({
    note: t('z_sources'),
    shapes: [
      {
        id: 's',
        label: '',
        pos: new Float32Array(pos),
        col: new Float32Array(col),
        wires: lines(wires),
        tags,
        pitch: 0.28,
      },
    ],
    tip: (i) =>
      of[i] < 0
        ? ['Tellurion']
        : [l[of[i]].name, [t('o_records'), num(l[of[i]].n ?? 0)], [t('o_last'), l[of[i]].ok ? ago(l[of[i]].ok!) : '–']],
  });
}
export async function headlines(all: News[], name: (k: string) => string, open: (n: News) => void) {
  if (!sky?.ok || !all.length) return;
  hue([0.12, 0.6, 0.95]);
  const n = all.length,
    paint = (i: number): [V3, number, number] => {
      const d = age(all[i].at);
      return d < 1 ? [C.white, 6, 1] : d < 7 ? [C.cyan, 4.6, 0.6] : [C.blue, 3.6, 0.3];
    };
  sky.show({
    note: t('z_news', { n: num(n) }),
    shapes: [
      clusters('k', t('w_cat'), n, (i) => all[i].cat[0] ?? 'other', name, paint, num),
      helix(
        't',
        t('z_time'),
        all.map((x) => Date.parse(x.at)),
        paint,
        dayShort,
      ),
      await planet('p', t('z_earth'), n, (i) => all[i].cc, paint, place, num),
    ],
    tip: (i) => [all[i].title.slice(0, 90), [SOURCE[all[i].src] ?? all[i].src, ago(all[i].at)]],
    pick: (i) => open(all[i]),
  });
}
/** One tower per report, one point for five claims. Returns what lights a tower. */
export function pulse(l: { n: number; label: string; week: boolean }[], open: (i: number) => void) {
  if (!sky?.ok || !l.length) return () => {};
  hue([0.85, 0.2, 0.32]);
  const pos: number[] = [],
    of: number[] = [],
    rows = [l.filter((x) => x.week), l.filter((x) => !x.week)],
    top = Math.max(...l.map((x) => x.n), 1);
  const at = l.map((x): V3 => {
    const r = rows[x.week ? 0 : 1],
      i = r.indexOf(x);
    return [0.98 - (i / Math.max(1, r.length - 1)) * 1.96, -0.62, x.week ? 0.34 : -0.42];
  });
  l.forEach((x, i) => {
    const k = Math.ceil(x.n / 5),
      high = 1.25 * (x.n / top);
    for (let j = 0; j < k; j++) {
      const a = j * 2.39996,
        r = 0.028 * Math.sqrt((j % 9) / 8 + 0.15);
      pos.push(at[i][0] + Math.cos(a) * r, -0.6 + (high * j) / k, at[i][2] + Math.sin(a) * r, 3.4);
      of.push(i);
    }
  });
  const paint = (hit: number) =>
    new Float32Array(
      of.flatMap((i) => (i === hit ? [...C.white, 0.9] : l[i].week ? [...C.red, 0.25] : [...C.deep, 0.2])),
    );
  sky.show({
    note: t('z_reports'),
    shapes: [
      {
        id: 'r',
        label: '',
        pos: new Float32Array(pos),
        col: paint(0),
        pitch: 0.3,
        yaw: 0.28,
        tags: l.flatMap((x, i) =>
          i % 3 && x.week
            ? []
            : !x.week && (i - rows[0].length) % 3
              ? []
              : [{ p: [at[i][0], -0.7, at[i][2] + 0.1] as V3, text: x.label }],
        ),
      },
    ],
    tip: (i) => [l[of[i]].label, [t('l_ransom'), num(l[of[i]].n)]],
    pick: (i) => open(of[i]),
  });
  return (i: number) => sky!.paint(paint(i));
}
/** The flag, with the proportions set by the law of 25 April 1963. */
export function algeria() {
  if (!sky?.ok) return;
  hue([0.06, 0.55, 0.32]);
  const W = 168,
    H = 112,
    n = W * H,
    pos = new Float32Array(n * 4),
    col = new Float32Array(n * 4),
    R = 0.25, // radius of the crescent, in heights of the flag
    zoom = innerWidth > 900 ? 1.42 : 1.14;
  const ray = (x: number, y: number) => {
    const k = Math.PI / 5,
      a = Math.atan2(y, x),
      m = Math.abs(((((a + k) % (2 * k)) + 2 * k) % (2 * k)) - k),
      l = Math.hypot(x, y);
    return (l * Math.cos(m) - R / 2) * Math.sin(k / 2) + l * Math.sin(m) * Math.cos(k / 2) < 0;
  };
  for (let i = 0; i < n; i++) {
    const u = (i % W) / (W - 1),
      v = Math.floor(i / W) / (H - 1),
      x = (u - 0.5) * 1.5,
      y = 0.5 - v,
      red = (Math.hypot(x, y) < R && Math.hypot(x - R * 0.2415, y) > R * 0.8) || ray(x - R * 0.4045, y),
      c: V3 = red ? [0.95, 0.06, 0.2] : x < 0 ? [0.0, 0.62, 0.34] : [0.92, 0.95, 0.97];
    pos.set([x * zoom, y * zoom, (0.05 + 0.13 * u) * Math.sin(u * 8.5 - y * 1.3), red ? 3.5 : 3.1], i * 4);
    col.set([...c, red ? 0.35 : 0.12], i * 4);
  }
  const flag = { id: 'f', label: t('g_flag'), pos, col, pitch: 0.06, yaw: -0.3, wave: 0.15 };
  sky.show({ note: t('g_note', { n: num(n) }), shapes: [flag] });
}
