/**
 * The state of the world as this platform can read it: thirteen figures, five axes and nine regions.
 * An axis is a rank, not a measure: how many of the last fifty-two weeks were quieter than this one. It says nothing
 * about what no open source tells, and it is worked out the same way for everybody (see the page for the method).
 */
import { AFRICA } from './modules.mjs';
import { ESSENTIAL } from './sectors.mjs';

const DAY = 864e5,
  WEEKS = 52;
/** A press article about an attack older than this many days looks back: it is not an attack of the moment. */
export const LATE = 75;
/** True when the attack was still recent on the day the paper wrote about it. */
export const timely = (p) => Date.parse(p.at) > Date.parse(p.pub ?? p.at) - LATE * DAY;
const EUROPE =
    'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK',
  LATIN =
    'AG AI AR AW BB BL BO BQ BR BS BZ CL CO CR CU CW DM DO EC FK GD GF GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PR PY SR SV SX TC TT UY VC VE VG VI',
  EAST = 'AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE',
  ASIA = 'AF AM AZ BD BT CN GE HK IN JP KG KP KR KZ LK MN MO MV NP PK TJ TM TW UZ',
  PACIFIC =
    'AS AU BN CK CN FJ FM GU HK ID JP KH KI KR LA MH MM MO MP MY NC NF NR NU NZ PF PG PH PN PW SB SG TH TL TO TV TW VN VU WF WS';
const split = (s) => s.split(' ');
/** Regions as analysts use them: Asia and Asia-Pacific share countries, and the Maghreb is inside North Africa. */
export const REGIONS = {
  namerica: ['US', 'CA', 'PM', 'GL', 'BM'],
  latin: split(LATIN),
  europe: split(EUROPE),
  africa: Object.values(AFRICA).flat(),
  nafrica: [...AFRICA.maghreb, ...AFRICA.north],
  maghreb: AFRICA.maghreb,
  mideast: split(EAST),
  asia: split(ASIA),
  apac: split(PACIFIC),
};
/** Fifty-two weeks ending now, the last one at the end. */
function weekly(dates, now) {
  const out = new Array(WEEKS).fill(0);
  for (const d of dates) {
    const w = Math.floor((now - Date.parse(d)) / (7 * DAY));
    if (w >= 0 && w < WEEKS) out[WEEKS - 1 - w]++;
  }
  return out;
}
/** Share of the other weeks that were quieter, ties counted for half. Null when the past is too short or too empty to compare. */
export function rank(w) {
  const now = w.at(-1),
    past = w.slice(0, -1).filter((_, i, l) => l.slice(0, i + 1).some(Boolean));
  if (past.length < 12 || past.filter(Boolean).length < 6) return null;
  let below = 0;
  for (const x of past) below += x < now ? 1 : x === now ? 0.5 : 0;
  return Math.round((100 * below) / past.length);
}
export function situation({
  now,
  at,
  claims,
  press,
  kev,
  vulns,
  events,
  reports,
  news,
  alerts,
  packs,
  servers,
  leaks,
  sectorOf,
}) {
  const ago = (d) => new Date(now - d * DAY).toISOString(),
    n = (l, f, a, b = 0) => l.filter((x) => f(x) && f(x) > ago(a) && (!b || f(x) <= ago(b))).length,
    two = (l, f) => [n(l, f, 7), n(l, f, 14, 7), n(l, f, 30)],
    fresh = (...k) => events.filter((e) => k.includes(e.type) && e.first > ago(1)).length;
  const pub = (x) => x.pub,
    when = (x) => x.at,
    day = pub,
    added = (x) => x.added,
    told = press.filter(timely),
    vital = told.filter((p) => ESSENTIAL.has(sectorOf(p))),
    grave = vulns.filter((v) => v.s >= 9 && v.pub),
    studies = events.filter((e) => e.type === 'report' || e.type === 'apt' || e.type === 'malware'),
    groups = (a, b = 0) =>
      new Set(claims.filter((c) => c.pub > ago(a) && (!b || c.pub <= ago(b))).map((c) => c.g)).size,
    c2 = servers.filter((x) => x.at),
    named = (a, b = 0) =>
      new Set([...reports, ...news].filter((r) => r.at > ago(a) && (!b || r.at <= ago(b))).flatMap((r) => r.act ?? []))
        .size,
    lures = news.filter((x) => x.cat?.includes('phishing')),
    // A list that gives no date is only known from the day this platform began to read it.
    c2Since = Math.min(...c2.filter((x) => x.src === 'c2intel').map((x) => Date.parse(x.at)), now),
    strong = alerts.filter((w) => w.sev === 'critical' || w.sev === 'high');
  // [key, last 7 days, the 7 before, last 30 days, first collected here in the last 24 hours]. Null: this cannot be known.
  const figures = [
    ['incidents', ...two(told, pub), fresh('incident')],
    ['campaigns', ...two(studies, pub), fresh('report', 'apt', 'malware')],
    ['apt', named(7), named(14, 7), named(30), null],
    ['gangs', groups(7), groups(14, 7), groups(30), null],
    ['leaks', leaks.d7.n, leaks.d7.prev, leaks.d30.n, fresh('ransom')],
    ['critical', n(grave, day, 7), n(grave, day, 14, 7), null, fresh('cve')],
    ['exploited', ...two(kev, added), fresh('kev')],
    ['phishing', ...two(lures, when), null],
    ['c2', n(c2, when, 7), c2Since < now - 14 * DAY ? n(c2, when, 14, 7) : null, n(c2, when, 30), fresh('c2')],
    ['supply', ...two(packs, when), fresh('pkg')],
    ['alerts', n(strong, when, 7), n(strong, when, 14, 7), null, null],
    ['vital', ...two(vital, pub), null],
    ['news', ...two(news, when), null],
  ];
  const active = new Array(WEEKS).fill(null).map(() => new Set());
  // Weeks are only compared within the tracker that covers them all: the second one is too recent.
  const steady = claims.filter((c) => !c.srcs || c.srcs.some((x) => x[0] === 'rlive'));
  for (const c of steady) {
    const w = Math.floor((now - Date.parse(c.pub)) / (7 * DAY));
    if (w >= 0 && w < WEEKS) active[WEEKS - 1 - w].add(c.g);
  }
  const axes = [
    [
      'events',
      weekly(
        told.map((p) => p.pub ?? p.at),
        now,
      ),
    ],
    ['exploit', weekly(kev.map(added), now)],
    ['ransom', weekly(steady.map(pub), now)],
    ['groups', active.map((s) => s.size)],
    ['vital', weekly(steady.filter((c) => ESSENTIAL.has(c.sector)).map(pub), now)],
  ].map(([k, w]) => ({ k, v: rank(w), w }));
  const known = axes.filter((a) => a.v !== null),
    week = events.filter((e) => e.pub > ago(7)),
    by = { confirmed: 0, official: 0, observed: 0, reported: 0, unverified: 0, claimed: 0, disputed: 0 };
  for (const e of week) by[e.status]++;
  return {
    at,
    index: known.length >= 4 ? Math.round(known.reduce((a, x) => a + x.v, 0) / known.length) : null,
    axes,
    trust: {
      by,
      n: week.length,
      conf: week.length ? Math.round(week.reduce((a, e) => a + e.conf, 0) / week.length) : null,
    },
    figures,
    regions: Object.fromEntries(
      Object.entries(REGIONS).map(([k, l]) => {
        const mine = claims.filter((c) => l.includes(c.cc)),
          w = weekly(steady.filter((c) => l.includes(c.cc)).map(pub), now),
          in30 = mine.filter((c) => c.pub > ago(30)),
          most = (f) => {
            const m = new Map();
            for (const c of in30) if (c[f]) m.set(c[f], (m.get(c[f]) ?? 0) + 1);
            return [...m].sort((a, b) => b[1] - a[1]).slice(0, 5);
          };
        return [
          k,
          {
            v: rank(w),
            w,
            n30: in30.length,
            p30: mine.filter((c) => c.pub <= ago(30) && c.pub > ago(60)).length,
            inc30: told.filter((p) => p.pub > ago(30) && l.includes(p.cc)).length,
            cc: most('cc'),
            g: most('g'),
            sec: most('sector'),
          },
        ];
      }),
    ),
    zones: REGIONS,
  };
}
