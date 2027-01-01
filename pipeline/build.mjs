/** Turns what the connectors stored into the public files. Pure: same input, same output, no network. */
import { readFileSync } from 'node:fs';
import { id, ip4, ip6, sha } from './clean.mjs';
import { hush, landOf, told as toldAt } from './quiet.mjs';
import { networks } from './networks.mjs';
import { BRANDS } from './lures.mjs';
import { reports as periods } from './reports.mjs';
import { graph, papers } from './graph.mjs';
import { atomFeed, jsonFeed, warnings } from './warning.mjs';
import { atom, gather, leaks, LEVELS, nile, vital } from './leaks.mjs';
import { problem } from './schema.mjs';
import { BASE, confidence } from './score.mjs';
import { SERVICES } from './connectors/network.mjs';
import { front, spoken } from './connectors/crime.mjs';
import { CONNECTORS } from './connectors/index.mjs';
import { ALWAYS, blockable, harmless } from './connectors/threat.mjs';
import { PRESS, subjects } from './connectors/press.mjs';
import {
  africa,
  campaigns,
  defend,
  finder,
  industrial,
  malware,
  matrix,
  places,
  PLAIN,
  supply,
  trends,
} from './modules.mjs';
import { eventPriority, priority, ranges } from './priority.mjs';
import { fields } from './fields.mjs';
import { ledger, pulse } from './ledger.mjs';
import { ESSENTIAL, guess, INDUSTRY } from './sectors.mjs';
import { gangs, kin } from './lineage.mjs';
import { hits, kinds, standing } from './reading.mjs';
import { serverFile, shownFile, servers as watchServers } from './servers.mjs';
import { REGIONS, situation, timely } from './situation.mjs';

/** Mistakes found in a source and checked against the organisation's own website: each one is dated and explained. */
const DAY = 864e5,
  dayOf = (t) => new Date(t).toISOString().slice(0, 10),
  iso = (h) => new Date(h * 36e5).toISOString(),
  iso2 = (t) => new Date(t).toISOString();
/** Blogs of research teams: they publish investigations, not general news. */
const LABS = new Set(['talosblog', 'u42blog', 'securelist', 'msrc', 'certeucti']);
/** The title itself says that work stopped or that data was held to ransom. */
const STOPPED =
  /ransom|rançon|erpress|shut ?down|outage|offline|halt|disrupt|paraly|à l.arrêt|closed?\b|suspend|[1-9][\d.,]* ?(million|k\b|000)/i;
/** Temporary names given by vendors to groups they follow: UAT-10147, Storm-3429, UNC6040, CL-STA-1009… */
const tracker = (t) =>
  t.match(
    /\b(UAT-\d{3,6}|Storm-\d{4}|UNC\d{3,5}|TA\d{3,4}|CL-(?:STA|CRI|UNK)-\d{3,5}|DEV-\d{4}|APT-?C?-?\d{1,3})\b/,
  )?.[1];
const threat = (t) => !/stormcast|podcast/i.test(t) && subjects(t).some((s) => s !== 'law');
/** CVSS to words, as the standard defines them. */
const grade = (x) => (x === null ? 'medium' : x >= 9 ? 'critical' : x >= 7 ? 'high' : x >= 4 ? 'medium' : 'low');
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
const tally = (l) => {
  const m = new Map();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
};
/** The same story told by several papers: most of the meaningful words of the title are shared. */
/** "PaperCut PaperCut NG" reads badly: the vendor is written once. */
const named = ({ vendor = '', product = '' }) =>
  product.toLowerCase().startsWith(vendor.toLowerCase()) ? product : [vendor, product].filter(Boolean).join(' ');
const wordsOf = (t) =>
  new Set(
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(/[a-z\d][a-z\d.-]{2,}/g)
      ?.filter(
        (w) => !/^(the|and|for|with|from|over|after|into|new|que|les|des|une|dans|pour|sur|par|avec)$/.test(w),
      ) ?? [],
  );
export function merge(items) {
  const kept = [];
  for (const x of [...items].sort((a, b) => (a.at < b.at ? -1 : 1))) {
    const w = wordsOf(x.title),
      t = Date.parse(x.at);
    const twin = kept.find((k) => {
      if (k.x.url === x.url) return true;
      if (t - k.t > 4 * DAY || k.x.lang !== x.lang || k.x.src === x.src) return false;
      let n = 0;
      for (const y of w) if (k.w.has(y)) n++;
      return n >= 4 && n / (w.size + k.w.size - n) >= 0.5;
    });
    if (!twin) kept.push({ x: { ...x, also: [] }, w, t });
    else if (twin.x.src !== x.src && !twin.x.also.some((a) => a[0] === x.src) && twin.x.also.length < 6)
      twin.x.also.push([x.src, x.url]);
  }
  return kept.map((k) => k.x).reverse();
}
const flat = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');

/** Why a group acts, as its source words it. [reason, 1 when read in the description rather than in a dedicated field]. */
export function motive(type, what) {
  const t = {
    Espionage: 'espionage',
    'Financial Theft': 'money',
    Extortion: 'money',
    'Business Email Compromise': 'money',
    'Denial of service': 'disruption',
    Sabotage: 'disruption',
    'Data destruction': 'disruption',
    Defacement: 'cause',
    'Information Operations': 'influence',
  }[type];
  if (t) return [t];
  const found = [
    ['espionage', /espionage|intelligence (gathering|collection)|state-sponsored/i],
    ['money', /financial(ly)?[- ](motivated|gain|theft)|cyber ?criminal|ransomware|banking trojan|extort/i],
    ['disruption', /destructive|sabotage|wiper/i],
    ['cause', /hacktivis/i],
  ].filter(([, re]) => re.test(what ?? ''));
  return found.length ? [found[0][0], 1] : undefined;
}
/**
 * The catalogue of verified breaches, as rows, and its figures. Neither lists gathered on
 * infected computers nor breaches that could not be established enter the figures.
 */
export function breachTable({ items, apart }, at, ago) {
  const real = items.filter((b) => b.ok && !b.log),
    year = real.filter((b) => b.pub > ago(365)),
    kinds = new Map();
  for (const b of year) for (const k of b.kinds) kinds.set(k, (kinds.get(k) ?? 0) + 1);
  const names = [...new Set(items.flatMap((b) => b.kinds))].sort();
  return {
    at,
    n30: real.filter((b) => b.pub > ago(30)).length,
    n365: year.length,
    a365: year.reduce((n, b) => n + b.n, 0),
    all: real.length,
    apart,
    kinds: names,
    top: [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 12),
    cols: ['id', 'title', 'domain', 'country', 'day', 'added', 'accounts', 'kinds', 'verified', 'log'],
    rows: items.map((b) => [
      b.id,
      b.v,
      b.d,
      b.cc,
      b.day,
      b.pub,
      b.n,
      b.kinds.map((k) => names.indexOf(k)),
      b.ok ? 1 : 0,
      b.log ? 1 : 0,
    ]),
  };
}
export function build(
  state,
  { now, bin, net, days = {}, counts = {}, book = {}, memory = null, hosts = null, site = 'http://localhost:4321' },
) {
  state = hush(state);
  const data = (k) => state[k]?.data ?? null,
    { where, who } = networks(bin, net),
    today = dayOf(now),
    ago = (d) => new Date(now - d * DAY).toISOString(),
    seenAt = (k) => new Date(state[k]?.at ?? now).toISOString();
  const first = Object.values(data('rlive')?.months ?? {})
      .flat()
      // Months read long ago get today's rule: the national domain wins over the country typed in the list.
      .map((c) => ({ ...c, cc: landOf(c) }))
      .sort((a, b) => (a.pub < b.pub ? 1 : -1)),
    second = (data('rlook')?.items ?? []).map((c) => ({ ...c, cc: landOf(c) })),
    // One base for every page: both trackers together, a post read twice counted once.
    claims = gather(first, second)
      .map((c) => Object.assign(c, { at: c.at ?? c.pub, url: c.url || c.srcs[0][1] }))
      .sort((a, b) => (a.pub < b.pub ? 1 : -1)),
    // Older than the monthly files: kept apart, so that no figure of the last twelve months ever includes them.
    past = older(data('rpast')?.years, first, Object.keys(data('rlive')?.months ?? {})),
    // Some archived headlines are those of an error page, or only the address of the newspaper: the name of the victim says more.
    press = (data('rpress')?.items ?? [])
      // Kept before the rule changed: the front page of a website is not a statement about an attack.
      .map((p) => (p.ok && front(p.url) ? { ...p, ok: undefined } : p))
      .map((p) =>
        p.victim &&
        /^(page (non trouv|not found)|not found|40[34]\b|access denied|just a moment|attention required|untitled|[\w-]+(\.[a-z]{2,4}){1,3}$)/i.test(
          p.title,
        )
          ? { ...p, title: p.victim }
          : p,
      ),
    kev = data('kev') ?? [],
    crit = data('nvd')?.items ?? [],
    kevCvss = data('nvdkev') ?? {},
    epss = data('epss')?.scores ?? {},
    att = data('attack') ?? { groups: [], tech: [], soft: [], camps: [], tactics: [] },
    misp = data('misp') ?? [],
    quiet = harmless(data('warn')),
    // An address that a list or a report merely quotes, such as a public DNS server, is not an indicator.
    c2 = ((d) => ({ ...d, items: d.items.filter((x) => !quiet.has(x.v) && blockable(x.v)) }))(
      data('c2intel') ?? { items: [], first: {} },
    ),
    feodo = data('feodo') ?? [],
    phish = data('phishdb') ?? { items: [], first: {} },
    baits = data('phishdom') ?? null,
    block = data('blocklist') ?? {},
    shield = data('dshield') ?? { ips: [], ports: [], level: null },
    radar = data('radar'),
    reports = ['talos', 'unit42', 'eset', 'otx'].flatMap((s) =>
      (data(s) ?? []).map((r) => ({ ...r, src: s, ioc: (r.ioc ?? []).filter((v) => !quiet.has(v) && blockable(v)) })),
    ),
    ics = data('attackics') ?? { groups: [], tech: [], soft: [], camps: [], tactics: [], assets: [] },
    mob = data('attackmobile') ?? { groups: [], tech: [], soft: [], camps: [], tactics: [] },
    adv = Object.values(data('csaf')?.list ?? {}),
    advAll = data('csaf')?.by ?? {},
    packs = data('osv') ?? [],
    ssvc = data('ssvc') ?? {},
    euvd = data('euvd') ?? {},
    msf = data('msf') ?? {},
    edb = data('edb') ?? {};

  // ── correlation ─────────────────────────────────────────────────────────
  // ── leak monitor: both trackers together, with a memory of its own ───────
  const readAt = (k) => (state.health?.[k]?.ok ? iso2(state.health[k].ok) : state[k] ? seenAt(k) : null),
    L = leaks({
      now,
      lines: claims,
      gone: data('rlive')?.gone ?? [],
      press,
      book,
      spoken,
      read: {
        rlive: readAt('rlive'),
        rlook: readAt('rlook'),
        rpress: readAt('rpress'),
        // Each month of the archive has its own date of last reading.
        months: Object.fromEntries(Object.entries(data('rlive')?.read ?? {}).map(([m, t]) => [m, iso2(t)])),
      },
    }),
    feed = (self, title, keep) => atom({ rows: L.rows, now, site, self, title, keep });

  /** An attack told by the press over the last days: the article is recent, and so is the attack. Older ones are looks back. */
  const recent = (p, days) => p.pub > ago(days) && timely(p);
  const inPress = new Map(press.filter((p) => p.k).map((p) => [p.k, p]));
  const byAlias = new Map();
  for (const g of att.groups) for (const a of [g.name, ...g.alias]) if (flat(a).length > 3) byAlias.set(flat(a), g.id);
  const softByName = new Map(att.soft.flatMap((s) => [s.name, ...s.alt].map((a) => [flat(a), s.id])));
  // A MISP entry and an ATT&CK group that share a name are the same group.
  for (const m of misp)
    m.att =
      [m.name, ...m.alias].map((a) => byAlias.get(flat(a)) ?? (/^G\d{4}$/.test(a) ? a : null)).find(Boolean) ?? null;
  // Words found in ordinary sentences: a group or a malware with such a name cannot be recognised safely in a title.
  const plain = new Set(
    [...att.tech, ...att.groups, ...att.soft, ...kev]
      .flatMap((x) => (x.what ?? '').match(/(?<![.\w-])[a-z]{3,}\b/g) ?? [])
      .concat(PLAIN),
  );
  const attOf = (name) => byAlias.get(flat(name)) ?? null;
  // A whole word of the title that is a known group name: no guess on short or common words.
  const longAlias = [
    ...new Set(
      [
        ...att.groups,
        ...misp
          .filter((m) => !m.att && (m.from || m.to.length || m.what))
          .map((m) => ({ ...m, id: `M-${sha(m.name).slice(0, 8)}` })),
      ].flatMap((g) =>
        [g.name, ...g.alias]
          .filter((a) => (a.length > 4 || /\d/.test(a)) && !plain.has(a.toLowerCase()))
          .map((a) => `${a}\t${g.id}`),
      ),
    ),
  ].map((x) => x.split('\t'));
  const mentioned = (t) => {
    const s = ` ${t.toLowerCase().replace(/[^a-z\d]+/g, ' ')} `;
    return [
      ...new Set(
        longAlias.filter(([a]) => s.includes(` ${a.toLowerCase().replace(/[^a-z\d]+/g, ' ')} `)).map((x) => x[1]),
      ),
    ].slice(0, 5);
  };
  const inCsaf = new Set(adv.map((a) => a.id.toLowerCase()));
  const advisories = ['certfr', 'cisa', 'iscdiary', 'certeu', 'gti', 'fortiguard']
    .flatMap((s) => (data(s) ?? []).map((a) => ({ ...a, src: s })))
    // The diary also carries podcasts and release notes: only what is about a threat goes further.
    .filter((a) => a.src !== 'iscdiary' || threat(a.title))
    // Industrial advisories come with far more detail from their own feed.
    .filter((a) => a.src !== 'cisa' || !inCsaf.has(a.url.split('/').at(-1)));
  const advOf = new Map();
  for (const a of advisories)
    for (const c of a.cves) advOf.set(c, [...(advOf.get(c) ?? []), [a.src, a.title, a.url]].slice(0, 6));

  // ── news ────────────────────────────────────────────────────────────────
  const news = merge(PRESS.flatMap((p) => (data(p.id) ?? []).map((x) => ({ ...x, src: p.id }))))
    .filter((n) => !toldAt({ ...n, cat: subjects(n.title).concat(n.cat ?? []) }, state.quiet.marks))
    .slice(0, 1500);
  for (const n of news) {
    n.act = mentioned(n.title);
    const said = subjects(n.title);
    if (said.length) n.cat = said;
    // Nothing about security in the title nor in the summary: shown as context, never as an alert.
    if (!n.cat.length && !LABS.has(n.src)) n.off = 1;
  }

  const threats = news.filter((n) => !n.off);

  // ── organisations hit: sector and proof ─────────────────────────────────
  const sectorBy = new Map(claims.filter((c) => c.k && c.sector && !c.by).map((c) => [c.k, c.sector]));
  /** The sector given by the list of claims for the same website, else the one readable in the name. */
  const sectorOf = (p) => (p.k && sectorBy.get(p.k)) || guess(p.victim);
  const proof = (p) => p.ok ?? spoken(p.url, null);

  // ── malware families ────────────────────────────────────────────────────
  const byName = new Map();
  for (const c of claims) (byName.get(c.g) ?? byName.set(c.g, []).get(c.g)).push(c);
  const M = malware({
    list: data('families') ?? [],
    att: { soft: att.soft, ics: ics.soft, mob: mob.soft },
    c2: [...c2.items, ...feodo],
    groups: [...byName].map(([g, l]) => ({ g, n: l.length, n30: l.filter((c) => c.pub > ago(30)).length })),
    reports,
    actors: att.groups,
    plain,
  });

  // ── events ──────────────────────────────────────────────────────────────
  const raw = [],
    since = ago(45);
  const paper = new Map(press.map((p) => [p.url, p.id]));
  for (const c of claims)
    if (c.pub > since)
      raw.push({
        id: c.id,
        ids: c.ids,
        type: 'ransom',
        src: c.srcs[0][0],
        at: c.at,
        pub: c.pub,
        seen: seenAt(c.srcs[0][0]),
        cc: c.cc,
        loc: 'victim',
        sev: LEVELS[c.sev],
        // The same reading as the leak monitor: a claim stays one until the organisation itself speaks.
        status: ['claimed', 'claimed', 'confirmed', 'disputed'][c.status],
        conf: c.conf,
        url: c.url,
        g: c.g,
        who: c.v ?? undefined,
        dom: c.d ?? undefined,
        sector: c.sector,
        by: c.by ? 'name' : undefined,
        press: c.news[0]?.[0] ?? null,
        rel: c.news.flatMap((n) => paper.get(n[0]) ?? []).slice(0, 3),
      });
  for (const p of press)
    if (recent(p, 45))
      raw.push({
        id: p.id,
        type: 'incident',
        src: 'rpress',
        at: p.at,
        pub: p.pub,
        seen: seenAt('rpress'),
        cc: p.cc,
        loc: 'victim',
        sev: ESSENTIAL.has(sectorOf(p)) || STOPPED.test(p.title) ? 'high' : 'medium',
        status: proof(p) ? 'confirmed' : standing(p.title),
        conf: proof(p) ? 90 : ({ disputed: 30, unverified: 45 }[standing(p.title)] ?? BASE.rpress),
        url: p.url,
        title: p.title,
        who: p.victim,
        via: p.via,
        sector: sectorOf(p),
        by: p.k && sectorBy.has(p.k) ? undefined : sectorOf(p) ? 'name' : undefined,
        ok: proof(p),
        g: p.g ?? undefined,
      });
  for (const v of kev)
    if (v.added > since.slice(0, 10))
      raw.push({
        id: id('kev', v.cve),
        type: 'kev',
        src: 'kev',
        at: `${v.added}T12:00:00.000Z`,
        day: 1,
        pub: `${v.added}T12:00:00.000Z`,
        seen: seenAt('kev'),
        cc: null,
        sev: 'critical',
        status: 'official',
        conf: BASE.kev,
        url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
        title: `${v.cve} · ${named(v)}`,
        cve: [v.cve],
        ransom: v.ransom || undefined,
      });
  const inKev = new Set(kev.map((v) => v.cve));
  for (const v of crit)
    if (!inKev.has(v.cve) && v.pub > since && v.cvss >= 9)
      raw.push({
        id: id('cve', v.cve),
        type: 'cve',
        src: 'nvd',
        at: v.pub,
        pub: v.pub,
        seen: seenAt('nvd'),
        cc: null,
        sev: 'high',
        status: 'official',
        conf: BASE.nvd,
        url: `https://nvd.nist.gov/vuln/detail/${v.cve}`,
        title: `${v.cve}${v.vendor || v.product ? ` · ${named(v)}` : ''}`,
        cve: [v.cve],
        cvss: v.cvss,
      });
  for (const a of advisories)
    if (a.at > since)
      raw.push({
        id: a.id,
        type: 'advisory',
        src: a.src,
        at: a.at,
        pub: a.at,
        seen: seenAt(a.src),
        cc: null,
        sev: a.sev,
        status: a.src === 'iscdiary' ? 'reported' : 'official',
        conf: BASE[a.src] ?? 80,
        url: a.url,
        title: a.title,
        sum: a.sum || undefined,
        cve: a.cves.length ? a.cves : undefined,
      });
  for (const a of adv)
    if (a.at > since)
      raw.push({
        id: id('ot', a.id),
        type: 'ot',
        src: 'csaf',
        at: a.at,
        day: 1,
        pub: a.at,
        seen: seenAt('csaf'),
        cc: null,
        sev: grade(a.cvss),
        status: 'official',
        conf: BASE.csaf,
        url: `https://www.cisa.gov/news-events/${a.med ? 'ics-medical-advisories' : 'ics-advisories'}/${a.id.toLowerCase()}`,
        title: `${a.id} · ${a.title}`,
        sum: a.sum || undefined,
        cve: a.cves.length ? a.cves.slice(0, 12) : undefined,
        cvss: a.cvss ?? undefined,
      });
  for (const p of packs.slice(0, 300))
    if (p.at > since)
      raw.push({
        id: id('pkg', p.id),
        type: 'pkg',
        src: 'osv',
        at: p.at,
        pub: p.at,
        seen: seenAt('osv'),
        cc: null,
        sev: 'medium',
        status: 'reported',
        conf: BASE.osv,
        url: `https://osv.dev/vulnerability/${p.id}`,
        title: `${p.eco} · ${p.name}`,
        n: 1,
      });
  // Researchers' posts that name a group ATT&CK follows, or a known malware family.
  for (const n of news)
    if (LABS.has(n.src) && n.at > since && (n.act.length || tracker(n.title) || M.named(n.title).length))
      raw.push({
        id: id('lab', n.id),
        type: n.act.length || tracker(n.title) ? 'apt' : 'malware',
        grp: tracker(n.title),
        src: n.src,
        at: n.at,
        pub: n.at,
        seen: seenAt(n.src),
        cc: n.act.length ? null : n.cc,
        sev: 'medium',
        status: 'reported',
        conf: BASE.lab,
        url: n.url,
        title: n.title,
        act: n.act,
        mal: M.named(n.title),
        cve: n.cves?.length ? n.cves : undefined,
      });
  for (const r of reports)
    if (r.at > since)
      raw.push({
        id: id('rep', r.id),
        type: mentioned(r.title).length || tracker(r.title) ? 'apt' : r.mal.length ? 'malware' : 'report',
        grp: tracker(r.title),
        mal: r.mal.length ? r.mal : undefined,
        src: r.src,
        at: r.at,
        day: 1,
        pub: r.at,
        seen: seenAt(r.src),
        cc: null,
        sev: 'medium',
        status: 'reported',
        conf: BASE[r.src],
        url: r.url,
        title: r.title,
        n: r.ioc.length,
        act: mentioned(r.title),
        t: r.ttp?.length ? r.ttp.slice(0, 40) : undefined,
        cve: r.cve?.length ? r.cve.slice(0, 12) : undefined,
      });
  // Command servers seen for the first time while this platform was watching, or dated by their source.
  const servers = [
    ...feodo.map((x) => ({ ...x, src: 'feodo', at: x.first })),
    ...c2.items
      .filter((x) => x.k === 'ip' && c2.first[x.v])
      .map((x) => ({ ...x, src: 'c2intel', at: iso(c2.first[x.v]) })),
  ];
  for (const x of servers)
    if (x.at && x.at > since)
      raw.push({
        id: id('c2', `${x.src} ${x.v}`),
        type: 'c2',
        src: x.src,
        at: x.at,
        pub: x.at,
        seen: seenAt(x.src),
        cc: where(x.v),
        loc: 'host',
        sev: 'high',
        status: 'observed',
        conf: BASE[x.src],
        url: x.src === 'feodo' ? 'https://feodotracker.abuse.ch/browse/' : 'https://github.com/drb-ra/C2IntelFeeds',
        title: x.tool,
        ip: x.v,
        port: x.port ?? undefined,
        as: who(x.v) ?? undefined,
      });
  let dropped = 0;
  const once = new Set(),
    events = [];
  for (const e of raw.sort((a, b) => (a.pub < b.pub ? 1 : a.pub > b.pub ? -1 : a.id < b.id ? -1 : 1))) {
    if (Date.parse(e.pub) > now) e.pub = new Date(now).toISOString();
    if (Date.parse(e.at) > now) e.at = e.pub;
    const bad = problem(e);
    if (bad || once.has(e.id)) {
      if (bad) dropped++;
      continue;
    }
    once.add(e.id);
    const k = kinds(e),
      hit = e.type === 'incident' ? hits(e.title) : [];
    if (k.length) e.k = k;
    if (hit.length) e.hit = hit;
    events.push(e);
  }

  // What is new here, and what changed since, is known from this memory alone.
  const kept = ledger(events, memory, now);

  // ── indicators ──────────────────────────────────────────────────────────
  const slow = new Map(),
    fast = new Map(),
    inSources = new Map();
  // Every malicious address in one table: who reports it, for what, when, and how sure we are.
  const table = new Map(),
    BIT = { blocklist: 1, dshield: 2, c2intel: 4, feodo: 4, phishdb: 8, ipsum: 16 };
  const put = (store, value, rec) => {
    if (ALWAYS.includes(value)) return;
    if ((ip4(value) || ip6(value)) && !['talos', 'unit42', 'eset', 'otx'].includes(rec[0]))
      (table.get(value) ?? table.set(value, []).get(value)).push(rec);
    const k = sha(value).slice(0, 14);
    (store.get(k) ?? store.set(k, []).get(k)).push(rec);
    if (!['ipsum'].includes(rec[0])) (inSources.get(k) ?? inSources.set(k, new Set()).get(k)).add(rec[0]);
  };
  const h = (x) => (x ? iso(x).slice(0, 13) + 'Z' : null);
  const cc = {},
    at = (c) => (cc[c] ??= {}),
    add = (c, k, n = 1) => {
      if (c) at(c)[k] = (at(c)[k] ?? 0) + n;
    };
  const nowH = Math.floor(now / 36e5),
    services = Object.fromEntries(SERVICES.map((s) => [s, 0])),
    todayBy = {},
    startH = Math.floor(Date.parse(today) / 36e5);
  let obs24 = 0,
    new24 = 0,
    known = Infinity;
  for (const [ip, [mask, first, last]] of Object.entries(block)) {
    const c = where(ip);
    put(fast, ip, ['blocklist', SERVICES.filter((_, i) => mask & (1 << i)).join(','), h(first), h(last), c]);
    if (last > nowH - 24) {
      obs24++;
      add(c, 'a');
      SERVICES.forEach((s, i) => mask & (1 << i) && services[s]++);
    }
    if (last >= startH && c) todayBy[c] = (todayBy[c] ?? 0) + 1;
    known = Math.min(known, first);
  }
  for (const [ip, n] of shield.ips) {
    const c = where(ip);
    add(c, 'd', n);
    add(c, 'sc');
    put(slow, ip, ['dshield', String(n), null, seenAt('dshield').slice(0, 10), c]);
  }
  const c2day = state.c2intel?.at ? dayOf(state.c2intel.at) : today;
  const infraC2 = c2.items.map((x) => {
    const c = x.k === 'ip' ? where(x.v) : null;
    add(c, 'c2');
    if (c2.first[x.v] > nowH - 24) new24++;
    put(slow, x.v, ['c2intel', x.tool, h(c2.first[x.v]), c2day, c]);
    return {
      v: x.v,
      k: x.k,
      tool: x.tool,
      port: x.port,
      cc: c,
      first: h(c2.first[x.v]),
      soft: softByName.get(flat(x.tool)) ?? null,
    };
  });
  for (const x of feodo) {
    const c = where(x.v);
    if (!c2.first[x.v] && !c2.items.some((y) => y.v === x.v)) add(c, 'c2');
    put(slow, x.v, ['feodo', x.tool, x.first?.slice(0, 13) + 'Z', (x.last ?? x.first)?.slice(0, 10) ?? null, c]);
    infraC2.push({
      v: x.v,
      k: 'ip',
      tool: x.tool,
      port: x.port,
      cc: c,
      first: x.first?.slice(0, 13) + 'Z',
      soft: softByName.get(flat(x.tool)) ?? null,
      on: x.on,
    });
  }
  const farm = watchServers(
    infraC2.map((x) => ({ ...x, src: 'on' in x ? 'feodo' : 'c2intel' })),
    hosts,
    now,
  );
  for (const ip of phish.items) {
    const c = where(ip);
    add(c, 'ph');
    if (phish.first[ip] > nowH - 24) new24++;
    put(slow, ip, ['phishdb', '', h(phish.first[ip]), dayOf(state.phishdb.at), c]);
  }
  for (const [ip, n] of Object.entries(data('ipsum')?.ips ?? {}))
    put(slow, ip, ['ipsum', String(n), null, (data('ipsum').at ?? seenAt('ipsum')).slice(0, 10), where(ip)]);
  for (const r of reports) {
    for (const v of r.ioc) put(slow, v, [r.src, r.id, r.at?.slice(0, 10) ?? null, null, null]);
    if (r.at > ago(1)) new24 += r.ioc.length;
  }
  for (const s of ['threatfox', 'urlhaus', 'bazaar', 'tweetfeed', 'abuseipdb'])
    for (const x of data(s) ?? []) {
      const c = x.ip ? where(x.ip) : null;
      put(slow, x.x, [s, x.tag, x.at.slice(0, 13) + 'Z', x.at.slice(0, 10), c]);
      if (x.at > ago(1)) new24++;
      if (x.c2) add(c, 'c2');
    }
  const ips = [...table]
    .map(([ip, l]) => {
      const what = [
        ...new Set(
          l.flatMap(([s, tag]) =>
            s === 'blocklist'
              ? tag.split(',')
              : s === 'c2intel' || s === 'feodo'
                ? [tag]
                : s === 'tweetfeed' || s === 'threatfox' || s === 'urlhaus'
                  ? [tag].filter(Boolean)
                  : [],
          ),
        ),
      ].join(',');
      const last =
        l
          .map((r) => r[3])
          .filter(Boolean)
          .sort()
          .at(-1) ?? null;
      const conf = confidence(
        l.map((r) => ({
          src: r[0],
          n: r[0] === 'ipsum' ? Number(r[1]) : undefined,
          last: r[3]?.replace(/^(.{13})Z$/, '$1:00Z'),
        })),
        'ip',
        now,
      );
      return [
        ip,
        l[0][4],
        l.reduce((a, r) => a | (BIT[r[0]] ?? 32), 0),
        what,
        l.find((r) => r[0] === 'ipsum')?.[1] | 0,
        last,
        conf,
        who(ip)?.[0] ?? 0,
      ];
    })
    .sort((a, b) => b[6] - a[6] || ((a[5] ?? '') < (b[5] ?? '') ? 1 : -1) || (a[0] < b[0] ? -1 : 1));
  // ── operators ───────────────────────────────────────────────────────────
  const byNet = new Map();
  for (const [ip, c, bits] of ips) {
    const a = who(ip);
    if (!a) continue;
    const n =
      byNet.get(a[0]) ??
      byNet.set(a[0], { as: a[0], name: a[1], n: 0, at: 0, c2: 0, ph: 0, sc: 0, cc: new Map() }).get(a[0]);
    n.n++;
    if (bits & 1) n.at++;
    if (bits & 2) n.sc++;
    if (bits & 4) n.c2++;
    if (bits & 8) n.ph++;
    if (c) n.cc.set(c, (n.cc.get(c) ?? 0) + 1);
  }
  const nets = [...byNet.values()].sort((a, b) => b.n - a.n).map((n) => ({ ...n, cc: top(n.cc, 1)[0]?.[0] ?? null }));
  const pairs = new Map();
  for (const s of inSources.values())
    if (s.size > 1) {
      const l = [...s].sort();
      for (let i = 0; i < l.length; i++)
        for (let j = i + 1; j < l.length; j++) pairs.set(`${l[i]} ${l[j]}`, (pairs.get(`${l[i]} ${l[j]}`) ?? 0) + 1);
    }
  const shards = (m) => {
    const out = Array.from({ length: 256 }, () => ({}));
    for (const k of [...m.keys()].sort()) out[parseInt(k.slice(0, 2), 16)][k.slice(2)] = m.get(k);
    return out;
  };

  // ── countries, history ──────────────────────────────────────────────────
  for (const c of claims) {
    add(c.cc, 'rw365');
    if (c.pub > ago(30)) add(c.cc, 'rw30');
  }
  for (const p of press) {
    add(p.cc, 'inc365');
    if (recent(p, 30)) add(p.cc, 'inc30');
  }
  const flows = new Map();
  for (const m of misp)
    if (m.from)
      for (const t of m.to) {
        if (t === m.from) continue;
        const k = `${m.from}${t}`,
          f = flows.get(k) ?? flows.set(k, []).get(k);
        f.push(m.name);
      }
  for (const m of misp) {
    for (const t of m.to) add(t, 'apt');
    if (m.from) add(m.from, 'from');
  }
  if (Object.keys(todayBy).length) days = { ...days, [today]: todayBy };
  days = Object.fromEntries(Object.entries(days).sort().slice(-400));
  const cal = Array.from({ length: 365 }, (_, i) => dayOf(now - (364 - i) * DAY)),
    slot = new Map(cal.map((d, i) => [d, i])),
    zero = () => new Array(365).fill(0);
  const sRansom = zero(),
    sKev = zero(),
    sPress = zero(),
    geo = {};
  for (const c of claims) {
    const i = slot.get(c.pub.slice(0, 10));
    if (i === undefined) continue;
    sRansom[i]++;
    if (c.cc) (geo[cal[i]] ??= {})[c.cc] = ((geo[cal[i]] ??= {})[c.cc] ?? 0) + 1;
  }
  for (const v of kev) if (slot.has(v.added)) sKev[slot.get(v.added)]++;
  // Same rule as everywhere else: an incident counts on the day the press told it.
  for (const p of press) if (timely(p) && slot.has(p.pub.slice(0, 10))) sPress[slot.get(p.pub.slice(0, 10))]++;
  // The last 30 days to the hour, and the 30 before: the figures of the home page, never those of whole days.
  const span = (l, f) => [
      l.filter((x) => f(x) > ago(30)).length,
      l.filter((x) => f(x) > ago(60) && f(x) <= ago(30)).length,
    ],
    two = {
      ransom: span(claims, (c) => c.pub),
      press: span(press.filter(timely), (p) => p.pub),
      kev: span(kev, (v) => v.added),
    };
  const months = [...new Set(claims.map((c) => c.pub.slice(0, 7)))].sort().slice(-12);

  // ── time windows, by country ────────────────────────────────────────────
  const windows = Object.fromEntries(
    [
      ['h1', 1 / 24],
      ['d1', 1],
      ['d7', 7],
      ['d30', 30],
    ].map(([k, n]) => {
      const m = {},
        plus = (c, f, x = 1) => {
          if (c) (m[c] ??= {})[f] = (m[c][f] ?? 0) + x;
        },
        from = ago(n),
        fromH = nowH - Math.max(1, Math.round(n * 24));
      for (const c of claims) if (c.pub > from) plus(c.cc, 'rw');
      for (const p of press) if (recent(p, n)) plus(p.cc, 'inc');
      for (const [ip, r] of Object.entries(block)) if (r[2] > fromH) plus(where(ip), 'a');
      for (const x of servers) if (x.at && x.at > from) plus(where(x.v), 'c2');
      for (const ip of phish.items) if (phish.first[ip] > fromH) plus(where(ip), 'ph');
      for (const x of news) if (x.at > from) plus(x.cc, 'nw');
      const all = {};
      for (const p of Object.values(m)) for (const [f, x] of Object.entries(p)) all[f] = (all[f] ?? 0) + x;
      all.rwAll = claims.filter((c) => c.pub > from).length;
      return [k, { cc: m, all }];
    }),
  );

  // ── ransomware ──────────────────────────────────────────────────────────
  const info = new Map((data('rgroups') ?? []).map((g) => [g.g, g])),
    byG = new Map();
  for (const c of claims) (byG.get(c.g) ?? byG.set(c.g, []).get(c.g)).push(c);
  const groups = [...byG]
    .map(([g, l]) => ({
      g,
      n: l.length,
      n7: l.filter((c) => c.pub > ago(7)).length,
      n30: l.filter((c) => c.pub > ago(30)).length,
      p30: l.filter((c) => c.pub <= ago(30) && c.pub > ago(60)).length,
      n90: l.filter((c) => c.pub > ago(90)).length,
      first: l.at(-1).pub,
      last: l[0].pub,
      cc: top(tally(l.map((c) => c.cc)), 6),
      sec: top(tally(l.map((c) => c.sector)), 5),
      m: months.map((m) => l.filter((c) => c.pub.startsWith(m)).length),
      what: info.get(g)?.what || undefined,
      url: info.get(g)?.url || undefined,
      ttp: info.get(g)?.ttp?.length ? info.get(g).ttp : undefined,
      att: attOf(g) ?? undefined,
    }))
    .sort((a, b) => b.n30 - a.n30 || b.n - a.n);
  const l30 = claims.filter((c) => c.pub > ago(30)),
    p30 = claims.filter((c) => c.pub <= ago(30) && c.pub > ago(60));
  // The day the second tracker begins: the months before count a little less.
  const wide = second.reduce((d, c) => (c.pub < d ? c.pub : d), today).slice(0, 10);
  const ransomware = {
    months,
    groups,
    tracked: info.size,
    d1: claims.filter((c) => c.pub > ago(1)).length,
    d7: claims.filter((c) => c.pub > ago(7)).length,
    d30: l30.length,
    p30: p30.length,
    total: claims.length,
    wide,
    press: l30.filter((c) => c.news.length).length,
    cc30: top(tally(l30.map((c) => c.cc)), 60),
    cc365: top(tally(claims.map((c) => c.cc)), 80),
    sec30: top(tally(l30.map((c) => c.sector)), 20),
    sec365: top(tally(claims.map((c) => c.sector)), 20),
    noCountry30: l30.filter((c) => !c.cc).length,
    noSector30: l30.filter((c) => !c.sector).length,
  };

  // Year by year since the first known claims.
  const perYear = tally([...claims, ...past].map((c) => c.pub.slice(0, 4))),
    years = [...new Set(past.map((c) => c.pub.slice(0, 4)))].sort();
  Object.assign(ransomware, {
    all: claims.length + past.length,
    years: [...perYear].sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    files: years,
    ccAll: top(tally([...claims, ...past].map((c) => c.cc)), 200),
    old: [...new Set(past.map((c) => c.g))].filter((g) => !byG.has(g)).sort(),
  });
  const row = (c) => [
    c.id,
    c.pub,
    c.at,
    c.g,
    c.v ?? null,
    c.d ?? null,
    c.cc,
    c.sector,
    c.url || null,
    c.news?.[0]?.[0] ?? c.press ?? null,
  ];
  const victims = Object.fromEntries([
    ...months.map((m) => [
      `victims/${m}.json`,
      { at: new Date(now).toISOString(), rows: claims.filter((c) => c.pub.startsWith(m)).map(row) },
    ]),
    ...years.map((y) => [
      `victims/${y}.json`,
      { at: seenAt('rpast'), rows: past.filter((c) => c.pub.startsWith(y)).map(row) },
    ]),
  ]);

  // ── vulnerabilities ─────────────────────────────────────────────────────
  /** Exploits anyone can get, CISA's reading, and what Europe says: the same for every flaw. */
  const more = (c, poc) => {
    const x = {
      m: msf[c]?.length ? msf[c] : undefined,
      e: edb[c]?.length ? edb[c] : undefined,
      p: poc ? 1 : undefined,
    };
    return {
      x: x.m || x.e || x.p ? x : undefined,
      ss: ssvc[c]?.[0] ?? undefined,
      eu: euvd[c] ?? undefined,
      ot: otBy.get(c),
    };
  };
  const otBy = new Map(adv.flatMap((a) => a.cves.map((c) => [c, a.id])));
  const old = ago(365).slice(0, 10),
    critBy = new Map(crit.map((v) => [v.cve, v]));
  const vulns = kev.map((v) => {
    const k = kevCvss[v.cve] ?? [],
      n = critBy.get(v.cve);
    return {
      c: v.cve,
      k: 1,
      ve: v.vendor,
      p: v.product,
      n: v.name,
      w: v.added > old ? v.what : v.what.slice(0, 200),
      a: v.added,
      d: v.due,
      r: v.ransom ? 1 : undefined,
      s: n?.cvss ?? k[0] ?? null,
      sv: n?.v ?? k[1] ?? null,
      av: n?.vector ?? k[2] ?? null,
      cwe: n?.cwe ?? k[3] ?? [],
      pub: n?.pub?.slice(0, 10) ?? k[4] ?? null,
      m: n?.mod?.slice(0, 10) ?? k[5] ?? null,
      fx: v.fix || n?.fix || k[6] ? 1 : undefined,
      e: epss[v.cve]?.[0] ?? null,
      q: epss[v.cve]?.[1] ?? null,
      u: v.refs,
      adv: advOf.get(v.cve),
      vec: n?.vec ?? k[7] ?? undefined,
      ver: ranges(n?.ver?.length ? n.ver : k[8], v.vendor, v.product),
      do: v.todo || undefined,
      ...more(v.cve, n?.poc || k[9]),
    };
  });
  for (const v of crit)
    if (!inKev.has(v.cve))
      vulns.push({
        c: v.cve,
        ve: v.vendor,
        p: v.product,
        w: v.cvss >= 9 ? v.what : v.what.slice(0, 200),
        s: v.cvss,
        sv: v.v,
        av: v.vector,
        cwe: v.cwe,
        pub: v.pub?.slice(0, 10),
        m: v.mod?.slice(0, 10) ?? null,
        fx: v.fix ? 1 : undefined,
        e: epss[v.cve]?.[0] ?? null,
        q: epss[v.cve]?.[1] ?? null,
        u: v.refs,
        adv: advOf.get(v.cve),
        vec: v.vec ?? undefined,
        ver: ranges(v.ver, v.vendor, v.product),
        ...more(v.cve, v.poc),
      });
  for (const v of vulns) {
    if (!v.ver.length) delete v.ver;
    const [level, why] = priority(v, now);
    v.pr = level;
    v.wy = why;
  }
  const flawOf = new Map(vulns.map((v) => [v.c, v.pr]));
  for (const e of events)
    e.pri = eventPriority(
      e,
      e.type === 'kev' || e.type === 'cve' || e.type === 'ot'
        ? Math.min(...(e.cve ?? []).map((c) => flawOf.get(c) ?? 9), 9) % 9 || undefined
        : undefined,
    );

  // ── actors ──────────────────────────────────────────────────────────────
  const mBy = new Map();
  for (const m of misp) if (m.att) (mBy.get(m.att) ?? mBy.set(m.att, []).get(m.att)).push(m);
  const actors = att.groups.map((g) => {
    const m = (mBy.get(g.id) ?? []).sort((a, b) => b.to.length - a.to.length),
      r = m.find((x) => x.from);
    return {
      id: g.id,
      name: g.name,
      alias: g.alias,
      what: g.what,
      mod: g.mod,
      url: g.url,
      t: [...new Set(g.t)],
      s: [...new Set(g.s)],
      c: g.c,
      v: g.v?.length ? g.v : undefined,
      mot: motive(m.find((x) => x.type)?.type, `${g.what} ${m[0]?.what ?? ''}`),
      from: r?.from ?? null,
      conf: r?.conf ?? null,
      to: [...new Set(m.flatMap((x) => x.to))],
      type: m.find((x) => x.type)?.type ?? null,
      sectors: m[0]?.sectors ?? [],
      refs: r?.refs ?? m[0]?.refs ?? [],
    };
  });
  for (const m of misp)
    if (!m.att && (m.from || m.to.length || m.what))
      actors.push({
        id: `M-${sha(m.name).slice(0, 8)}`,
        name: m.name,
        alias: m.alias.slice(0, 14),
        what: m.what.slice(0, 320),
        from: m.from,
        conf: m.conf,
        to: m.to,
        type: m.type,
        mot: motive(m.type, m.what),
        sectors: m.sectors,
        refs: m.refs,
        url: 'https://github.com/MISP/misp-galaxy',
        t: [],
        s: [],
        c: [],
      });
  const use = tally(actors.flatMap((a) => a.t));
  const knowledge = {
    actors,
    soft: att.soft.map((s) => [s.id, s.name, s.kind === 'tool' ? 1 : 0]),
    camps: att.camps.map((c) => ({ ...c, t: [...new Set(c.t)], s: [...new Set(c.s)] })),
    tactics: att.tactics.map((t) => [t.id, t.name]),
    tech: att.tech.map((t) => [t.id, t.name, t.tac, use.get(t.id) ?? 0]),
    reports: reports
      .map((r) => ({
        id: r.id,
        src: r.src,
        title: r.title,
        at: r.at?.slice(0, 10) ?? null,
        url: r.url,
        n: r.ioc.length,
        t: r.ttp?.length ? r.ttp : undefined,
        act: mentioned(r.title),
      }))
      .sort((a, b) => ((a.at ?? '') < (b.at ?? '') ? 1 : -1)),
  };

  const national = home('DZ', {
    claims,
    past,
    press,
    ips,
    infraC2,
    nets,
    news,
    misp,
    windows,
    cc,
    where,
    who,
    inPress,
  });
  const crit7 = vulns.filter((v) => v.s >= 9 && v.pub > ago(7)).length,
    kev30 = kev.filter((v) => v.added > ago(30)).length;
  const told = reports.map((r) => ({ ...r, act: mentioned(r.title) })),
    links = graph({
      now,
      att,
      ics,
      actors,
      groups,
      claims,
      reports: told,
      news: threats,
      advisories,
      adv,
      vulns,
      servers: infraC2.map((x) => ({ ...x, src: 'on' in x ? 'feodo' : 'c2intel' })),
      M,
    });
  const actors30 = groups.filter((g) => g.n30).length;
  // Groups are given with their name: a reader should not need a second file to know who G0032 is.
  const nameBy = new Map(actors.map((a) => [a.id, a.name]));
  for (const e of events) if (e.act) e.act = e.act.length ? e.act.map((a) => [a, nameBy.get(a) ?? a]) : undefined;
  for (const c of claims) if (INDUSTRY.has(c.sector) && c.pub > ago(30)) add(c.cc, 'ot30');
  const C = campaigns({ att, ics, reports: told, now }),
    O = industrial({ advAll, adv, claims, press, ics, vulns, now, sectorOf }),
    S = supply({ packs, vulns, actors, att, news: threats, now }),
    P = places({ claims, actors, news: threats, press, vulns, now }),
    W = warnings({ now, events, claims, groups, vulns, news: threats, supply: S, labs: LABS });
  const F = {
    months: O.months,
    zones: REGIONS,
    fields: fields({
      now,
      claims,
      press,
      actors,
      camps: C.camps,
      adv: O.adv,
      vulns,
      news: threats,
      alerts: W,
      months: O.months,
      sectorOf,
    }),
  };
  for (const [c, p] of Object.entries(P)) if (p.vx) add(c, 'vx', p.vx.length);
  // Thirty days in one line per figure, and the same figure over the period before: the cards of the home page.
  counts = Object.fromEntries(
    Object.entries({ ...counts, [today]: ips.length })
      .sort()
      .slice(-400),
  );
  const month30 = cal.slice(-30),
    perDay = (l) => {
      const m = tally(l);
      return month30.map((d) => m.get(d) ?? 0);
    },
    // The NVD answer covers two weeks: no line longer than that can be drawn from it.
    grave = vulns.filter((v) => v.s >= 9 && v.pub > ago(14)),
    month = {
      days: month30,
      inc: perDay(press.filter((p) => recent(p, 31)).map((p) => p.pub.slice(0, 10))),
      claims: sRansom.slice(-30),
      kev: sKev.slice(-30),
      crit: perDay(grave.map((v) => v.pub)).slice(-14),
      ips: month30.map((d) => counts[d] ?? null),
      before: {
        claims: claims.filter((c) => c.pub > ago(14) && c.pub <= ago(7)).length,
        kev: kev.filter((v) => v.added > ago(14) && v.added <= ago(7)).length,
        crit: grave.length - crit7,
        ips: counts[ago(7).slice(0, 10)] ?? null,
      },
    };
  const summary = {
    at: new Date(now).toISOString(),
    // When each source last answered: enough for the page to tell which ones are on time.
    srcs: CONNECTORS.filter((c) => state.health?.[c.id]).map((c) => {
      const s = state.health[c.id];
      return [c.id, c.every, s.ok ? iso2(s.ok) : null, s.err ? 1 : 0, (s.runs ?? '').slice(-5)];
    }),
    level: shield.level,
    kpi: {
      obs24,
      obsSince: Number.isFinite(known) ? iso(known) : null,
      services,
      new24,
      critical7: crit7,
      published14: data('nvd')?.published14 ?? null,
      claims1: ransomware.d1,
      claims7: ransomware.d7,
      inc1: press.filter((p) => recent(p, 1)).length,
      inc7: press.filter((p) => recent(p, 7)).length,
      incOk30: press.filter((p) => recent(p, 30) && proof(p)).length,
      kev7: kev.filter((v) => v.added > ago(7)).length,
      kev1: kev.filter((v) => v.added > ago(1)).length,
      groups7: new Set(claims.filter((c) => c.pub > ago(7)).map((c) => c.g)).size,
      now1: vulns.filter((v) => v.pr === 1).length,
      camps: C.camps.length,
      camps30: C.reports.filter((r) => r.at > ago(30)).length,
      named30: C.reports.filter((r) => r.act && r.at > ago(30)).length,
      ics30: adv.filter((a) => a.at > ago(30)).length,
      ot30: O.claims30,
      packs7: S.d7,
      malware: M.rows.length,
      eu: Object.keys(euvd).length,
      claims30: ransomware.d30,
      claimsPrev30: ransomware.p30,
      groups30: actors30,
      incidents30: press.filter((p) => recent(p, 30)).length,
      kev30,
      kev: kev.length,
      kevRansom: kev.filter((v) => v.ransom).length,
      ips: ips.length,
      c2: infraC2.length,
      phishing: phish.items.length,
      actors: att.groups.length,
      attributed: misp.filter((m) => m.from).length,
      reports: reports.length,
      news24: threats.filter((x) => x.at > ago(1)).length,
      news7: threats.filter((x) => x.at > ago(7)).length,
      indicators: slow.size + [...fast.keys()].filter((k) => !slow.has(k)).length,
      critEpss: vulns.filter((v) => v.k && v.e >= 0.5).length,
    },
    pulse: month,
    countries: cc,
    windows,
    ports: shield.ports,
    top30: ransomware.cc30.slice(0, 8),
    sectors30: ransomware.sec30.slice(0, 8),
    flows: {
      apt: [...flows].map(([k, g]) => [k.slice(0, 2), k.slice(2), g.length, g.slice(0, 6)]).sort((a, b) => b[2] - a[2]),
      web: radar?.web ?? null,
      ddos: radar?.ddos ?? null,
      ddosTarget: radar?.target ?? null,
    },
  };
  const lasting = shards(slow),
    quick = shards(fast);
  summary.shards = lasting.map((s, i) => Object.keys(s).length + Object.keys(quick[i]).length);
  return {
    files: {
      'summary.json': summary,
      'events.json': { at: summary.at, events },
      'series.json': { days: cal, ransom: sRansom, kev: sKev, press: sPress, two, geo, attack: days },
      'ransomware.json': ransomware,
      'vulns.json': { at: summary.at, epss: data('epss')?.day ?? null, vulns },
      ...victims,
      // Apart from every other count: these are neither claims by criminals nor attacks told by the press.
      // Always there, since the page of the data names it. Empty until the first reading.
      'exposed.json': shownFile(data('shodan') ?? { by: {}, all: 0 }, { at: readAt('shodan') ?? summary.at, where }),
      ...(data('hibp') ? { 'breaches.json': breachTable(data('hibp'), readAt('hibp') ?? summary.at, ago) } : {}),
      'ips.json': {
        at: summary.at,
        rows: ips,
        nets: Object.fromEntries(nets.map((n) => [n.as, n.name])),
      },
      'news.json': { at: summary.at, items: news },
      'pulse.json': {
        at: summary.at,
        since: kept.since,
        rows: pulse(events, now),
        doms: Object.entries(baits?.added ?? {})
          .filter(([, t]) => t > nowH - 168)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 1500)
          .map(([d, t]) => [d, iso(t)]),
      },
      'situation.json': {
        ...situation({
          now,
          at: summary.at,
          claims,
          press,
          kev,
          vulns,
          events,
          reports: told,
          news: threats,
          alerts: W,
          packs,
          servers,
          leaks: L.main,
          sectorOf,
        }),
        since: kept.since,
      },
      ...(baits
        ? {
            // One text, read whole by the page that searches it: what a reader looks for is then never sent anywhere.
            'phish.json': {
              at: seenAt('phishdom'),
              from: 'Phishing.Database, MIT License, Copyright (c) 2018-2026 Mitchell Krog, Nissar Chababy and Phishing.Database contributors',
              list: baits.list,
            },
            'lures.json': {
              at: summary.at,
              read: seenAt('phishdom'),
              since: iso(baits.since),
              total: baits.list.split('\n').length,
              added: Object.entries(baits.added)
                .sort((a, b) => b[1] - a[1])
                .map(([d, t]) => [d, iso(t)]),
              ...baits.stats,
              // Counted before a brand left the table, until the list is read again.
              brands: (baits.stats?.brands ?? []).filter((b) => BRANDS.some((x) => x[0] === b[0])),
            },
          }
        : {}),
      'reports.json': {
        at: summary.at,
        list: periods({ now, claims, press, vulns, news, groups, attack: days }),
      },
      'leaks.json': { ...L.main, wide },
      ...L.months,
      'leaks.atom': feed('leaks.atom', 'Tellurion: claimed data leaks', () => true),
      'leaks-maghreb.atom': feed('leaks-maghreb.atom', 'Tellurion: claimed data leaks, Maghreb and Egypt', nile),
      'leaks-vital.atom': feed('leaks-vital.atom', 'Tellurion: claimed data leaks, essential services', vital),
      'sectors.json': { at: summary.at, ...F },
      'warning.json': { at: summary.at, rows: W },
      'warning.feed.json': jsonFeed(W, site),
      'warning.atom': atomFeed(W, site, now),
      'dz.json': { at: summary.at, ...national },
      'actors.json': knowledge,
      'malware.json': { at: summary.at, rows: M.rows },
      ...Object.fromEntries(M.shards.map((s, i) => [`malware/${i.toString(16)}.json`, s])),
      'campaigns.json': { at: summary.at, ...C },
      'attack.json': { at: seenAt('attack'), ...matrix(att, ics, mob, actors) },
      'defend.json': { at: seenAt('attack'), ...defend(att, mob, ics) },
      'ot.json': { at: summary.at, ...O },
      'supply.json': { at: summary.at, ...S },
      'places.json': { at: summary.at, places: P },
      'links.json': { at: summary.at, ...links, urls: papers(told, threats, advisories, adv) },
      'africa.json': { at: summary.at, ...africa({ claims, press, news: threats, months, countries: cc, windows }) },
      // The few flaws shown on the home page, so that it does not need the whole catalogue.
      'first.json': {
        at: summary.at,
        first: vulns
          .filter((v) => v.pr === 1)
          .sort((a, b) => ((a.a ?? a.eu?.[1] ?? '') < (b.a ?? b.eu?.[1] ?? '') ? 1 : -1))
          .slice(0, 6)
          .map(({ c, ve, p, a, wy }) => ({ c, ve, p, a, wy })),
      },
      'trends.json': {
        at: summary.at,
        wide,
        ...trends({
          advAll,
          claims,
          kev,
          press: press.filter(timely),
          months,
          adv,
          reports: told,
          packs,
        }),
      },
      'find.json': {
        at: summary.at,
        rows: finder({ groups, actors, mal: M.rows, vulns, att, ics, camps: C.camps, claims, now }),
      },
      'evolution.json': {
        at: summary.at,
        kin: kin(M.docs, (n) => M.ofName(n) ?? n),
        gangs: gangs([...claims, ...past], now),
        // Year a family was first documented, by kind: only a small part of the catalogue says it.
        dated: M.rows.filter((r) => r[4]).map((r) => [r[0], r[1], r[4]]),
      },
      'servers.json': serverFile(farm, {
        at: summary.at,
        where,
        who,
        softOf: (tool) => softByName.get(flat(tool)),
      }),
      'infra.json': {
        c2: infraC2.sort((a, b) => ((a.first ?? '') < (b.first ?? '') ? 1 : -1)),
        top: shield.ips
          .filter((x) => x[2] >= 5)
          .slice(0, 100)
          .map(([v, n, t]) => ({ v, n, t, cc: where(v) })),
        nets: nets.slice(0, 60),
        overlap: [...pairs].map(([k, n]) => [...k.split(' '), n]).sort((a, b) => b[2] - a[2]),
      },
    },
    ioc: lasting,
    seen: quick,
    days,
    counts,
    book: L.book,
    memory: kept,
    hosts: farm,
    stats: { events: events.length, dropped, indicators: summary.kpi.indicators },
  };
}

/** Claims of the yearly files that the monthly ones do not hold, the latest first. */
export function older(years, claims, months) {
  const has = new Set(claims.map((c) => c.id)),
    held = new Set(months);
  return Object.values(years ?? {})
    .flat()
    .filter((c) => !has.has(c.id) && !held.has(c.pub.slice(0, 7)))
    .map((c) => ({ ...c, cc: landOf(c) }))
    .sort((a, b) => (a.pub < b.pub ? 1 : -1));
}
/** The same group naming the same organisation again within two months is one claim, told twice: the first one stays. */
export function once(l) {
  const last = new Map();
  return [...l]
    .sort((a, b) => (a.pub < b.pub ? -1 : 1))
    .filter((c) => {
      const who = c.d ?? c.v?.toLowerCase(),
        k = `${c.g} ${who}`,
        t = Date.parse(c.pub);
      if (who && t - (last.get(k) ?? -Infinity) < 60 * DAY) return false;
      last.set(k, t);
      return true;
    })
    .reverse();
}
/** One country in full. Written for Algeria; works for any code. */
function home(code, d) {
  const mine = d.ips.filter((r) => r[1] === code),
    ops = new Map();
  for (const r of mine) {
    const a = d.who(r[0]);
    if (!a) continue;
    const o = ops.get(a[0]) ?? ops.set(a[0], { as: a[0], name: a[1], n: 0, at: 0, c2: 0, ph: 0 }).get(a[0]);
    o.n++;
    if (r[2] & 1) o.at++;
    if (r[2] & 4) o.c2++;
    if (r[2] & 8) o.ph++;
  }
  const line = (c) => ({
    id: c.id,
    pub: c.pub,
    at: c.at,
    g: c.g,
    v: c.v ?? null,
    d: c.d ?? null,
    s: c.sector,
    url: c.url || null,
  });
  const around = ['MA', 'TN', 'LY', 'EG', 'MR', 'ML', 'NE'];
  return {
    cc: code,
    claims: d.claims.filter((c) => c.cc === code).map(line),
    past: once(d.past.filter((c) => c.cc === code)).map(line),
    press: d.press.filter((p) => p.cc === code).map((p) => ({ at: p.at, title: p.title, url: p.url, v: p.victim })),
    news: d.news.filter((n) => n.cc === code).slice(0, 40),
    ips: mine.slice(0, 400).map((r) => [...r, d.who(r[0])?.[1] ?? null]),
    total: mine.length,
    ops: [...ops.values()].sort((a, b) => b.n - a.n).slice(0, 20),
    c2: d.infraC2.filter((x) => x.cc === code).slice(0, 60),
    actors: d.misp
      .filter((m) => m.to.includes(code))
      .map((m) => ({ name: m.name, from: m.from, conf: m.conf, what: m.what.slice(0, 260), ref: m.refs[0] ?? null })),
    around: around.map((c) => [
      c,
      d.cc[c]?.rw365 ?? 0,
      d.cc[c]?.a ?? 0,
      d.ips.filter((r) => r[1] === c).length,
      once([...d.claims, ...d.past].filter((x) => x.cc === c)).length,
    ]),
  };
}
