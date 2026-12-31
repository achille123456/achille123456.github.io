/**
 * Leak monitor: what criminal groups say they have stolen, read in two public trackers that watch their sites.
 * Only metadata: who is named, by whom, when, how much, what kind of data. The text of the claim, screenshots,
 * samples, magnet links and addresses of criminal sites are never stored, here or anywhere else.
 * A claim stays a claim until someone else speaks: the press, then the organisation itself.
 */
import { AFRICA } from './modules.mjs';
import { ESSENTIAL, guess } from './sectors.mjs';

const DAY = 864e5,
  HOUR = 36e5;
/** From the least to the best established. The number is what the public file carries. */
export const STATUS = ['claimed', 'corroborated', 'confirmed', 'contested', 'withdrawn'];
export const LEVELS = ['low', 'medium', 'high', 'critical'];
/** Kinds of data, worded by us: the list of what was taken is never copied. */
const KINDS = {
  identity:
    /\b(PII|SSNs?|social security|passports?|identity (documents?|cards?)|ID cards?|driver'?s? licen[cs]es?|DLs|personal(ly)? (data|information|identifiable)|date of birth|dates of birth|home address(es)?|donn[ée]es personnelles|datos personales)\b/i,
  health: /\b(PHI|HIPAA|medical|patients?|diagnos\w+|clinical|health (data|records?|information)|lab results)\b/i,
  finance:
    /\b(financ(e|es|ial|ials)|accounting|invoices?|bank(ing)? (statements?|details|accounts?|data|letters?)|tax(es)?|audits?|balance sheets?|budgets?|payments?|credit cards?)\b/i,
  access: /\b(passwords?|credentials?|logins?|private keys?|API keys?|access tokens?|VPN)\b/i,
  staff: /\b(employees?|HR|human resources|payrolls?|salar(y|ies)|personnel|staff|r[ée]sum[ée]s|CVs)\b/i,
  customers: /\b(customers?|clients?|subscribers?|users?|suppliers?|partners?)\b/i,
  legal: /\b(contracts?|agreements?|NDAs?|legal|lawsuits?|litigation|confidential(ity)?)\b/i,
  technical:
    /\b(source code|drawings?|blueprints?|CAD|schematics?|engineering|technical (data|documents?|documentation)|patents?|R&D|research|SCADA|formulas?|projects? (files|documents|data))\b/i,
  mail: /\b(e-?mails?|mailbox(es)?|correspondence|outlook|PST)\b/i,
  bases: /\b(databases?|SQL|DB dumps?|dumps?|backups?|CRM|ERP|SAP)\b/i,
};
export const NATURES = Object.keys(KINDS);
/** The sentence must speak of what was taken: groups also paste the company's own presentation, which says nothing. */
const TAKEN =
  /\b(data|leak\w*|stole\w*|exfiltrat\w*|download\w*|files?|folders?|documents?|records?|dump\w*|archives?|SSNs?|PII|PHI|[KMGT]B)\b|\d\s?[KMGT]B/i;
export function nature(s) {
  const got = new Set();
  for (const part of String(s ?? '')
    .slice(0, 6000)
    .split(/(?<=[.!?;])\s|\n|•|\u2022/))
    if (TAKEN.test(part)) for (const [k, re] of Object.entries(KINDS)) if (re.test(part)) got.add(NATURES.indexOf(k));
  return [...got].sort((a, b) => a - b);
}
const UNIT = { K: 1e3, M: 1e6, G: 1e9, T: 1e12, P: 1e15 };
/** The volume announced, in bytes. The largest figure written: the others are usually parts of it. Null when nothing is said. */
export function volume(s) {
  let best = 0;
  // Capital letters only: "27 to 30" is not 27 terabytes.
  for (const [, n, u] of String(s ?? '')
    .slice(0, 6000)
    .matchAll(/(\d{1,9}(?:[.,]\d{1,3}){0,3})\s?\+?\s?([KMGTP])(?:i?B|b|o|ytes)(?![a-z])/g)) {
    // 1,500 is a thousand and a half; 1,5 is one and a half.
    const v = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n) ? n.replaceAll(',', '') : n.replace(',', '.'),
      b = Number(v) * UNIT[u];
    if (b > best && b <= 5e15) best = b;
  }
  return best >= 1e3 ? Math.round(best) : null;
}
const bare = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** The same organisation under two spellings: "ACME, Inc." and "acme.com" both give "acme". */
export function key(name) {
  let n = bare(name).trim();
  if (/^(www\.)?[a-z\d-]+(\.[a-z\d-]+)+$/.test(n)) {
    const p = n.replace(/^www\./, '').split('.');
    p.pop();
    if (p.length > 1 && /^(com?|org|net|gov|gob|gouv|edu|ac)$/.test(p.at(-1))) p.pop();
    n = p.at(-1);
  }
  return (
    n
      .replace(/\([^)]*\)/g, ' ')
      // What the group adds to the name: "ACME - part 2", "ACME leaks", "ACME samples".
      .replace(
        /[\s\-–:]+((first|second|third|last|full|public)\s+)?(parts?(\s+\d+)?|samples?|leaks?|proofs?)\s*$/g,
        ' ',
      )
      .replace(
        /\b(inc|llc|ltd|limited|corp|corporation|co|company|gmbh|ag|sa|sas|sarl|srl|spa|bv|nv|plc|pty|group|the)\b/g,
        ' ',
      )
      // Letters of every alphabet: a Korean or an Arabic name is a name too.
      .replace(/[^\p{L}\p{N}]/gu, '')
  );
}
/** "Booba Project" for one tracker is "booba team" for the other. */
const side = (g) =>
  bare(g)
    .replace(/\s+(team|project|group|gang|ransomware|leaks?|dataleaks|blog)$/, '')
    .replace(/[^a-z\d]/g, '');
const kin = (a, b) => a === b || (Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a)));
const DENIES =
  /\b(den(y|ies|ied)|refut(e|es|ed)|disputes?|no evidence|d[ée]ment(i|ent)?|desmient[ea]|nega|niega|dementiert)\b/i;
export const TELECOM = /\b(telecom\w*|t[ée]l[ée]com\w*|telekom\w*|mobile operator|internet provider|broadband|isp)\b/i;
export const PHARMA = /\b(pharma\w*|biotech\w*|vaccin\w*|laborator\w+|laboratoires?)\b/i;
/** Health, energy, transport, State, banks, telecoms: what a country cannot do without. */
export const vital = (x) => ESSENTIAL.has(x.sector) || x.sector === 'Financial Services' || TELECOM.test(x.v ?? '');
const NILE = ['DZ', 'MA', 'TN', 'LY', 'MR', 'EG'];

/**
 * How serious it would be if the claim were true, and why. Rules, not a verdict on the victim.
 * The word of criminals alone never reaches "critical": it takes the press or the organisation itself.
 */
export function severity(x) {
  const why = [],
    big = (x.z ?? 0) >= 1e12,
    deep = (x.n ?? []).some((i) => ['identity', 'health', 'access'].includes(NATURES[i])),
    need = vital(x);
  if (need) why.push('vital');
  if (big) why.push('volume');
  if (deep) why.push('sensitive');
  if (x.status === 2) why.push('confirmed');
  const n = why.length,
    lv =
      need && n > 1 && (x.status === 1 || x.status === 2)
        ? 3
        : n > 1 || need
          ? 2
          : n || x.sector || x.z || x.n?.length
            ? 1
            : 0;
  return [lv, why];
}
/** Weight of the information, and the facts it rests on. */
function trust(x) {
  const why = ['criminals'];
  let c = 40;
  if (x.srcs.length > 1) {
    // Two trackers read the same criminal site: this rules out a reading mistake, it proves nothing about the theft.
    c += 5;
    why.push('two');
  }
  if (x.status === 1) c = 65;
  if (x.status === 2) c = 90;
  if (x.status === 3) c = 25;
  if (x.status === 4) c = 20;
  if (x.status) why.push(STATUS[x.status]);
  return [c, why];
}

/**
 * One line per organisation and per group: the two trackers are put together, and a group that publishes
 * the same victim twice within two months has made one claim.
 */
export function gather(rlive, rlook) {
  const out = [],
    by = new Map(),
    crews = new Map(),
    // acme.com and acme.cl are two organisations, unless they bear the same name.
    other = (o, x) => o.d && x.d && o.d !== x.d && (!o.v || !x.v || key(o.v) !== key(x.v)),
    near = (o, t) => o.srcs.length === 1 && Math.abs(Date.parse(o.srcs[0][2]) - t) < 12 * HOUR,
    add = (x, src, url) => {
      const long = (k) => k && k.length > (/^[\x00-\x7f]*$/.test(k) ? 2 : 1),
        // "V&A Inc." leaves two letters: too short to compare, so the name is taken as it is written.
        whole = x.v && !long(key(x.v)) ? `=${bare(x.v).trim()}` : null,
        ks = [...new Set([x.v && key(x.v), x.d && key(x.d), whole])].filter(long),
        t = Date.parse(x.pub),
        g = side(x.g);
      const twin =
        ks
          .flatMap((k) => by.get(k) ?? [])
          .find((o) => kin(o.side, g) && !other(o, x) && Math.abs(Date.parse(o.pub) - t) < 60 * DAY) ??
        // A masked name cannot be compared: the line of the other tracker, same group and same hours, is the same post.
        (src === 'rlook' && crews.get(g)?.find((o) => (!o.v || !x.v) && near(o, t)));
      if (!twin) {
        const o = { ...x, n: x.n ?? [], side: g, srcs: [[src, url, x.pub]], ids: [x.id], again: [] };
        out.push(o);
        if (src === 'rlive') (crews.get(g) ?? crews.set(g, []).get(g)).push(o);
        for (const k of ks) (by.get(k) ?? by.set(k, []).get(k)).push(o);
        return;
      }
      twin.ids.push(x.id);
      if (twin.srcs.some((s) => s[0] === src)) twin.again.push(x.pub);
      else twin.srcs.push([src, url, x.pub]);
      if (x.pub < twin.pub) twin.pub = x.pub;
      for (const f of ['v', 'cc', 'sector', 'd', 'k', 'z', 'press', 'at']) twin[f] ??= x[f] ?? null;
      twin.n = [...new Set([...(twin.n ?? []), ...(x.n ?? [])])].sort((a, b) => a - b);
      if (x.z > (twin.z ?? 0)) twin.z = x.z;
    };
  // One name per group: the one of the first tracker, when it knows the group.
  const crew = new Map(rlive.map((c) => [side(c.g), c.g]));
  const old = (a, b) => (a.pub < b.pub ? -1 : a.pub > b.pub ? 1 : a.id < b.id ? -1 : 1);
  for (const c of [...rlive].sort(old)) add(c, 'rlive', c.url || 'https://www.ransomware.live/');
  for (const c of rlook.map((x) => ({ ...x, own: x.g, g: crew.get(side(x.g)) ?? x.g })).sort(old))
    add(c, 'rlook', `https://www.ransomlook.io/group/${encodeURIComponent(c.own)}`);
  return out;
}

/** `lines` are those of gather(), completed here with their status, confidence and severity: the other pages read the same ones. */
export function leaks({ now, rlive, gone = [], rlook, lines = gather(rlive, rlook), press, book = {}, spoken, read }) {
  const since = book.since ?? new Date(now).toISOString(),
    first = !book.since,
    h = Math.floor(now / HOUR),
    iso = (x) => new Date(x * HOUR).toISOString();
  // Articles by website, and by the exact name of the organisation.
  const at = new Map();
  for (const p of press)
    for (const k of [p.k && `k${p.k}`, p.victim && key(p.victim).length > 4 && `n${key(p.victim)}`])
      if (k) (at.get(k) ?? at.set(k, []).get(k)).push(p);
  const rows = [...lines];
  for (const x of rows) {
    const t = Date.parse(x.pub),
      near = [...new Set([...(at.get(`k${x.k}`) ?? []), ...(x.v ? (at.get(`n${key(x.v)}`) ?? []) : [])])].filter(
        (p) => Date.parse(p.at) > t - 45 * DAY && Date.parse(p.at) < t + 90 * DAY,
      );
    const own = near.map((p) => [p.ok ?? spoken(p.url, x.d), p.url]).find((p) => p[0]) ?? [
        // A link given without a date may speak of an older attack: only the organisation's own page counts then.
        spoken(x.press, x.d) === 'site' ? 'site' : undefined,
      ],
      no = near.find((p) => DENIES.test(p.title));
    x.news = [
      ...near.map((p) => [p.url, p.title, p.at]),
      ...(x.press && !near.some((p) => p.url === x.press) ? [[x.press, null, null]] : []),
    ].slice(0, 5);
    x.status = own[0] ? 2 : no ? 3 : x.news.length ? 1 : 0;
    x.ok = own[0] ?? null;
    // Sector read in the name only when no source gives one.
    if (!x.sector && x.v) {
      x.sector = guess(x.v);
      x.by = x.sector ? 1 : 0;
    }
  }
  // Taken off the list by its source: the line stays in the history, the name does not.
  for (const g of gone)
    rows.push({
      ...g,
      v: null,
      d: null,
      k: null,
      srcs: [['rlive', '', g.pub]],
      ids: [g.id],
      again: [],
      news: [],
      n: [],
      status: 4,
      ok: null,
    });
  // ── memory: when each line was first seen here, and every change of status since ──
  const seen = {},
    was = {},
    log = {};
  for (const x of rows) {
    const hs = x.ids.map((i) => book.seen?.[i]).filter((v) => v !== undefined);
    // Lines that were already there on the first day have no date of detection of ours: none is invented.
    x.seen = hs.length ? Math.min(...hs) : x.ids.some((i) => book.was?.[i] !== undefined) || first ? null : h;
    if (x.seen !== null) seen[x.id] = x.seen;
    const before = x.ids.map((i) => book.was?.[i]).find((v) => v !== undefined),
      story = x.ids.map((i) => book.log?.[i]).find(Boolean) ?? [];
    if (before !== undefined && before !== x.status) story.push([h, before, x.status]);
    was[x.id] = x.status;
    if (story.length) log[x.id] = story.slice(-12);
    x.log = story;
    [x.sev, x.why] = severity(x);
    [x.conf, x.on] = trust(x);
  }
  rows.sort((a, b) => (a.pub < b.pub ? 1 : a.pub > b.pub ? -1 : a.id < b.id ? 1 : -1));
  // Other groups that name the same organisation.
  const same = new Map();
  for (const x of rows)
    if (x.v && key(x.v).length > 3) (same.get(key(x.v)) ?? same.set(key(x.v), []).get(key(x.v))).push(x);
  const line = (x) => [
    x.id,
    x.g,
    x.v ?? null,
    x.d ?? null,
    x.cc ?? null,
    x.sector ?? null,
    x.pub,
    x.at && x.at.slice(0, 10) !== x.pub.slice(0, 10) ? x.at : null,
    x.seen === null ? null : iso(x.seen),
    x.z ?? null,
    x.n ?? [],
    x.status,
    x.conf,
    x.sev,
    x.why,
    x.on,
    x.srcs,
    x.news,
    x.ok,
    x.log.map(([t, a, b]) => [iso(t), a, b]),
    x.again,
    x.v
      ? (same.get(key(x.v)) ?? [])
          .filter((o) => o !== x)
          .map((o) => [o.id, o.g, o.pub])
          .slice(0, 6)
      : [],
    x.by ? 1 : 0,
  ];
  // ── figures ──
  const ago = (d) => new Date(now - d * DAY).toISOString(),
    days = Array.from({ length: 365 }, (_, i) => new Date(now - (364 - i) * DAY).toISOString().slice(0, 10)),
    months = [...new Set(days.map((d) => d.slice(0, 7)))].slice(-12),
    live = rows.filter((x) => x.status !== 4),
    count = (l, f) => {
      const m = new Map();
      for (const x of l) if (f(x)) m.set(f(x), (m.get(f(x)) ?? 0) + 1);
      return m;
    },
    rank = (m, n) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n),
    span = (d) => {
      const l = live.filter((x) => x.pub > ago(d)),
        z = l.filter((x) => x.z);
      return {
        n: l.length,
        prev: live.filter((x) => x.pub <= ago(d) && x.pub > ago(2 * d)).length,
        st: STATUS.map((_, i) => rows.filter((x) => x.pub > ago(d) && x.status === i).length),
        sev: LEVELS.map((_, i) => l.filter((x) => x.sev === i).length),
        z: z.reduce((a, x) => a + x.z, 0),
        zn: z.length,
        cc: rank(
          count(l, (x) => x.cc),
          60,
        ),
        sec: rank(
          count(l, (x) => x.sector),
          20,
        ),
        data: rank(
          count(
            l.flatMap((x) => x.n.map((i) => ({ i }))),
            (x) => NATURES[x.i],
          ),
          12,
        ),
        noCc: l.filter((x) => !x.cc).length,
        noSec: l.filter((x) => !x.sector).length,
        only: ['rlive', 'rlook'].map((s) => l.filter((x) => x.srcs.length === 1 && x.srcs[0][0] === s).length),
      };
    },
    perDay = count(live, (x) => x.pub.slice(0, 10)),
    perMonth = count(live, (x) => x.pub.slice(0, 7));
  const crews = new Map();
  for (const x of live) (crews.get(x.g) ?? crews.set(x.g, []).get(x.g)).push(x);
  const groups = [...crews]
    .map(([g, l]) => {
      const n = (d, from = 0) => l.filter((x) => x.pub > ago(d) && x.pub <= ago(from)).length;
      return {
        g,
        n: l.length,
        n7: n(7),
        p7: n(14, 7),
        n30: n(30),
        p30: n(60, 30),
        first: l.at(-1).pub,
        last: l[0].pub,
        m: months.map((m) => l.filter((x) => x.pub.startsWith(m)).length),
        cc: rank(
          count(l, (x) => x.cc),
          6,
        ),
        sec: rank(
          count(l, (x) => x.sector),
          5,
        ),
        z: l.reduce((a, x) => a + (x.z ?? 0), 0),
        zn: l.filter((x) => x.z).length,
        ok: l.filter((x) => x.status === 1 || x.status === 2).length,
        v: l
          .filter((x) => x.v)
          .slice(0, 6)
          .map((x) => [x.id, x.v, x.pub]),
      };
    })
    .sort((a, b) => b.n30 - a.n30 || b.n - a.n || (a.g < b.g ? -1 : 1));
  // ── alerts ──
  const alerts = [];
  for (const x of live) {
    const change = x.log.findLast((l) => l[2] === 2);
    if (x.pub <= ago(14) && !(change && change[0] * HOUR > now - 14 * DAY)) continue;
    const k = [];
    if (x.status === 2) k.push('confirmed');
    if (NILE.includes(x.cc)) k.push('maghreb');
    if (x.sector === 'Healthcare' || PHARMA.test(x.v ?? '')) k.push('health');
    if (vital(x)) k.push('vital');
    if (k.length) alerts.push([k, x.sev, change ? iso(change[0]) : x.pub, x.id]);
  }
  for (const g of groups) {
    const calm = (g.n30 - g.n7) / 3.3;
    if (g.first > ago(14) && g.n > 1) alerts.push([['newgroup'], 1, g.first, null, g.g, g.n, 0]);
    else if (g.n7 >= 10 && g.n7 >= 2 * calm)
      alerts.push([['surge'], g.n7 >= 40 ? 3 : 2, g.last, null, g.g, g.n7, Math.round(calm)]);
  }
  const loud = (a) => a[1] > 2 || a[0].some((k) => k !== 'vital' && k !== 'health');
  alerts.sort((a, b) => (a[2] < b[2] ? 1 : -1));
  const africa = new Set(Object.values(AFRICA).flat()),
    top = rows.filter((x) => x.pub > ago(45)),
    kept = new Set(top.map((x) => x.id));
  // Older lines about Africa, or that an alert speaks of, travel with the first file too.
  for (const x of rows) if (!kept.has(x.id) && (africa.has(x.cc) || alerts.some((a) => a[3] === x.id))) top.push(x);
  const at0 = new Date(now).toISOString();
  return {
    main: {
      at: at0,
      since,
      read,
      months,
      zones: AFRICA,
      total: live.length,
      d1: span(1),
      d7: span(7),
      d30: span(30),
      d365: span(365),
      days,
      perDay: days.map((d) => perDay.get(d) ?? 0),
      perMonth: months.map((m) => perMonth.get(m) ?? 0),
      groups,
      // Room for everything that matters most, then for the long list of essential services.
      alerts: [...alerts.filter(loud).slice(0, 120), ...alerts.filter((a) => !loud(a)).slice(0, 120)].sort((a, b) =>
        a[2] < b[2] ? 1 : -1,
      ),
      rows: top.map(line),
    },
    months: Object.fromEntries(
      months.map((m) => [`leaks/${m}.json`, { at: at0, rows: rows.filter((x) => x.pub.startsWith(m)).map(line) }]),
    ),
    rows,
    book: { since, seen, was, log },
  };
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Feeds for a news reader: each entry says "claims", never "was hacked". */
export function atom({ rows, now, site, self, title, keep }) {
  const l = rows.filter((x) => x.v && x.status !== 4 && keep(x)).slice(0, 60);
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom"><title>${esc(title)}</title><id>${esc(`${site}/v1/${self}`)}</id>`,
    `<link rel="self" href="${esc(`${site}/v1/${self}`)}"/><link href="${esc(`${site}/dark-web-leaks/`)}"/>`,
    `<updated>${new Date(now).toISOString()}</updated><author><name>Tellurion</name></author>`,
    ...l.map(
      (x) =>
        `<entry><id>${esc(`${site}/dark-web-leaks/#${x.id}`)}</id><title>${esc(`${x.g} claims to have stolen data from ${x.v}`)}</title>` +
        `<link href="${esc(`${site}/dark-web-leaks/#${x.id}`)}"/><updated>${x.pub}</updated>` +
        `<category term="${STATUS[x.status]}"/><category term="${LEVELS[x.sev]}"/>` +
        `<summary>${esc(
          [
            x.status === 2
              ? 'The organisation has acknowledged an attack.'
              : x.status === 1
                ? 'Reported by the press, not confirmed by the organisation.'
                : 'Claim by criminals, not verified.',
            x.cc && `Country: ${x.cc}.`,
            x.sector && `Sector: ${x.sector}.`,
            `Source: ${x.srcs.map((s) => (s[0] === 'rlook' ? 'RansomLook' : 'ransomware.live')).join(', ')}.`,
          ]
            .filter(Boolean)
            .join(' '),
        )}</summary></entry>`,
    ),
    '</feed>',
  ].join('\n');
}
export const nile = (x) => NILE.includes(x.cc);
