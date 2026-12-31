/**
 * Twelve files on sectors, and what is known about each: claims, incidents told by the press, groups that target it, campaigns,
 * flaws and trend. A flaw is listed only when something ties it to the sector, and that tie is given with it.
 */
import { AFRICA } from './modules.mjs';
import { REGIONS } from './situation.mjs';

const DAY = 864e5;
const TELECOM =
    /\b(tele(com|comms?|communications?|fonica|phone)\w*|t[eé]l[eé](com|phon)\w*|telco|broadband|wireless|isp|internet service|vodafone|orange (?!county)\w+|airtel|ooredoo|djezzy|mobilis|cellular|fibre optique)\b/i,
  PHARMA = /pharma(?!c[iy])\w*|biotech\w*|therapeutics|life ?sciences?|\blaboratoires? /i,
  DEFENCE =
    /\b(defen[cs]e|d[ée]fense|military|army|navy|naval|air force|armed forces|armament\w*|munitions?|missiles?|ordnance)\b(?! (attorneys?|lawyers?|law))/i;
/**
 * own: sectors of the list of claims · name: words of the organisation's own name, for what the list does not tell apart ·
 * among: the only sectors where that name counts · not: names that belong to another file · who: words of a study on a
 * group · eq: sectors of an official advisory · say: words of a headline.
 */
export const FIELDS = {
  health: {
    own: ['Healthcare'],
    not: PHARMA,
    who: /health|hospital|\bmedical/i,
    eq: ['Healthcare and Public Health'],
    say: /\b(hospitals?|h[oô]pita(l|ux)|clini(c|cs|que|ques)|health(care)?|sant[eé]|medical|patients?)\b/i,
  },
  pharma: {
    own: [],
    name: PHARMA,
    who: /pharma|biomedical|biotech/i,
    eq: [],
    say: /\b(pharma(?!c[iy])\w*|biotech\w*|drug ?makers?|vaccines?|vaccins?)\b/i,
  },
  energy: {
    own: ['Energy & Utilities'],
    who: /energy|petroleum|\b(oil|gas)\b|utilit|nuclear/i,
    eq: [
      'Energy',
      'Water and Wastewater Systems',
      'Water and Wastewater',
      'Dams',
      'Nuclear Reactors, Materials, and Waste',
    ],
    say: /\b(energy|[eé]nergie|power grid|electricity|[eé]lectricit[eé]|oil and gas|petrol\w*|pipeline operator|nuclear|nucl[eé]aire|water (utilit\w+|systems?|treatment))\b/i,
  },
  finance: {
    own: ['Financial Services'],
    who: /financ|bank|crypto|insurance/i,
    eq: ['Financial Services'],
    say: /\b(banks?|banking|banques?|bancaires?|financial|fintech|insur(er|ers|ance)|assurances?|crypto(currency)?|payments?)\b/i,
  },
  telecom: {
    own: ['Telecommunication'],
    name: TELECOM,
    who: /telecom/i,
    eq: ['Communications'],
    say: /\b(telecom\w*|t[eé]l[eé]coms?|mobile (operator|carrier)s?|op[eé]rateurs? (mobiles?|t[eé]l[eé]com)|broadband|5g)\b/i,
  },
  industry: {
    own: ['Manufacturing'],
    who: /manufactur|industrial|automotive|aerospace|semiconductor/i,
    eq: ['Critical Manufacturing', 'Chemical'],
    say: /\b(manufactur\w+|factor(y|ies)|usines?|industriel\w*|industrial|automotive|carmaker|constructeur)\b/i,
  },
  government: {
    own: ['Government & Defense'],
    not: DEFENCE,
    who: /government/i,
    eq: ['Government Services and Facilities', 'Emergency Services'],
    say: /\b(governments?|gouvernement\w*|ministr(y|ies)|minist[eè]res?|municipal\w*|mairies?|city of|council|parliament|parlement|police|embass(y|ies)|state agenc\w+|federal agenc\w+)\b/i,
  },
  defence: {
    own: [],
    name: DEFENCE,
    among: ['Government & Defense', 'Manufacturing', 'Technology', null],
    who: /military|defen[sc]e|aerospace/i,
    eq: ['Defense Industrial Base'],
    say: /\b(military|army|navy|air force|armed forces|arm[eé]es?|defen[cs]e (ministry|contractors?|compan(y|ies)|firms?|industr\w+|department|sector)|department of defen[cs]e|minist[eè]re de la d[eé]fense|pentagon|nato|otan)\b/i,
  },
  transport: {
    own: ['Transportation'],
    who: /transport|aviation|airline|logistic|maritime|shipping/i,
    eq: ['Transportation Systems'],
    say: /\b(airports?|a[eé]roports?|airlines?|compagnies? a[eé]riennes?|rail(way|ways)?|trains?|sncf|maritime|shipping|logisti(cs|que)|transports?)\b/i,
  },
  education: {
    own: ['Education'],
    who: /educat|universit|academi|scientific research/i,
    eq: [],
    say: /\b(universit(y|ies|[eé]s?)|schools?|colleges?|[eé]coles?|lyc[eé]es?|students?|[eé]tudiants?|education)\b/i,
  },
  technology: {
    own: ['Technology'],
    not: TELECOM,
    who: /information technology|high-tech|software|semiconductor|electronics/i,
    eq: ['Information Technology'],
    say: /\b(tech (giants?|compan(y|ies)|firms?)|software (makers?|compan(y|ies)|firms?|vendors?)|cloud providers?|hosting (provider|compan)\w*|managed service providers?|msps?|chip ?makers?|semiconductors?)\b/i,
  },
};
/** Essential services: what a country cannot do without for long. */
const VITAL = ['health', 'pharma', 'energy', 'finance', 'telecom', 'government', 'defence', 'transport'];
export const IDS = [...Object.keys(FIELDS), 'critical'];
const count = (l, n) => {
  const m = new Map();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
};
export function fields({ now, claims, press, actors, camps, adv, vulns, news, alerts, months, sectorOf }) {
  const ago = (d) => new Date(now - d * DAY).toISOString(),
    africa = new Set(Object.values(AFRICA).flat()),
    lands = Object.entries(REGIONS).map(([k, l]) => [k, new Set(l)]),
    flaw = new Map(vulns.map((v) => [v.c, v])),
    year = claims.filter((c) => c.pub > ago(365)),
    told = press.filter((p) => p.at > ago(365));
  /** What belongs to one sector. A telecom operator has no sector of its own in the list of claims: its name tells it. */
  const sort = Object.fromEntries(
    Object.entries(FIELDS).map(([k, f]) => {
      const mine = (sector, name) =>
        (f.own.includes(sector) && !f.not?.test(name ?? '')) ||
        (!!f.name?.test(name ?? '') && (!f.among || f.among.includes(sector ?? null)));
      return [
        k,
        {
          claims: year.filter((c) => mine(c.sector, c.v)),
          press: told.filter((p) => mine(sectorOf(p), p.victim)),
          actors: actors.map((a) => [a, a.sectors.filter((s) => f.who.test(s))]).filter(([, l]) => l.length),
          adv: adv.filter((a) => a.sectors?.some((s) => f.eq.includes(s))),
          news: news.filter((n) => f.say.test(n.title)),
        },
      ];
    }),
  );
  const uniq = (l, id) => [...new Map(l.map((x) => [id(x), x])).values()],
    all = (k) => VITAL.flatMap((v) => sort[v][k]);
  const people = new Map();
  for (const [a, l] of all('actors')) people.set(a.id, [a, [...new Set([...(people.get(a.id)?.[1] ?? []), ...l])]]);
  sort.critical = {
    claims: uniq(all('claims'), (c) => c.id),
    press: uniq(all('press'), (p) => p.id),
    actors: [...people.values()],
    adv: uniq(all('adv'), (a) => a.id),
    news: uniq(all('news'), (n) => n.id),
  };
  /** The latest lines, all those of Africa, and enough of each region for its own list. */
  const pick = (l, first, each) => {
    const left = Object.fromEntries(lands.map(([k]) => [k, each]));
    return l.filter((y, i) => {
      const near = lands.filter(([k, s]) => s.has(y.cc) && left[k]-- > 0).length;
      return i < first || near || africa.has(y.cc);
    });
  };
  const line = (c) => [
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
  ];
  return Object.fromEntries(
    IDS.map((k) => {
      const x = sort[k],
        late = (a, b) => (a < b ? 1 : a > b ? -1 : 0),
        c = x.claims.toSorted((a, b) => late(a.pub, b.pub)),
        p = x.press.toSorted((a, b) => late(a.at, b.at)),
        who = new Set(x.actors.map(([a]) => a.id)),
        // cve → why it is here
        tie = new Map();
      const put = (v, why, name) => {
        if (!flaw.get(v)?.k && !flaw.get(v)?.eu) return;
        const t = tie.get(v) ?? tie.set(v, []).get(v);
        if (!t.some((y) => y[0] === why && y[1] === name)) t.push([why, name]);
      };
      for (const a of x.adv) for (const v of a.cves) put(v, 'eq', a.id);
      for (const [a] of x.actors) for (const v of a.v ?? []) put(v, 'act', a.name);
      for (const n of x.news) for (const v of n.cves ?? []) put(v, 'news', n.title);
      const own = new Set([
          ...c.map((y) => y.id),
          ...p.map((y) => y.id),
          ...x.news.map((y) => y.id),
          ...x.adv.map((y) => y.id),
        ]),
        names = new Set((FIELDS[k]?.own ?? VITAL.flatMap((v) => FIELDS[v].own)).map(String));
      return [
        k,
        {
          n30: c.filter((y) => y.pub > ago(30)).length,
          p30: c.filter((y) => y.pub <= ago(30) && y.pub > ago(60)).length,
          n365: c.length,
          inc: p.length,
          by: months.map((m) => c.filter((y) => y.pub.startsWith(m)).length),
          cc: count(
            c.map((y) => y.cc),
            250,
          ),
          g: count(
            c.map((y) => y.g),
            12,
          ),
          // Region: claims of 30 days, of 12 months, month by month, groups, incidents.
          z: Object.fromEntries(
            lands.map(([z, s]) => {
              const l = c.filter((y) => s.has(y.cc));
              return [
                z,
                [
                  l.filter((y) => y.pub > ago(30)).length,
                  l.length,
                  months.map((m) => l.filter((y) => y.pub.startsWith(m)).length),
                  count(
                    l.map((y) => y.g),
                    8,
                  ),
                  p.filter((y) => s.has(y.cc)).length,
                ],
              ];
            }),
          ),
          claims: pick(c, 40, 15).map(line),
          press: pick(p, 24, 8).map((y) => [y.at.slice(0, 10), y.title, y.url, y.cc, y.victim]),
          actors: x.actors
            .toSorted(([a], [b]) => (b.v?.length ?? 0) - (a.v?.length ?? 0) || (a.name < b.name ? -1 : 1))
            .map(([a, l]) => [a.id, a.name, l.slice(0, 4)]),
          camps: camps
            .filter((y) => y.g?.some((g) => who.has(g)))
            .slice(0, 12)
            .map((y) => [y.id, y.name, y.from ?? null, y.to ?? null]),
          adv: x.adv.length,
          vulns: [...tie]
            .map(([v, why]) => [flaw.get(v), why])
            .sort(([a], [b]) => late(a.a ?? '', b.a ?? '') || (b.s ?? 0) - (a.s ?? 0))
            .slice(0, 20)
            .map(([v, why]) => [v.c, `${v.ve} ${v.p}`.trim().slice(0, 70), v.a ?? null, v.s ?? null, why.slice(0, 4)]),
          news: x.news.slice(0, 12).map((n) => [n.at, n.title, n.url, n.cc, n.src]),
          alerts: alerts
            .filter(
              (w) =>
                own.has(w.to?.[1]) ||
                w.why.some(([r, s]) => r === 'sector' && names.has(s)) ||
                w.cve?.some((v) => tie.get(v)?.some((y) => y[0] === 'eq')) ||
                w.act?.some(([id]) => who.has(id)),
            )
            .slice(0, 8)
            .map((w) => w.id),
        },
      ];
    }),
  );
}
