/**
 * Files behind the malware, campaign, ATT&CK, industrial, supply chain and regional pages, and behind the global
 * search. Every line comes from a source read by a connector; a link between two things exists only when a source
 * writes it, or when two sources give them the same name.
 */
import { isA, kindOf } from './connectors/threat.mjs';
import { INDUSTRY } from './sectors.mjs';
import { sha } from './clean.mjs';

const DAY = 864e5;
export const flat = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
const tally = (l) => {
  const m = new Map();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
};
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);

/** United Nations sub-regions, the Maghreb first: it is where this project comes from. */
export const AFRICA = {
  maghreb: ['DZ', 'MA', 'TN', 'LY', 'MR'],
  north: ['EG', 'SD', 'EH'],
  west: ['BJ', 'BF', 'CV', 'CI', 'GM', 'GH', 'GN', 'GW', 'LR', 'ML', 'NE', 'NG', 'SN', 'SL', 'TG'],
  central: ['AO', 'CM', 'CF', 'TD', 'CG', 'CD', 'GQ', 'GA', 'ST'],
  east: ['BI', 'KM', 'DJ', 'ER', 'ET', 'KE', 'MG', 'MW', 'MU', 'MZ', 'RW', 'SC', 'SO', 'SS', 'TZ', 'UG', 'ZM', 'ZW'],
  south: ['BW', 'SZ', 'LS', 'NA', 'ZA'],
};

// ── malware ───────────────────────────────────────────────────────────────
/** Names of families and groups that are also brands or first names: never recognised in a title. */
export const PLAIN =
  'silence empire havoc sliver mirage phantom matrix nexus exodus apollo gemini orion pegasus titan atlas cuba python windows linux android chrome office defender netcat powershell mythic covenant metasploit monster royal conti hive karma medusa hades ares zeus athena artemis nemesis trinity poison prince legion anubis cerberus kraken hydra everest abyss play akira discord telegram slack carbon marble comet cosmos bazar evolution storm domino chromium labubu copy-paste snake'.split(
    ' ',
  );
export function malware({ list, att, c2, groups, reports, actors, plain }) {
  const by = new Map(),
    names = new Map();
  const reach = (x, name) => {
    const k = flat(name);
    if (k.length > 2 && !names.has(k)) names.set(k, x);
  };
  for (const f of list) {
    const x = { n: f.n, k: f.k, a: f.a, w: f.w, r: f.r, y: f.y };
    by.set(flat(f.n), x);
    reach(x, f.n);
  }
  for (const f of by.values()) for (const a of f.a) reach(f, a);
  // One name, two things: a ransomware gang called Exodus is not the spyware for phones of the same name.
  const same = (x, s) => x && (x.k !== 'ransomware' || !s.what || /ransom|encrypt|extort|wip(e|ing)/i.test(s.what));
  const find = (s) => [by.get(flat(s.name)), ...s.alt.map((a) => by.get(flat(a)))].find((x) => same(x, s));
  const icsOnly = new Set(att.ics.map((s) => s.id));
  for (const s of [...att.soft, ...att.ics.filter((x) => !att.soft.some((y) => y.id === x.id))]) {
    let x = find(s);
    if (!x || x.s) {
      x = { n: s.name, k: '', a: [], w: '', r: [], y: '' };
      by.set(`${flat(s.name)} ${s.id}`, x);
      reach(x, s.name);
    }
    x.s = s.id;
    x.k ||= s.kind === 'tool' ? 'tool' : kindOf(s.what);
    if (s.what) x.w = s.what;
    x.a = [...new Set([...x.a, ...s.alt])].filter((a) => a !== x.n).slice(0, 8);
    x.os = s.os?.length ? s.os : undefined;
    if (icsOnly.has(s.id)) x.ot = 1;
    for (const a of s.alt) reach(x, a);
  }
  // Families of the ATT&CK matrix for phones.
  for (const s of att.mob ?? []) {
    let x = find(s);
    if (!x) {
      x = { n: s.name, k: '', a: s.alt.slice(0, 8), w: '', r: [], y: '' };
      by.set(`${flat(s.name)} ${s.id}`, x);
      reach(x, s.name);
    }
    if (!x.s) {
      x.s = s.id;
      if (s.what) x.w = s.what;
      x.os = s.os?.length ? s.os : undefined;
    }
    x.mob = 1;
  }
  const all = [...by.values()],
    spelt = new Set();
  for (const x of all) {
    // The description may say more than the list the name came from.
    if (x.k !== 'ransomware') x.k = isA(x.w) || x.k || kindOf(x.w);
    if (/\b(android|ios|iphone)\b/i.test(`${x.n} ${x.w.slice(0, 160)}`)) x.mob = 1;
    // Two families written the same way: the second one says what it is.
    if (spelt.has(x.n)) x.n = `${x.n} (${x.k || x.s || 'other'})`;
    spelt.add(x.n);
    if (/\b(ICS|SCADA|PLCs?|industrial control)\b/.test(x.w.slice(0, 300))) x.ot = 1;
  }
  for (const c of c2) {
    const x = names.get(flat(c.tool));
    if (x) x.c2 = (x.c2 ?? 0) + 1;
  }
  for (const g of groups) {
    const x = names.get(flat(g.g)) ?? names.get(flat(`${g.g}ransomware`));
    if (x && !x.mob && (x.k === 'ransomware' || !x.k)) {
      x.k = 'ransomware';
      x.g = g.g;
      x.n30 = g.n30;
      x.n12 = g.n;
    }
  }
  // Who is documented as using it.
  const users = new Map();
  for (const a of actors) for (const s of a.s) (users.get(s) ?? users.set(s, []).get(s)).push(a.id);
  for (const x of all) if (x.s && users.has(x.s)) x.u = users.get(x.s);
  const told = [];
  for (const [k, x] of names)
    if (k.length > 4 && !plain.has(k) && !plain.has(x.n.toLowerCase()) && !told.some((y) => y[1] === x))
      told.push([x.n, x]);
  const words = new Map(told.filter(([n]) => /^[\p{Lu}\d]/u.test(n) && !/\s/.test(n)).map(([n, x]) => [n, x]));
  /** Families named in a title. Capitals must match: "Emotet" yes, "emotet-like" no. */
  const named = (title) => [
    ...new Set(
      String(title)
        .split(/[^\p{L}\d.]+/u)
        .map((w) => words.get(w)?.n)
        .filter(Boolean),
    ),
  ];
  for (const r of reports) for (const n of (r.mal = named(r.title))) words.get(n).rep = (words.get(n).rep ?? 0) + 1;
  all.sort(
    (a, b) =>
      (b.n30 ?? 0) + (b.c2 ?? 0) - (a.n30 ?? 0) - (a.c2 ?? 0) ||
      (b.u?.length ?? 0) - (a.u?.length ?? 0) ||
      (a.n.toLowerCase() < b.n.toLowerCase() ? -1 : 1),
  );
  const shards = Array.from({ length: 16 }, () => ({})),
    rows = all.map((x) => {
      const h = sha(x.n);
      shards[parseInt(h[0], 16)][x.n] = {
        w: x.w || undefined,
        r: x.r.length ? x.r : undefined,
        os: x.os,
        u: x.u,
      };
      // name, kind, aliases, ATT&CK number, first year, servers seen, claims 30 d, reports, number of groups, group, described 1 · industrial 2 · phone 4
      return [
        x.n,
        x.k,
        x.a.slice(0, 4),
        x.s ?? null,
        x.y ? Number(x.y) : null,
        x.c2 ?? 0,
        x.n30 ?? 0,
        x.rep ?? 0,
        x.u?.length ?? 0,
        x.g ?? null,
        (x.w ? 1 : 0) + (x.ot ? 2 : 0) + (x.mob ? 4 : 0),
      ];
    });
  const byAtt = new Map(all.filter((x) => x.s).map((x) => [x.s, x.n])),
    byGroup = new Map(all.filter((x) => x.g).map((x) => [x.g, x.n]));
  return {
    rows,
    shards,
    named,
    docs: all.map((x) => ({ n: x.n, a: x.a, w: x.w, s: x.s, k: x.k })),
    /** The name shown on the site for an ATT&CK number, for a ransomware group, or for any other spelling. */
    nameOf: (id) => byAtt.get(id) ?? null,
    ofGroup: (g) => byGroup.get(g) ?? null,
    ofName: (n) => names.get(flat(n))?.n ?? null,
  };
}

// ── campaigns ─────────────────────────────────────────────────────────────
export function campaigns({ att, ics, reports, now }) {
  const merged = new Map(att.camps.map((c) => [c.id, { ...c }]));
  for (const c of ics.camps) {
    const x = merged.get(c.id);
    if (x) {
      for (const k of ['t', 's', 'g', 'v']) x[k] = [...new Set([...x[k], ...c[k]])];
      x.ot = 1;
    } else merged.set(c.id, { ...c, ot: 1 });
  }
  const since = new Date(now - 180 * DAY).toISOString();
  return {
    camps: [...merged.values()].sort((a, b) => ((a.to ?? a.from ?? '') < (b.to ?? b.from ?? '') ? 1 : -1)),
    reports: reports
      .filter((r) => r.at && r.at > since)
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .map((r) => ({
        id: r.id,
        src: r.src,
        title: r.title,
        at: r.at.slice(0, 10),
        url: r.url,
        n: r.ioc.length,
        // A sample, addresses and names first: the whole list is at the publisher's.
        ioc: [...r.ioc].sort((a, b) => a.length - b.length).slice(0, 40),
        t: r.ttp?.length ? r.ttp : undefined,
        v: r.cve?.length ? r.cve.slice(0, 12) : undefined,
        act: r.act?.length ? r.act : undefined,
        mal: r.mal?.length ? r.mal : undefined,
      })),
  };
}

// ── ATT&CK ────────────────────────────────────────────────────────────────
export function matrix(att, ics, mob, actors) {
  const one = (m, users) => {
    const ng = tally(users.flatMap((a) => a.t)),
      nc = tally(m.camps.flatMap((c) => c.t)),
      ns = tally(m.soft.flatMap((s) => s.t ?? []));
    return {
      tactics: m.tactics.map((t) => [t.id, t.name, t.n]),
      // number, name, tactics, what it is, groups, campaigns, software
      tech: m.tech.map((t) => [
        t.id,
        t.name,
        t.tac,
        t.what ?? '',
        ng.get(t.id) ?? 0,
        nc.get(t.id) ?? 0,
        ns.get(t.id) ?? 0,
        t.os ?? [],
      ]),
    };
  };
  return {
    ent: one(att, actors),
    ics: { ...one(ics, ics.groups), assets: ics.assets ?? [] },
    mob: one(mob, mob.groups),
    soft: [
      ...new Map(
        [...att.soft, ...ics.soft, ...mob.soft].map((s) => [
          s.id,
          [s.id, s.name, s.kind === 'tool' ? 1 : 0, s.t ?? []],
        ]),
      ).values(),
    ],
    // Groups of the industrial matrix, with what they did there.
    gics: ics.groups.map((g) => [g.id, g.name, g.t, g.s]),
    gmob: mob.groups.map((g) => [g.id, g.name, g.t, g.s]),
    // Sectors named in published studies on each group: the ground of a matrix by sector.
    sec: Object.fromEntries(actors.filter((a) => a.t.length && a.sectors?.length).map((a) => [a.id, a.sectors])),
  };
}
/** What stops a technique and what shows it, for the three matrices. Read only when a sheet is opened. */
export function defend(...m) {
  const by = {};
  for (const x of m) {
    for (const c of x.cure ?? []) for (const [t, how] of c.t) (by[t] ??= { m: [], d: [] }).m.push([c.id, how]);
    for (const [t, id, name, os, need] of x.signs ?? []) (by[t] ??= { m: [], d: [] }).d.push([id, name, os, need]);
  }
  return {
    cure: [...new Map(m.flatMap((x) => (x.cure ?? []).map((c) => [c.id, [c.id, c.name, c.what]]))).values()],
    by,
  };
}

// ── industrial systems ────────────────────────────────────────────────────
export function industrial({ advAll, adv, claims, press, ics, vulns, now, sectorOf }) {
  const iso = (d) => new Date(now - d * DAY).toISOString(),
    flaw = new Map(vulns.map((v) => [v.c, v])),
    list = [...adv]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .map((a) => {
        const { v: _, ...x } = a;
        const hit = a.cves.filter((c) => flaw.get(c)?.k || flaw.get(c)?.eu || flaw.get(c)?.ss?.[0] === 2);
        return {
          ...x,
          at: a.at.slice(0, 10),
          mod: a.mod?.slice(0, 10),
          ex: hit.length ? hit : undefined,
          url: `https://www.cisa.gov/news-events/${a.med ? 'ics-medical-advisories' : 'ics-advisories'}/${a.id.toLowerCase()}`,
        };
      }),
    mine = claims.filter((c) => INDUSTRY.has(c.sector)),
    m30 = mine.filter((c) => c.pub > iso(30)),
    months = [...new Set([...list.map((a) => a.at.slice(0, 7)), ...mine.map((c) => c.pub.slice(0, 7))])]
      .sort()
      .slice(-12);
  return {
    adv: list,
    months,
    advBy: months.map((m) => advAll[m] ?? 0),
    claimsBy: months.map((m) => mine.filter((c) => c.pub.startsWith(m)).length),
    vendors: top(tally(list.map((a) => a.vendor)), 14),
    sectors: top(tally(list.flatMap((a) => a.sectors)), 16),
    claims30: m30.length,
    claimsPrev: mine.filter((c) => c.pub <= iso(30) && c.pub > iso(60)).length,
    sec30: top(tally(m30.map((c) => c.sector)), 6),
    cc30: top(tally(m30.map((c) => c.cc)), 20),
    groups30: top(tally(m30.map((c) => c.g)), 10),
    press: press
      .filter((p) => p.at > iso(180) && ['Energy & Utilities', 'Transportation'].includes(sectorOf(p)))
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 40)
      .map((p) => [p.at.slice(0, 10), p.title, p.url, p.cc, sectorOf(p), p.victim]),
    camps: ics.camps.map((c) => c.id),
  };
}

// ── supply chain ──────────────────────────────────────────────────────────
/** Building blocks found inside thousands of other products. */
const BLOCKS =
  /\b(apache|log4j|openssl|openssh|spring|struts|node\.?js|npm|curl|libwebp|libvpx|xz|linux kernel|kernel|nginx|php|ruby|rails|docker|containerd|runc|kubernetes|git|gitlab|gitea|github|jenkins|teamcity|jetbrains|composer|laravel|livewire|wordpress|drupal|joomla|react|next\.?js|vite|webpack|django|pytorch|langflow|sudo|glibc|zlib|imagemagick|ffmpeg|exim|redis|mongodb|postgresql|elasticsearch|kibana|rejetto|craft|solarwinds|kaseya|3cx|moveit|connectwise|n-able)\b/i;
export function supply({ packs, vulns, actors, att, news, now }) {
  const day = (d) => new Date(now - d * DAY).toISOString().slice(0, 10),
    cal = Array.from({ length: 60 }, (_, i) => day(59 - i)),
    since = (d) => new Date(now - d * DAY).toISOString(),
    is = (t) => t === 'T1195' || t.startsWith('T1195.');
  return {
    pk: packs.map((p) => [p.id, p.name, p.eco, p.at, p.ver, p.by, p.v]),
    days: cal,
    byDay: cal.map((d) => packs.filter((p) => p.at.startsWith(d)).length),
    eco: top(tally(packs.map((p) => p.eco)), 8),
    d7: packs.filter((p) => p.at > since(7)).length,
    d30: packs.filter((p) => p.at > since(30)).length,
    flaws: vulns
      .filter((v) => BLOCKS.test(`${v.ve} ${v.p}`) && (v.k || v.pr <= 2 || v.s >= 9))
      .sort((a, b) => ((a.a ?? a.pub ?? '') < (b.a ?? b.pub ?? '') ? 1 : -1))
      .slice(0, 80)
      .map((v) => v.c),
    actors: actors.filter((a) => a.t.some(is)).map((a) => a.id),
    camps: att.camps.filter((c) => c.t.some(is)).map((c) => c.id),
    news: news
      .filter((n) => n.cat.includes('supply'))
      .slice(0, 60)
      .map((n) => n.id),
  };
}

// ── places ────────────────────────────────────────────────────────────────
/** What the panel of a country shows besides its counters. */
export function places({ claims, actors, news, press, vulns, now }) {
  const out = {},
    p = (c) => (out[c] ??= {}),
    since = new Date(now - 365 * DAY).toISOString(),
    kev = new Map(vulns.filter((v) => v.k).map((v) => [v.c, v])),
    group = (l, f) => {
      const m = new Map();
      for (const x of l) if (f(x)) (m.get(f(x)) ?? m.set(f(x), []).get(f(x))).push(x);
      return m;
    };
  for (const [c, l] of group(
    claims.filter((x) => x.pub > since),
    (x) => x.cc,
  )) {
    p(c).sec = top(tally(l.map((x) => x.sector)), 6);
    p(c).g = top(tally(l.map((x) => x.g)), 8);
    p(c).last = l[0].pub;
  }
  for (const a of actors)
    for (const c of a.to) {
      (p(c).act ??= []).push([a.id, a.name]);
      for (const v of a.v ?? []) if (kev.has(v)) (p(c).vx ??= new Set()).add(v);
    }
  for (const [c, l] of group(news, (x) => x.cc)) p(c).nw = l.slice(0, 6).map((n) => [n.at, n.title, n.url, n.src]);
  for (const [c, l] of group(press, (x) => x.cc))
    p(c).in = [...l]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 5)
      .map((x) => [x.at, x.title, x.url, x.victim]);
  for (const x of Object.values(out))
    if (x.vx)
      x.vx = [...x.vx]
        .sort((a, b) => (kev.get(b).a < kev.get(a).a ? -1 : 1))
        .slice(0, 12)
        .map((c) => [c, `${kev.get(c).ve} ${kev.get(c).p}`.slice(0, 60)]);
  return out;
}
export function africa({ claims, press, news, months, countries, windows }) {
  const all = Object.values(AFRICA).flat(),
    set = new Set(all),
    mine = claims.filter((c) => set.has(c.cc));
  return {
    zones: AFRICA,
    months,
    by: Object.fromEntries(
      Object.entries(AFRICA).map(([z, l]) => [
        z,
        months.map((m) => mine.filter((c) => l.includes(c.cc) && c.pub.startsWith(m)).length),
      ]),
    ),
    claims: mine.map((c) => [
      c.id,
      c.pub,
      c.at,
      c.g,
      c.v ?? null,
      c.d ?? null,
      c.cc,
      c.sector,
      c.url || null,
      c.press ?? null,
    ]),
    press: press
      .filter((p) => set.has(p.cc))
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 80)
      .map((p) => [p.at.slice(0, 10), p.title, p.url, p.cc, p.victim]),
    news: news
      .filter((n) => set.has(n.cc) || /\b(africa|afrique|maghreb|sahel)\b/i.test(n.title))
      .slice(0, 80)
      .map((n) => [n.at, n.title, n.url, n.cc, n.src]),
    table: all
      .map((c) => {
        const s = countries[c] ?? {};
        return [
          c,
          s.rw30 ?? 0,
          s.rw365 ?? 0,
          s.inc365 ?? 0,
          windows.d1.cc[c]?.a ?? 0,
          s.c2 ?? 0,
          s.ph ?? 0,
          s.apt ?? 0,
        ];
      })
      .filter((r) => r.slice(1).some(Boolean)),
  };
}

// ── through time ──────────────────────────────────────────────────────────
export function trends({ advAll, claims, kev, press, months, adv, reports, packs }) {
  const per = (l, at) => {
    const m = tally(l.map((x) => at(x)?.slice(0, 7)));
    return months.map((k) => m.get(k) ?? 0);
  };
  const by = (f, n) =>
    top(tally(claims.map(f)), n).map(([k]) => [
      k,
      per(
        claims.filter((c) => f(c) === k),
        (c) => c.pub,
      ),
    ]);
  return {
    months,
    claims: per(claims, (c) => c.pub),
    press: per(press, (p) => p.pub ?? p.at),
    kev: per(kev, (v) => v.added),
    kevRansom: per(
      kev.filter((v) => v.ransom),
      (v) => v.added,
    ),
    ics: months.map((m) => advAll[m] ?? 0),
    reports: per(reports, (r) => r.at),
    named: per(
      reports.filter((r) => r.act?.length),
      (r) => r.at,
    ),
    packs: per(packs, (p) => p.at),
    sec: by((c) => c.sector, 12),
    cc: by((c) => c.cc, 24),
    g: by((c) => c.g, 24),
  };
}

// ── search ────────────────────────────────────────────────────────────────
/** One light list for the search box: [kind, key, name, detail]. Indicators are not in it: they are looked up by fingerprint. */
export function finder({ groups, actors, mal, vulns, att, ics, camps, claims, now }) {
  const since = new Date(now - 60 * DAY).toISOString(),
    out = [];
  for (const g of groups) out.push(['g', g.g, '', g.n30]);
  for (const a of actors) out.push(['a', a.id, a.name, a.alias.slice(0, 5).join(', ')]);
  for (const m of mal) out.push(['m', m[0], '', [m[1], ...m[2].slice(0, 2)].filter(Boolean).join(', ')]);
  for (const v of vulns) out.push(['v', v.c, '', `${v.ve} ${v.p}`.trim().slice(0, 50)]);
  const seen = new Set();
  for (const t of [...att.tech, ...ics.tech]) if (!seen.has(t.id)) (seen.add(t.id), out.push(['t', t.id, t.name, '']));
  for (const c of camps) out.push(['k', c.id, c.name, [c.from, c.to].filter(Boolean).join(' → ')]);
  for (const c of claims) if (c.pub > since && c.v) out.push(['o', c.id, c.v, c.g]);
  return out;
}
