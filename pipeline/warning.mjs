/**
 * Early warning: what changed over the last fourteen days and deserves a look now.
 * Nothing is predicted. Each alert comes from one written rule, and carries what the rule saw: severity, confidence,
 * date, sources and reasons. A claim by criminals stays a claim, and a rise in claims is not a rise in attacks.
 */
import { ESSENTIAL } from './sectors.mjs';

const DAY = 864e5,
  SPAN = 14;
export const KINDS = ['ransom', 'flaw', 'group', 'phish', 'supply', 'malware', 'ioc', 'vital'];
/** Who speaks: a public body, researchers, the press, or criminals. */
export const VOICE = ['official', 'research', 'press', 'claim', 'count'];
const RANK = { critical: 0, high: 1, medium: 2, low: 3 };
const LURE = /phish|smish|quish|vish|hame[cç]onn|scam|arnaque|fake (login|badge|page)/i;
const CHAIN =
  /npm|pypi|rubygems|nuget|crates\.io|packag|supply.?chain|cha[iî]ne d.approvisionnement|backdoor|extension/i;
const median = (l) => (l.length ? l.toSorted((a, b) => a - b)[l.length >> 1] : 0);

export function warnings({ now, events, claims, groups, vulns, news, supply, labs }) {
  const since = new Date(now - SPAN * DAY).toISOString(),
    out = [],
    /** `t`: a title worded by us (key and values), or the title of the source as it is. */
    add = (w) => out.push({ cc: null, ...w, src: w.src.slice(0, 6), why: w.why.filter(Boolean) }),
    ev = events.filter((e) => e.pub >= since);

  // ── ransomware: a name never seen before, or a pace that doubles ────────
  const start = claims.at(-1)?.pub ?? '';
  for (const g of groups) {
    const last = claims.find((c) => c.g === g.g),
      to = ['ransomware', g.g],
      src = [['rlive', last?.url ?? null]],
      pace = (g.n30 - g.n7) / 23;
    // A group of the first month of the archive is not new: nobody knows what it did before.
    if (g.first >= since && Date.parse(g.first) - Date.parse(start) > 60 * DAY && g.n >= 3)
      add({
        id: `new-${g.g}`,
        k: 'ransom',
        sev: g.n >= 15 ? 'high' : 'medium',
        conf: 40,
        at: g.last,
        by: 'claim',
        t: ['new', g.g],
        why: [['first', g.first.slice(0, 10)], ['claims', g.n], g.sec[0] && ['sector', g.sec[0][0]]],
        src,
        to,
      });
    else if (g.n7 >= 10 && g.n7 / 7 >= 2 * pace)
      add({
        id: `pace-${g.g}-${g.last.slice(0, 10)}`,
        k: 'ransom',
        sev: g.n7 >= 30 ? 'high' : 'medium',
        conf: 40,
        at: g.last,
        by: 'claim',
        t: ['pace', g.g],
        why: [['week', g.n7, Math.round(pace * 70) / 10], g.sec[0] && ['sector', g.sec[0][0]]],
        src,
        to,
      });
  }

  // ── flaws used in attacks: one alert for each product and day ───────────
  const lots = new Map();
  for (const v of vulns) {
    const at = [v.a, v.eu?.[1]].filter(Boolean).sort()[0];
    if (!at || at < since.slice(0, 10) || v.pr > 2) continue;
    const k = `${v.ve}|${at}`;
    (lots.get(k) ?? lots.set(k, []).get(k)).push({ ...v, at });
  }
  for (const l of lots.values()) {
    const [v] = l.toSorted((a, b) => (b.s ?? 0) - (a.s ?? 0)),
      e = Math.max(...l.map((x) => x.e ?? 0));
    add({
      id: `flaw-${v.c}`,
      k: 'flaw',
      sev: l.some((x) => x.r || x.s >= 9) ? 'critical' : 'high',
      conf: l.some((x) => x.k) ? 98 : 90,
      at: `${v.at}T12:00:00.000Z`,
      by: 'official',
      t: ['flaw', v.p.toLowerCase().startsWith(v.ve.toLowerCase()) ? v.p : `${v.ve} ${v.p}`, l.length],
      why: [
        l.some((x) => x.k) && ['kev'],
        l.some((x) => x.eu) && ['eu'],
        l.some((x) => x.r) && ['used'],
        l.some((x) => x.x?.m || x.x?.e) && ['tool'],
        v.s !== null && ['cvss', v.s],
        e >= 0.1 && ['epss', Math.round(e * 100)],
      ],
      src: [l.some((x) => x.k) && ['kev', v.u?.[0] ?? null], l.some((x) => x.eu) && ['euvd', null]].filter(Boolean),
      cve: l.map((x) => x.c).slice(0, 12),
      to: ['vulns', v.c],
    });
  }

  // ── what researchers published: groups, malware, indicators ─────────────
  for (const e of ev) {
    if (!['apt', 'malware', 'report'].includes(e.type)) continue;
    // An investigation without enough to search for is only something to read.
    if (e.type === 'report' && !(e.n >= 10)) continue;
    const k = LURE.test(e.title) ? 'phish' : e.type === 'apt' ? 'group' : e.type === 'malware' ? 'malware' : 'ioc';
    add({
      id: `ev-${e.id}`,
      k,
      sev: e.n >= 50 || e.cve?.length ? 'high' : 'medium',
      conf: e.conf,
      at: e.pub,
      by: 'research',
      t: e.title,
      why: [
        ['study'],
        e.n >= 10 && ['found', e.n],
        e.cve?.length && ['cves', e.cve.length],
        e.mal?.length && ['family', e.mal[0]],
        e.grp && ['named', e.grp],
      ],
      src: [[e.src, e.url]],
      act: e.act?.length ? e.act.slice(0, 4) : undefined,
      cve: e.cve?.slice(0, 12),
      to: e.id.startsWith('rep-') ? ['campaigns', e.id.slice(4)] : null,
    });
  }

  // ── phishing and supply chain in the news ───────────────────────────────
  for (const n of news) {
    if (n.at < since) continue;
    const k =
      n.cat.includes('phishing') && LURE.test(n.title)
        ? 'phish'
        : n.cat.includes('supply') && CHAIN.test(n.title)
          ? 'supply'
          : null;
    if (!k || out.some((w) => w.src[0]?.[1] === n.url)) continue;
    const lab = labs.has(n.src),
      several = n.also.length > 0;
    add({
      id: `nw-${n.id}`,
      k,
      sev: several || n.cves.length ? 'high' : 'medium',
      conf: Math.min(95, (lab ? 85 : 60) + (several ? 15 : 0)),
      at: n.at,
      by: lab ? 'research' : 'press',
      cc: n.cc,
      t: n.title,
      why: [
        [lab ? 'study' : 'press'],
        several && ['several', n.also.length + 1],
        n.cves.length && ['cves', n.cves.length],
      ],
      src: [[n.src, n.url], ...n.also.slice(0, 5)],
      cve: n.cves.length ? n.cves.slice(0, 12) : undefined,
      to: null,
    });
  }
  // A day with far more malicious packages than usual: often a single campaign.
  const by = supply?.byDay ?? [],
    days = supply?.days ?? [];
  for (let i = Math.max(30, by.length - SPAN); i < by.length; i++) {
    const usual = median(by.slice(i - 30, i));
    if (by[i] >= 20 && by[i] >= 3 * Math.max(usual, 1))
      add({
        id: `pk-${days[i]}`,
        k: 'supply',
        sev: by[i] >= 100 ? 'high' : 'medium',
        conf: 85,
        at: `${days[i]}T12:00:00.000Z`,
        by: 'count',
        t: ['packs', by[i]],
        why: [['usual', usual]],
        src: [['osv', 'https://osv.dev/list?q=MAL-']],
        to: ['supply', ''],
      });
  }

  // ── essential services: machines, hospitals, power, transport, State ────
  for (const e of ev) {
    if (e.type === 'ot' && e.cvss >= 9)
      add({
        id: `ev-${e.id}`,
        k: 'vital',
        sev: 'critical',
        conf: e.conf,
        at: e.pub,
        by: 'official',
        t: e.title,
        why: [['plant'], ['cvss', e.cvss], e.cve?.length && ['cves', e.cve.length]],
        src: [[e.src, e.url]],
        cve: e.cve?.slice(0, 12),
        to: ['ot', ''],
      });
    if (e.type === 'incident' && ESSENTIAL.has(e.sector) && e.who)
      add({
        id: `ev-${e.id}`,
        k: 'vital',
        sev: e.status === 'confirmed' ? 'high' : 'medium',
        conf: e.conf,
        at: e.pub,
        by: e.status === 'confirmed' ? 'official' : 'press',
        cc: e.cc,
        t: ['hit', e.who],
        why: [[e.status === 'confirmed' ? 'said' : 'press'], ['sector', e.sector]],
        src: [[e.src, e.url]],
        to: null,
      });
  }
  const ago = (d) => new Date(now - d * DAY).toISOString();
  for (const s of ESSENTIAL) {
    const l = claims.filter((c) => c.sector === s && c.pub > ago(35)),
      week = l.filter((c) => c.pub > ago(7)),
      usual = Math.round(((l.length - week.length) / 4) * 10) / 10;
    if (week.length >= 10 && week.length >= 1.5 * usual)
      add({
        id: `sec-${s}-${week[0].pub.slice(0, 10)}`,
        k: 'vital',
        sev: 'medium',
        conf: 40,
        at: week[0].pub,
        by: 'claim',
        t: ['wave', s],
        why: [
          ['week', week.length, usual],
          ['sector', s],
        ],
        src: [['rlive', null]],
        to: ['ransomware', ''],
      });
  }
  const seen = new Set();
  return out
    .filter((w) => w.at >= since && !seen.has(w.id) && seen.add(w.id))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : RANK[a.sev] - RANK[b.sev] || (a.id < b.id ? -1 : 1)))
    .slice(0, 400);
}

/** The alerts in plain English, for the feeds that other tools read. */
const TITLE = {
  new: (g) => `New name among ransomware groups: ${g}`,
  pace: (g) => `${g} claims far more victims than usual`,
  flaw: (p, n) => `${p}: ${n > 1 ? `${n} flaws` : 'flaw'} used in attacks`,
  packs: (n) => `${n} malicious packages reported in one day`,
  hit: (w) => `Attack reported on an essential service: ${w}`,
  wave: (s) => `Claims on the rise: ${s}`,
};
const REASON = {
  first: (d) => `first claim on ${d}`,
  claims: (n) => `${n} claims so far`,
  week: (n, u) => `${n} claims in 7 days, against ${u} a week before`,
  sector: (s) => `sector: ${s}`,
  kev: () => 'listed as exploited by CISA',
  eu: () => 'listed as exploited by ENISA',
  used: () => 'used by ransomware',
  tool: () => 'public exploit available',
  cvss: (n) => `CVSS ${n}`,
  epss: (n) => `EPSS ${n}%`,
  study: () => 'published by researchers',
  found: (n) => `${n} indicators published`,
  cves: (n) => `${n} CVE named`,
  family: (m) => `malware: ${m}`,
  named: (g) => `tracked as ${g}`,
  press: () => 'reported by the press, not confirmed',
  said: () => 'confirmed by the organisation or an authority',
  several: (n) => `${n} publications tell it`,
  usual: (n) => `usual figure: ${n} a day`,
  plant: () => 'industrial or medical equipment',
};
export const title = (w) => (Array.isArray(w.t) ? TITLE[w.t[0]](...w.t.slice(1)) : w.t);
export const reasons = (w) => w.why.map(([k, ...v]) => REASON[k](...v)).join('; ');
/** JSON Feed 1.1: read by news readers, automation tools and SIEM connectors alike. */
export const jsonFeed = (l, site) => ({
  version: 'https://jsonfeed.org/version/1.1',
  title: 'Tellurion early warning',
  home_page_url: `${site}/early-warning/`,
  feed_url: `${site}/v1/warning.feed.json`,
  language: 'en',
  items: l.slice(0, 100).map((w) => ({
    id: w.id,
    url: `${site}/early-warning/#${encodeURIComponent(w.id)}`,
    external_url: w.src.find((s) => s[1])?.[1] ?? undefined,
    title: title(w),
    content_text: `Severity: ${w.sev}. Confidence: ${w.conf}/100. ${w.by === 'claim' ? 'Claimed by criminals, not verified. ' : ''}Why: ${reasons(w)}.`,
    date_published: w.at,
    tags: [w.k, w.sev, w.by, ...(w.cve ?? [])],
  })),
});
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const atomFeed = (l, site, now) =>
  [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom"><title>Tellurion early warning</title><id>${esc(`${site}/v1/warning.atom`)}</id>`,
    `<link rel="self" href="${esc(`${site}/v1/warning.atom`)}"/><link href="${esc(`${site}/early-warning/`)}"/>`,
    `<updated>${new Date(now).toISOString()}</updated><author><name>Tellurion</name></author>`,
    ...jsonFeed(l, site).items.map(
      (x) =>
        `<entry><id>${esc(x.url)}</id><title>${esc(x.title)}</title><link href="${esc(x.url)}"/><updated>${x.date_published}</updated>${x.tags
          .map((g) => `<category term="${esc(g)}"/>`)
          .join('')}<summary>${esc(x.content_text)}</summary></entry>`,
    ),
    '</feed>',
  ].join('\n');
