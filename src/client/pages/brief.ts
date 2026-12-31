/** Two reports with a subject of their own: the flaws to fix now, and what studies say of advanced groups. */
import { path, type Key } from '../../i18n';
import { product, why } from '../desk';
import { bars, figure } from '../lib/charts';
import { load, type Campaigns, type Ev, type Knowledge, type News, type Vuln, moment } from '../lib/data';
import { h, out } from '../lib/dom';
import { headline } from '../lib/events';
import { colon, ago, day, HUE, lang, num, pct, SOURCE, t, when } from '../lib/fmt';
import type { Slide } from '../lib/pptx';
import { saver, type Cell } from '../lib/save';
import { bundle, crew, flaw, indicators, report } from '../lib/stix';

const DAY = 864e5;
const tally = (l: string[]) => {
  const m = new Map<string, number>();
  for (const x of l) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};
export interface Sheet {
  id: string;
  title: string;
  since: number;
  now: number;
  at: string;
  tiles: [cls: string, label: string, value: string, sub: string | null, color: string][];
  sum: string[];
  /** Left out, the content of the slides is shown on the page as well. */
  facts?: Node[];
  read: string[];
  limits: string[];
  head: string[];
  rows: Cell[][];
  slides: Slide[];
  /** Claims alone make no STIX file: they are not evidence. */
  stix?: () => Promise<unknown>;
}
const dots = (l: string[], c = '') =>
  h(
    'ul',
    { class: `dots ${c}` },
    l.map((x) => h('li', null, x)),
  );
export function sheet(s: Sheet) {
  const sub = t('cp_span', {
      a: when(new Date(s.since).toISOString()),
      b: when(new Date(s.now).toISOString()),
      c: ago(s.at),
    }),
    big = (k: Key) => h('h2', { class: 'h3 big' }, t(k)),
    read = s.read.length ? s.read : [t('cp_i_none')];
  return h(
    'article',
    { class: 'card report' },
    h(
      'header',
      null,
      h('div', null, h('p', { class: 'kick' }, 'Tellurion'), h('h2', null, s.title), h('p', { class: 'note' }, sub)),
      h('button', { type: 'button', class: 'btn', on: { click: () => print() } }, t('rp_print')),
    ),
    h(
      'div',
      { class: 'hero' },
      s.tiles.map(([c, l, v, x]) =>
        h('div', { class: c }, h('span', null, l), h('b', null, v), x ? h('small', null, x) : null),
      ),
    ),
    big('cp_exec'),
    dots(s.sum, 'exec'),
    big('cp_facts'),
    s.facts ?? s.slides.map(drawn),
    big('cp_read'),
    h('p', { class: 'note' }, t('cp_read_s')),
    dots(read),
    big('cp_limits'),
    dots(s.limits),
    saver(
      s.id,
      () => ({
        head: s.head,
        rows: s.rows,
        stix: s.stix,
        deck: {
          title: s.title,
          sub,
          foot: `Tellurion · ${location.origin}/`,
          lang,
          slides: [
            { title: t('cp_exec'), points: s.sum },
            { title: t('cp_facts'), tiles: s.tiles.map(([, l, v, x, c]) => [l, v, x, c]) },
            ...s.slides,
            { title: t('cp_read'), note: t('cp_read_s'), points: read },
            { title: t('cp_limits'), points: s.limits },
          ],
        },
      }),
      !!s.stix,
      true,
    ),
  );
}
const part = (title: string, note: string | null, n: number, ...kids: (Node | null)[]) =>
  h(
    'section',
    { class: 'part' },
    h('h3', null, title, h('span', null, num(n))),
    note ? h('p', { class: 'note' }, note) : null,
    n ? kids : h('p', { class: 'note' }, t('cp_nothing')),
  );
const chart = (head: string, rows: [string, number][], color: string, unit: string) =>
  figure(head, unit, bars({ rows: rows.slice(0, 10).map(([name, v]) => ({ name, v })), color, val: num }), () => ({
    head: [head, unit],
    rows,
  }));
/** A slide as a part of the page: the same rows, with their links. */
function drawn(s: Slide): Node | null {
  if ('bars' in s) return chart(s.title, s.bars, s.color, s.note ?? '');
  if (!('rows' in s)) return null;
  const line = (r: (typeof s.rows)[number]) => {
    const [first, ...rest] = r.cells,
      own = r.url?.startsWith(`${location.origin}/`);
    return h(
      'li',
      null,
      r.url
        ? own
          ? h('a', { href: r.url.slice(location.origin.length) }, first)
          : out(r.url, first)
        : h('b', null, first),
      h(
        'small',
        null,
        rest
          .map((x, i) => (x && x !== '–' ? `${s.head[i + 1]} : ${x}` : null))
          .filter(Boolean)
          .join(' · '),
      ),
    );
  };
  return part(s.title, s.note ?? null, s.rows.length, h('ul', { class: 'reads' }, s.rows.slice(0, 40).map(line)));
}
const period = (p: number) => t(p === 1 ? 'cp_day' : p === 7 ? 'cp_week' : 'cp_month');

export const brief = (k: 'vulns' | 'apt', p: number, at: string) => (k === 'vulns' ? flaws(p, at) : groups(p, at));

async function flaws(p: number, at: string) {
  const { vulns } = await load<{ vulns: Vuln[] }>('vulns.json'),
    now = moment(),
    since = now - p * DAY,
    on = (v: Vuln) => v.a ?? v.eu?.[1] ?? '',
    l = vulns
      .filter((v) => v.pr <= 2 && Date.parse(on(v)) >= since - DAY)
      .sort((a, b) => a.pr - b.pr || (b.s ?? 0) - (a.s ?? 0) || (b.e ?? 0) - (a.e ?? 0)),
    grave = l.filter((v) => (v.s ?? 0) >= 9),
    used = l.filter((v) => v.r),
    tool = l.filter((v) => v.x),
    fixed = l.filter((v) => v.fx),
    makers = tally(l.map((v) => v.ve)),
    title = `${t('cm_vulns')} · ${period(p)}`,
    cve = (v: Vuln) => `https://nvd.nist.gov/vuln/detail/${v.c}`,
    first = l[0];
  return sheet({
    id: `critical-vulnerabilities-${p}d`,
    title,
    since,
    now,
    at,
    tiles: [
      ['kev', t('cp_flaws'), num(l.length), null, HUE.kev],
      ['ransom', t('br_grave'), num(grave.length), null, HUE.ransom],
      ['ransom', t('br_used'), num(used.length), null, HUE.ransom],
      ['c2', t('br_tool'), num(tool.length), null, HUE.c2],
    ],
    sum: first
      ? [
          t('br_v1', { n: num(l.length), m: num(grave.length) }),
          t('br_v2', { v: `${product(first)} (${first.c})`, w: why(first) }),
          t('br_v3', { a: num(used.length), b: num(tool.length), c: num(fixed.length) }),
        ]
      : [t('br_v0')],
    facts: [
      part(
        t('cp_flaws'),
        t('cp_flaws_s'),
        l.length,
        h(
          'ul',
          { class: 'reads' },
          l
            .slice(0, 30)
            .map((v) =>
              h(
                'li',
                null,
                h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${v.c}` }, v.c),
                h('strong', null, ` ${product(v)}`),
                h(
                  'small',
                  null,
                  [`P${v.pr}`, v.s && `CVSS ${num(v.s)}`, v.e !== null && `EPSS ${pct(v.e)}`, day(on(v)), why(v)]
                    .filter(Boolean)
                    .join(' · '),
                ),
                v.do && l.filter((y) => y.do === v.do).length === 1 ? h('small', null, `${t('br_do')} ${v.do}`) : null,
                h('small', null, out(cve(v), 'NVD')),
              ),
            ),
        ),
      ),
      ...(makers.length > 1 ? [chart(t('br_makers'), makers, HUE.kev, t('br_flaws'))] : []),
    ],
    read: [
      used.length ? t('cp_i_ransom', { n: num(used.length) }) : null,
      makers[0] && l.length >= 5 && makers[0][1] / l.length >= 0.25
        ? t('br_i_one', { v: makers[0][0], n: num(makers[0][1]), m: num(l.length) })
        : null,
      l.length > fixed.length ? t('br_i_fix', { n: num(l.length - fixed.length) }) : null,
    ].filter((x) => !!x) as string[],
    limits: [t('br_l1'), t('br_l2'), t('cp_l1')],
    head: [
      'cve',
      'product',
      'priority',
      'cvss',
      'epss',
      'listed',
      'ransomware',
      'public_exploit',
      'patch_listed',
      'url',
    ],
    rows: l.map((v) => [v.c, product(v), `P${v.pr}`, v.s, v.e, on(v), v.r ? 1 : 0, v.x ? 1 : 0, v.fx ? 1 : 0, cve(v)]),
    slides: l.length
      ? [
          {
            title: t('cp_flaws'),
            note: t('cp_flaws_s'),
            head: ['CVE', t('k_product'), 'CVSS', 'EPSS', t('f_pri'), t('r_date')],
            wide: [3, 7, 1, 1, 1, 2],
            rows: l.map((v) => ({
              cells: [
                v.c,
                product(v),
                v.s === null ? '–' : num(v.s),
                v.e === null ? '–' : pct(v.e),
                `P${v.pr}`,
                day(on(v)),
              ],
              url: cve(v),
            })),
          },
          { title: t('br_makers'), bars: makers.slice(0, 10), color: HUE.kev },
        ]
      : [],
    stix: async () => {
      const o = await Promise.all(l.map(flaw));
      return bundle([
        ...o,
        ...(await report({ name: title, at: new Date(now).toISOString(), src: 'Tellurion', kind: 'vulnerability' }, o)),
      ]);
    },
  });
}

interface Study {
  title: string;
  url: string;
  src: string;
  at: string;
  who: string[];
  n: number;
  ioc: string[];
  t: string[];
  v: string[];
}
async function groups(p: number, at: string) {
  const [K, C, { events }, N] = await Promise.all([
      load<Knowledge>('actors.json'),
      load<Campaigns>('campaigns.json'),
      load<{ events: Ev[] }>('events.json'),
      load<{ items: News[] }>('news.json'),
    ]),
    now = moment(),
    since = now - p * DAY,
    recent = (d: string | null | undefined) => !!d && Date.parse(d) >= since - DAY,
    known = new Map(K.actors.map((a) => [a.id, a])),
    byName = new Map(K.actors.map((a) => [a.name.toLowerCase(), a])),
    label = (id: string) => known.get(id)?.name ?? id,
    all = new Map<string, Study>();
  for (const r of C.reports)
    if (recent(r.at) && r.act?.length)
      all.set(r.url, {
        title: r.title,
        url: r.url,
        src: r.src,
        at: r.at!,
        who: r.act.map(label),
        n: r.n,
        ioc: r.ioc ?? [],
        t: r.t ?? [],
        v: r.v ?? [],
      });
  // Posts of laboratories that name a group in their title, with or without indicators.
  for (const e of events)
    if (e.type === 'apt' && recent(e.pub) && !all.has(e.url)) {
      const who = [...new Set([...(e.act ?? []).map((a) => a[1]), ...(e.act?.length ? [] : e.grp ? [e.grp] : [])])];
      if (who.length)
        all.set(e.url, {
          title: headline(e),
          url: e.url,
          src: e.src,
          at: e.pub,
          who,
          n: e.n ?? 0,
          ioc: [],
          t: [],
          v: [e.cve ?? []].flat(),
        });
    }
  const told = [...all.values()].sort((a, b) => (a.at < b.at ? 1 : -1)),
    press = N.items.filter((n) => recent(n.at) && n.act?.length && !all.has(n.url)),
    seen = tally(told.flatMap((r) => r.who)),
    name = new Map(K.tech.map((x) => [x[0], x[1]])),
    tech = tally(told.flatMap((r) => r.t)).map(([x, n]) => [`${x} ${name.get(x) ?? ''}`.trim(), n] as [string, number]),
    cves = tally(told.flatMap((r) => r.v)),
    signs = told.reduce((n, r) => n + r.n, 0),
    camps = C.camps
      .filter((c) => (c.to ?? c.from ?? '') >= new Date(now - 540 * DAY).toISOString().slice(0, 7))
      .slice(0, 15),
    author = (c: (typeof camps)[number]) => (c.g?.length ? c.g.map(label).join(', ') : t('br_nobody')),
    dates = (c: (typeof camps)[number]) => [c.from, c.to].filter(Boolean).join(' → '),
    title = `${t('cm_apt')} · ${period(p)}`,
    sub = (l: (string | number | null | undefined | false)[]) => h('small', null, l.filter(Boolean).join(' · '));
  return sheet({
    id: `apt-campaigns-${p}d`,
    title,
    since,
    now,
    at,
    tiles: [
      ['apt', t('br_studies'), num(told.length), null, HUE.apt],
      ['apt', t('br_named'), num(seen.length), null, HUE.apt],
      ['incident', t('br_press'), num(press.length), null, HUE.incident],
      ['c2', t('br_camps'), num(camps.length), t('br_18'), HUE.c2],
    ],
    sum: told.length
      ? ([
          t('br_a1', { n: num(told.length), m: num(seen.length) }),
          seen[0] && seen[0][1] > 1 ? t('br_a2', { g: seen[0][0], n: num(seen[0][1]) }) : null,
          tech[0] && tech[0][1] > 1 ? t('br_a3', { x: tech[0][0], n: num(tech[0][1]) }) : null,
          signs || cves.length ? t('br_a4', { n: num(signs), m: num(cves.length) }) : null,
        ].filter((x) => !!x) as string[])
      : [t('br_a0')],
    facts: [
      part(
        t('br_studies'),
        t('br_studies_s'),
        told.length,
        h(
          'ul',
          { class: 'reads' },
          told.map((r) =>
            h(
              'li',
              null,
              out(r.url, r.title),
              sub([SOURCE[r.src] ?? r.src, day(r.at), r.who.join(', '), r.n && `${num(r.n)} IOC`]),
            ),
          ),
        ),
      ),
      part(
        t('br_named'),
        t('br_named_s'),
        seen.length,
        h(
          'ul',
          { class: 'reads' },
          seen.map(([g]) => {
            const a = byName.get(g.toLowerCase());
            return h(
              'li',
              null,
              a ? h('a', { href: `${path(lang, 'actors')}#${a.id}` }, a.name) : h('strong', null, g),
              a
                ? sub([
                    a.alias.slice(0, 4).join(', '),
                    a.sectors.length && `${t('k_sector')}${colon} ${a.sectors.slice(0, 4).join(', ')}`,
                    a.t.length && t('br_tech', { n: num(a.t.length) }),
                  ])
                : sub([t('br_unknown')]),
            );
          }),
        ),
      ),
      ...(tech.length ? [chart(t('br_ways'), tech, HUE.c2, t('br_studies'))] : []),
      part(
        t('br_press'),
        t('br_press_s'),
        press.length,
        h(
          'ul',
          { class: 'reads' },
          press
            .slice(0, 20)
            .map((n) =>
              h(
                'li',
                null,
                out(n.url, n.title),
                sub([SOURCE[n.src] ?? n.src, day(n.at), n.act!.map(label).join(', ')]),
              ),
            ),
        ),
      ),
      part(
        t('br_camps'),
        t('br_camps_s'),
        camps.length,
        h(
          'ul',
          { class: 'reads' },
          camps.map((c) =>
            h('li', null, h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, c.name), sub([dates(c), author(c)])),
          ),
        ),
      ),
    ],
    read: told.length || press.length ? [t('br_i_apt')] : [],
    limits: [t('br_l3'), t('br_l4'), t('cp_l3'), t('cp_l4')],
    head: ['kind', 'name', 'date', 'groups', 'techniques', 'cve', 'indicators', 'url'],
    rows: [
      ...told.map((r) => ['study', r.title, r.at, r.who.join(' | '), r.t.join(' '), r.v.join(' '), r.n, r.url]),
      ...press.map((n) => [
        'press',
        n.title,
        n.at,
        n.act!.map(label).join(' | '),
        null,
        n.cves?.join(' '),
        null,
        n.url,
      ]),
      ...camps.map((c) => [
        'campaign',
        c.name,
        c.from,
        c.g?.map(label).join(' | '),
        c.t?.join(' '),
        c.v?.join(' '),
        null,
        `https://attack.mitre.org/campaigns/${c.id}/`,
      ]),
    ],
    slides: [
      ...(told.length
        ? [
            {
              title: t('br_studies'),
              note: t('br_studies_s'),
              head: [t('k_what'), t('source'), t('r_date'), t('wr_groups')],
              wide: [8, 2, 2, 3],
              rows: told.map((r) => ({
                cells: [r.title, SOURCE[r.src] ?? r.src, day(r.at), r.who.join(', ')],
                url: r.url,
              })),
            },
          ]
        : []),
      ...(tech.length ? [{ title: t('br_ways'), bars: tech.slice(0, 10), color: HUE.c2 }] : []),
      ...(press.length
        ? [
            {
              title: t('br_press'),
              note: t('br_press_s'),
              head: [t('k_what'), t('source'), t('r_date'), t('wr_groups')],
              wide: [8, 2, 2, 3],
              rows: press.map((n) => ({
                cells: [n.title, SOURCE[n.src] ?? n.src, day(n.at), n.act!.map(label).join(', ')],
                url: n.url,
              })),
            },
          ]
        : []),
      ...(camps.length
        ? [
            {
              title: t('br_camps'),
              note: t('br_camps_s'),
              head: [t('k_what'), t('br_dates'), t('br_author')],
              wide: [8, 3, 4],
              rows: camps.map((c) => ({
                cells: [c.name, dates(c), author(c)],
                url: `https://attack.mitre.org/campaigns/${c.id}/`,
              })),
            },
          ]
        : []),
    ],
    stix: async () => {
      const o = [
        ...(await Promise.all(seen.flatMap(([g]) => byName.get(g.toLowerCase()) ?? []).map((a) => crew(a, at)))),
        ...(
          await Promise.all(
            told.map((r) =>
              indicators(
                r.ioc.map((v) => ({ v, from: r.at, why: r.title, src: SOURCE[r.src] ?? r.src, url: r.url, conf: 80 })),
                { name: r.title, at: r.at, url: r.url, src: SOURCE[r.src] ?? r.src },
              ),
            ),
          )
        ).flat(),
      ];
      return bundle([
        ...o,
        ...(await report({ name: title, at: new Date(now).toISOString(), src: 'Tellurion', kind: 'threat-actor' }, o)),
      ]);
    },
  });
}
