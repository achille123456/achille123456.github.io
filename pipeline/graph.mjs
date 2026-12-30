/**
 * The correlation file: who is tied to what, according to whom, since when, and how far it can be trusted.
 * A link is written only when a source says it, when criminals claim it, or when two sources give the same name or
 * the same indicator. These three cases never mix: the third field of each link says which one it is.
 */
import { BASE } from './score.mjs';

/** What a node is. a actor · g ransomware group · k campaign · m malware or tool · v flaw · t technique · r investigation
 *  p press or research article · d official advisory · o organisation named by criminals · i server · s sector · c country */
export const KINDS = ['a', 'g', 'k', 'm', 'v', 't', 'r', 'p', 'd', 'o', 'i', 's', 'c'];
/** What a link means. The first node is the subject, the second the object. */
export const RELS = [
  'uses',
  'exploits',
  'attributed',
  'names',
  'targets',
  'origin',
  'claims',
  'belongs',
  'located',
  'same',
  'shares',
  'runs',
  'covers',
];
/** documented by a source · claimed by criminals · match made here between two sources */
export const HOW = ['doc', 'claim', 'match'];
/** Links made here are weaker than what a source writes itself. The same table is printed on the page. */
export const TRUST = { title: 70, name: 65, guess: 50, ioc: (n) => Math.min(90, 55 + 7 * n) };

export function graph({ now, att, ics, actors, groups, claims, reports, news, advisories, adv, vulns, servers, M }) {
  const nodes = [],
    at = new Map(),
    edges = [],
    seen = new Set(),
    srcs = [],
    dates = [];
  const index = (l, x) => (l.includes(x) ? l.indexOf(x) : l.push(x) - 1);
  const node = (kind, key, name = '') => {
    const id = `${kind}:${key}`;
    let i = at.get(id);
    if (i === undefined) at.set(id, (i = nodes.push(name && name !== key ? [kind, key, name] : [kind, key]) - 1));
    return i;
  };
  const when = new Map();
  const day = (d) => {
    if (!d) return -1;
    if (!when.has(d)) when.set(d, dates.push(d) - 1);
    return when.get(d);
  };
  /** a, b, relation, source, date, confidence, nature, and how many times when it was counted. */
  const tie = (a, b, rel, src, date, conf, how = 'doc', n = 0) => {
    if (a === undefined || b === undefined || a === b) return;
    const k = `${a} ${b} ${rel} ${src}`;
    if (seen.has(k)) return;
    seen.add(k);
    const e = [a, b, RELS.indexOf(rel), index(srcs, src), day(date), Math.round(conf), HOW.indexOf(how)];
    if (n) e.push(n);
    edges.push(e);
  };
  const tech = new Map([...ics.tech, ...att.tech].map((t) => [t.id, t.name])),
    soft = new Map([...ics.soft, ...att.soft].map((s) => [s.id, M.nameOf(s.id) ?? s.name])),
    flaw = new Map(vulns.map((v) => [v.c, `${v.ve} ${v.p}`.trim().slice(0, 60)])),
    who = new Map(actors.map((a) => [a.id, a.name]));
  const T = (id) => (tech.has(id) ? node('t', id, tech.get(id)) : undefined),
    S = (id) => (soft.has(id) ? node('m', soft.get(id)) : undefined),
    V = (c) => node('v', c, flaw.get(c)),
    A = (id) => (who.has(id) ? node('a', id, who.get(id)) : undefined);

  // ── MITRE ATT&CK: groups, campaigns, software ───────────────────────────
  for (const [m, src] of [
    [att, 'attack'],
    [ics, 'attackics'],
  ]) {
    for (const g of m.groups) {
      const a = A(g.id);
      for (const t of g.t) tie(a, T(t), 'uses', src, g.mod, BASE.attack);
      for (const s of g.s) tie(a, S(s), 'uses', src, g.mod, BASE.attack);
      for (const v of g.v ?? []) tie(a, V(v), 'exploits', src, g.mod, BASE.attack - 5);
    }
    for (const c of m.camps) {
      const k = node('k', c.id, c.name),
        d = c.to ?? c.from;
      for (const g of c.g) tie(k, A(g), 'attributed', src, d, BASE.attack);
      for (const t of c.t) tie(k, T(t), 'uses', src, d, BASE.attack);
      for (const s of c.s) tie(k, S(s), 'uses', src, d, BASE.attack);
      for (const v of c.v ?? []) tie(k, V(v), 'exploits', src, d, BASE.attack - 5);
    }
    // A tool or a malware says how it works; the sheets of software carry no date.
    for (const s of m.soft) for (const t of s.t ?? []) tie(S(s.id), T(t), 'uses', src, null, BASE.attack);
  }
  // ── MISP Galaxy: published attributions and targets, with the figure it gives ──
  for (const a of actors) {
    const n = a.to.length || a.from || a.sectors.length ? A(a.id) : undefined;
    for (const c of a.to) tie(n, node('c', c), 'targets', 'misp', null, BASE.misp);
    for (const s of a.sectors) tie(n, node('s', s), 'targets', 'misp', null, BASE.misp);
    if (a.from) tie(n, node('c', a.from), 'origin', 'misp', null, a.conf ?? 40);
  }
  // ── ransomware: only what criminals say ─────────────────────────────────
  const since = new Date(now - 45 * 864e5).toISOString();
  for (const g of groups) {
    const n = node('g', g.g);
    for (const t of g.ttp ?? []) tie(n, T(t), 'uses', 'rlive', null, 60);
    for (const [c, k] of g.cc) tie(n, node('c', c), 'targets', 'rlive', g.last.slice(0, 10), BASE.rlive, 'claim', k);
    for (const [s, k] of g.sec) tie(n, node('s', s), 'targets', 'rlive', g.last.slice(0, 10), BASE.rlive, 'claim', k);
    if (g.att) tie(n, A(g.att), 'same', 'attack', null, TRUST.name, 'match');
    const m = M.ofGroup(g.g);
    if (m) tie(n, node('m', m), 'same', 'families', null, TRUST.name, 'match');
  }
  for (const c of claims)
    if (c.pub > since && c.v) {
      const o = node('o', c.id, c.v),
        d = c.pub.slice(0, 10);
      tie(node('g', c.g), o, 'claims', 'rlive', d, c.press ? BASE.rlive + 25 : BASE.rlive, 'claim');
      if (c.cc) tie(o, node('c', c.cc), 'located', 'rlive', d, 60);
      if (c.sector) tie(o, node('s', c.sector), 'belongs', 'rlive', d, 60);
    }
  // ── investigations: the flaws and techniques they list, the names in their title ──
  for (const r of reports) {
    if (!r.act.length && !r.mal?.length && !r.cve?.length && !r.ttp?.length) continue;
    const n = node('r', r.id, r.title),
      d = r.at?.slice(0, 10),
      b = BASE[r.src] ?? 60;
    for (const a of r.act) tie(n, A(a), 'names', r.src, d, Math.min(b, TRUST.title), 'match');
    for (const m of r.mal ?? []) tie(n, node('m', m), 'names', r.src, d, Math.min(b, TRUST.title), 'match');
    for (const v of (r.cve ?? []).slice(0, 12)) tie(n, V(v), 'names', r.src, d, b);
    for (const t of (r.ttp ?? []).slice(0, 60)) tie(n, T(t), 'uses', r.src, d, b);
  }
  // The same file, name or address in two investigations: the strongest match made here, and still a match.
  const own = new Map();
  for (const r of reports) for (const v of r.ioc) (own.get(v) ?? own.set(v, []).get(v)).push(r);
  const both = new Map();
  for (const l of own.values()) {
    // A value found in many investigations says nothing about any of them.
    if (l.length < 2 || l.length > 5) continue;
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const k = `${l[i].id}\t${l[j].id}`;
        both.set(k, { a: l[i], b: l[j], n: (both.get(k)?.n ?? 0) + 1 });
      }
  }
  for (const { a, b, n } of both.values()) {
    const [x, y] = (a.at ?? '') < (b.at ?? '') ? [b, a] : [a, b];
    tie(
      node('r', x.id, x.title),
      node('r', y.id, y.title),
      'shares',
      x.src,
      x.at?.slice(0, 10),
      TRUST.ioc(n),
      'match',
      n,
    );
  }
  // ── articles that name a group; advisories that name a flaw ─────────────
  for (const p of news)
    if (p.act?.length) {
      const n = node('p', p.id, p.title),
        d = p.at.slice(0, 10);
      for (const a of p.act) tie(n, A(a), 'names', p.src, d, TRUST.guess, 'match');
      for (const v of p.cves ?? []) tie(n, V(v), 'names', p.src, d, 60);
    }
  const known = new Set(vulns.map((v) => v.c));
  for (const a of advisories)
    if (a.cves.length) {
      const l = a.cves.filter((c) => known.has(c));
      if (!l.length) continue;
      const n = node('d', a.id, a.title);
      for (const c of l) tie(n, V(c), 'covers', a.src, a.at.slice(0, 10), BASE[a.src] ?? 80);
    }
  for (const a of adv) {
    const l = a.cves.filter((c) => known.has(c));
    if (!l.length) continue;
    const n = node('d', a.id, a.title);
    for (const c of l) tie(n, V(c), 'covers', 'csaf', a.at.slice(0, 10), BASE.csaf);
    for (const s of a.sectors.slice(0, 6)) tie(n, node('s', s), 'targets', 'csaf', a.at.slice(0, 10), BASE.csaf);
  }
  // ── servers: the tool they run, nothing about who runs them ─────────────
  for (const x of servers) {
    const m = M.ofName(x.tool);
    if (m) tie(node('i', x.v), node('m', m), 'runs', x.src, x.first?.slice(0, 10), BASE[x.src]);
  }
  return { rels: RELS, how: HOW, srcs, dates, nodes, edges };
}
/** Addresses of the original pages, for the few nodes that have one of their own. */
export const papers = (reports, news, advisories, adv) =>
  Object.fromEntries([
    ...reports.map((r) => [`r:${r.id}`, r.url]),
    ...news.filter((p) => p.act?.length).map((p) => [`p:${p.id}`, p.url]),
    ...advisories.map((a) => [`d:${a.id}`, a.url]),
    ...adv.map((a) => [
      `d:${a.id}`,
      `https://www.cisa.gov/news-events/${a.med ? 'ics-medical-advisories' : 'ics-advisories'}/${a.id.toLowerCase()}`,
    ]),
  ]);
