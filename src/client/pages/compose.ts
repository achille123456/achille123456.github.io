/** A report made to measure: a period, an angle, and only facts that lead back to a source. */
import { INDUSTRY } from '../../../pipeline/sectors.mjs';
import { LOCALE, path, sector, type Key } from '../../i18n';
import { product, why } from '../desk';
import { bars, columns, figure } from '../lib/charts';
import {
  load,
  type Africa,
  type Campaigns,
  type Claim,
  type Ev,
  type Knowledge,
  type Ransom,
  type Spotlight,
  type Summary,
  type Vuln,
  moment,
} from '../lib/data';
import { h, out } from '../lib/dom';
import { groupName, headline } from '../lib/events';
import { ago, day, dayShort, HUE, lang, num, pct, place, SOURCE, t, when } from '../lib/fmt';
import type { Slide } from '../lib/pptx';
import { saver, type Cell } from '../lib/save';
import { brief } from './brief';
import { MODELS as MORE, SPANS, themed, THEMES, THREE, YEAR, type Theme } from './themed';
import { bundle, crew, family, flaw, indicators, report } from '../lib/stix';

const DAY = 864e5;
type Span = '1' | '7' | '30' | '90' | '365';
type Kind = 'full' | 'vulns' | 'apt' | Theme;
interface Ask {
  k: Kind;
  p: Span;
  /** all, maghreb, africa, ot, c:DZ or s:Healthcare */
  a: string;
}
const tally = (l: (string | null)[]) => {
  const m = new Map<string, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
export async function composer() {
  const [S, { events }, R, A] = await Promise.all([
    load<Summary>('summary.json'),
    load<{ events: Ev[] }>('events.json'),
    load<Ransom>('ransomware.json'),
    load<Africa>('africa.json'),
  ]);
  const months = [...R.months].reverse();
  const africa = new Set(Object.values(A.zones).flat()),
    maghreb = new Set(A.zones.maghreb);
  const fits = (a: string) => (cc: string | null | undefined, s: string | null | undefined) =>
    a === 'all'
      ? true
      : a === 'maghreb'
        ? maghreb.has(cc ?? '')
        : a === 'africa'
          ? africa.has(cc ?? '')
          : a === 'ot'
            ? INDUSTRY.has(s ?? '')
            : a.startsWith('c:')
              ? cc === a.slice(2)
              : s === a.slice(2);
  const angle = (a: string) =>
    a === 'all'
      ? t('cp_all')
      : a === 'maghreb'
        ? 'Maghreb'
        : a === 'africa'
          ? t('cp_africa')
          : a === 'ot'
            ? t('ot')
            : a.startsWith('c:')
              ? place(a.slice(2))
              : sector(lang, a.slice(2));
  const box = h('div', { class: 'made', 'aria-live': 'polite' });

  async function make({ k, p, a }: Ask) {
    box.replaceChildren(h('p', { class: 'wait' }, t('loading')));
    if (k === 'vulns' || k === 'apt') return box.replaceChildren(await brief(k, Number(p), S.at));
    if (k !== 'full') return box.replaceChildren(await themed(k, Number(p), S.at));
    const span = Number(p) * DAY,
      now = moment(),
      since = now - span,
      before = since - span,
      ok = fits(a),
      local = a !== 'all',
      // Investigations have no country and no sector: they only go in the reports that cover everything.
      world = a === 'all' || a === 'ot',
      two = <T>(l: T[], at: (x: T) => string) => [
        l.filter((x) => Date.parse(at(x)) >= since),
        l.filter((x) => Date.parse(at(x)) >= before && Date.parse(at(x)) < since),
      ];
    const [V, C, K, P, ...M] = await Promise.all([
      load<{ vulns: Vuln[] }>('vulns.json'),
      load<Campaigns>('campaigns.json'),
      load<Knowledge>('actors.json'),
      load<{ places: Record<string, Spotlight> }>('places.json'),
      ...months.slice(0, p === '30' ? 3 : 2).map((m) => load<{ rows: Claim[] }>(`victims/${m}.json`)),
    ]);
    const [claims, prev] = two(
        M.flatMap((m) => m.rows).filter((c) => ok(c[6], c[7])),
        (c) => c[1],
      ),
      mine = events.filter((e) => Date.parse(e.pub) >= since),
      inc = mine.filter((e) => e.type === 'incident' && ok(e.cc, e.sector)),
      sure = inc.filter((e) => e.status === 'confirmed'),
      told = inc.filter((e) => e.status !== 'confirmed'),
      alerts = mine
        .filter((e) => (a === 'ot' ? e.type === 'ot' : e.type === 'advisory' || e.type === 'ot'))
        .slice(0, 12),
      flaws = V.vulns
        .filter((v) => v.pr <= 2 && Date.parse(v.a ?? v.eu?.[1] ?? '') >= since - DAY && (a !== 'ot' || v.ot))
        .sort((x, y) => x.pr - y.pr || (y.e ?? 0) - (x.e ?? 0)),
      reps = C.reports.filter((r) => r.at && Date.parse(r.at) >= since - DAY),
      groups = tally(claims.map((c) => c[3])),
      lands = tally(claims.map((c) => c[6])),
      secs = tally(claims.map((c) => c[7])),
      who = a.startsWith('c:') ? (P.places[a.slice(2)]?.act ?? []) : [];
    const cc = a.startsWith('c:') ? a.slice(2) : null;
    const title = t('cp_title', { a: angle(a), p: t(p === '1' ? 'cp_day' : p === '7' ? 'cp_week' : 'cp_month') });
    // One column per day, or per hour of publication for a single day would say nothing: a day has no curve.
    const days = Array.from({ length: Number(p) }, (_, i) =>
        new Date(now - (Number(p) - 1 - i) * DAY).toISOString().slice(0, 10),
      ),
      per = days.map((d) => claims.filter((c) => c[1].startsWith(d)).length);
    const change = prev.length ? claims.length / prev.length - 1 : null;
    // Interpretation: sentences worked out from the counts above, and named as such.
    const read = [
      change === null
        ? null
        : Math.abs(change) < 0.1
          ? t('cp_i_flat')
          : t(change > 0 ? 'cp_i_up' : 'cp_i_down', { p: pct(Math.abs(change)), n: num(prev.length) }),
      groups[0] && claims.length >= 8 && groups[0][1] / claims.length >= 0.25
        ? t('cp_i_one', { g: groupName(groups[0][0]), p: pct(groups[0][1] / claims.length) })
        : null,
      flaws.some((v) => v.r) ? t('cp_i_ransom', { n: num(flaws.filter((v) => v.r).length) }) : null,
      claims.length && inc.length * 5 < claims.length
        ? t('cp_i_gap', { n: num(claims.length), m: num(inc.length) })
        : null,
      local && !claims.length && !inc.length ? t('cp_i_empty') : null,
    ].filter((x) => !!x) as string[];
    // What a hurried reader needs: the counts, each under its own name, then the reading of them.
    const sum = [
      t('cp_x1', { a: num(sure.length), b: num(told.length) }),
      claims.length
        ? t('cp_x2', { n: num(claims.length), g: groupName(groups[0][0]), m: num(groups[0][1]) })
        : t('cp_x2n'),
      !cc && lands[0] ? t('cp_x3', { c: place(lands[0][0]), n: num(lands[0][1]) }) : null,
      flaws[0] ? t('cp_x4', { n: num(flaws.length), v: `${product(flaws[0])} (${flaws[0].c})` }) : null,
      ...read.slice(0, 2),
    ].filter((x) => !!x) as string[];
    const limits = [
      ...(a === 'maghreb' || a === 'africa' ? (['q_note'] as const) : []),
      ...(['cp_l1', 'cp_l2', 'cp_l3', 'cp_l4'] as const),
    ].map((k) => t(k));
    const deck = (): Slide[] => [
      { title: t('cp_exec'), points: sum },
      {
        title: t('cp_facts'),
        tiles: [
          [t('cp_sure'), num(sure.length), null, HUE.incident],
          [t('cp_told'), num(told.length), null, HUE.incident],
          [t('cp_claims'), num(claims.length), t('n_vs', { n: num(prev.length) }), HUE.ransom],
          [t('cp_flaws'), num(flaws.length), local && a !== 'ot' ? t('cp_world') : null, HUE.kev],
        ],
      },
      ...(inc.length
        ? [
            {
              title: t('cp_inc'),
              note: t('cp_inc_s'),
              head: [t('k_what'), t('f_country'), t('r_date'), t('f_status')],
              wide: [9, 3, 2, 2],
              rows: [...sure, ...told].map((e) => ({
                cells: [headline(e), e.cc ? place(e.cc) : '–', day(e.pub), t(`ss_${e.status}`)],
                url: e.url,
              })),
            },
          ]
        : []),
      ...(
        [
          ['r_groups', groups.map(([g, n]) => [groupName(g), n])],
          ['r_countries', cc ? [] : lands.map(([c, n]) => [place(c), n])],
          ['r_sectors', a.startsWith('s:') ? [] : secs.map(([x, n]) => [sector(lang, x), n])],
        ] as [Key, [string, number][]][]
      )
        .filter(([, l]) => l.length)
        .map(([k, l]) => ({
          title: `${t('cp_claims')} · ${t(k)}`,
          note: t('cp_claims_s'),
          bars: l.slice(0, 10),
          color: HUE.ransom,
        })),
      ...(flaws.length
        ? [
            {
              title: t('cp_flaws'),
              note: t(local && a !== 'ot' ? 'cp_flaws_w' : 'cp_flaws_s'),
              head: ['CVE', t('k_product'), 'CVSS', 'EPSS', t('f_pri')],
              wide: [6, 14, 2, 2, 3],
              rows: flaws.map((v) => ({
                cells: [v.c, product(v), v.s?.toFixed(1) ?? '–', v.e === null ? '–' : pct(v.e), `P${v.pr}`],
                url: `https://nvd.nist.gov/vuln/detail/${v.c}`,
              })),
            },
          ]
        : []),
      ...(world && reps.length
        ? [
            {
              title: t('ca_recent'),
              note: t('cp_reps_s'),
              head: [t('k_what'), t('source'), t('r_date'), 'IOC'],
              wide: [10, 2, 2, 1],
              rows: reps.map((r) => ({
                cells: [r.title, SOURCE[r.src] ?? r.src, r.at ? day(r.at) : '–', num(r.n)],
                url: r.url,
              })),
            },
          ]
        : []),
      { title: t('cp_read'), note: t('cp_read_s'), points: read.length ? read : [t('cp_i_none')] },
      { title: t('cp_limits'), points: limits },
    ];
    const line = (e: Ev) =>
      h(
        'li',
        null,
        out(e.url, headline(e)),
        h(
          'small',
          null,
          [
            e.cc && place(e.cc),
            e.sector && sector(lang, e.sector),
            SOURCE[e.src] ?? e.src,
            day(e.pub),
            t(`ss_${e.status}`),
          ]
            .filter(Boolean)
            .join(' · '),
        ),
      );
    const part = (id: Key, note: Key | null, n: number, ...kids: (Node | null)[]) =>
      h(
        'section',
        { class: 'part' },
        h('h3', null, t(id), h('span', null, num(n))),
        note ? h('p', { class: 'note' }, t(note)) : null,
        n ? kids : h('p', { class: 'note' }, t('cp_nothing')),
      );
    const rank = (head: string, rows: [string, number][]) =>
      figure(
        head,
        '',
        bars({ rows: rows.slice(0, 8).map(([name, v]) => ({ name, v })), color: HUE.ransom, val: num }),
        () => ({
          head: [head, t('n_ransom')],
          rows,
        }),
      );
    const rows = (): Cell[][] => [
      ...inc.map((e) => [
        'incident',
        e.status,
        headline(e),
        e.cc,
        e.sector,
        e.pub,
        SOURCE[e.src] ?? e.src,
        e.url,
        e.sev,
        e.conf,
        `P${e.pri}`,
      ]),
      ...claims.map((c) => [
        'ransomware claim',
        'claimed',
        `${groupName(c[3])}: ${c[4] ?? t('r_masked')}`,
        c[6],
        c[7],
        c[1],
        'ransomware.live',
        c[8],
        null,
        null,
        null,
      ]),
      ...flaws.map((v) => [
        'vulnerability',
        'exploited',
        `${v.c} ${product(v)}`,
        null,
        null,
        v.a ?? v.eu?.[1],
        v.k ? 'CISA KEV' : 'ENISA EUVD',
        `https://nvd.nist.gov/vuln/detail/${v.c}`,
        v.s,
        null,
        `P${v.pr}`,
      ]),
      ...reps.map((r) => [
        'investigation',
        'reported',
        r.title,
        null,
        null,
        r.at,
        SOURCE[r.src] ?? r.src,
        r.url,
        null,
        null,
        null,
      ]),
      ...alerts.map((e) => [
        'official alert',
        e.status,
        headline(e),
        e.cc,
        null,
        e.pub,
        SOURCE[e.src] ?? e.src,
        e.url,
        e.sev,
        e.conf,
        `P${e.pri}`,
      ]),
    ];
    box.replaceChildren(
      h(
        'article',
        { class: 'card report' },
        h(
          'header',
          null,
          h(
            'div',
            null,
            h('p', { class: 'kick' }, 'Tellurion'),
            h('h2', null, title),
            h(
              'p',
              { class: 'note' },
              t('cp_span', {
                a: when(new Date(since).toISOString()),
                b: when(new Date(now).toISOString()),
                c: ago(S.at),
              }),
            ),
          ),
          h('button', { type: 'button', class: 'btn', on: { click: () => print() } }, t('rp_print')),
        ),
        h(
          'div',
          { class: 'hero' },
          (
            [
              ['incident', sure.length, 'cp_sure', null],
              ['incident', told.length, 'cp_told', null],
              ['ransom', claims.length, 'cp_claims', t('n_vs', { n: num(prev.length) })],
              ['kev', flaws.length, 'cp_flaws', local && a !== 'ot' ? t('cp_world') : null],
            ] as [string, number, Key, string | null][]
          ).map(([c, n, k, s]) =>
            h('div', { class: c }, h('span', null, t(k)), h('b', null, num(n)), s ? h('small', null, s) : null),
          ),
        ),
        h('h2', { class: 'h3 big' }, t('cp_exec')),
        h(
          'ul',
          { class: 'dots exec' },
          sum.map((x) => h('li', null, x)),
        ),
        h('h2', { class: 'h3 big' }, t('cp_facts')),
        part('cp_sure', 'cp_sure_s', sure.length, h('ul', { class: 'reads' }, sure.map(line))),
        part('cp_told', 'cp_told_s', told.length, h('ul', { class: 'reads' }, told.slice(0, 25).map(line))),
        part(
          'cp_claims',
          'cp_claims_s',
          claims.length,
          Number(p) > 1
            ? columns({
                label: t('n_ransom'),
                color: HUE.ransom,
                x: days,
                y: per,
                height: 130,
                name: (i) => day(days[i]),
                tick: (i) => (Number(p) < 10 || i % 5 === 2 ? dayShort(days[i]) : null),
                val: num,
              })
            : null,
          h(
            'div',
            { class: 'grid2' },
            rank(
              t('r_groups'),
              groups.map(([g, n]) => [groupName(g), n]),
            ),
            cc
              ? null
              : rank(
                  t('r_countries'),
                  lands.map(([c, n]) => [place(c), n]),
                ),
            a.startsWith('s:')
              ? null
              : rank(
                  t('r_sectors'),
                  secs.map(([s, n]) => [sector(lang, s), n]),
                ),
          ),
          local || p === '1'
            ? h(
                'ul',
                { class: 'reads two' },
                claims
                  .slice(0, 30)
                  .map((c) =>
                    h(
                      'li',
                      null,
                      h('b', null, c[4] ?? t('r_masked')),
                      h(
                        'small',
                        null,
                        [groupName(c[3]), c[6] && place(c[6]), c[7] && sector(lang, c[7]), day(c[1])]
                          .filter(Boolean)
                          .join(' · '),
                      ),
                    ),
                  ),
              )
            : null,
        ),
        part(
          'cp_flaws',
          local && a !== 'ot' ? 'cp_flaws_w' : 'cp_flaws_s',
          flaws.length,
          h(
            'ul',
            { class: 'reads' },
            flaws
              .slice(0, 15)
              .map((v) =>
                h(
                  'li',
                  null,
                  h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${v.c}` }, v.c),
                  ` ${product(v)}`,
                  h(
                    'small',
                    null,
                    [`P${v.pr}`, v.s && `CVSS ${v.s.toFixed(1)}`, v.e !== null && `EPSS ${pct(v.e)}`, why(v)]
                      .filter(Boolean)
                      .join(' · '),
                  ),
                ),
              ),
          ),
        ),
        !world
          ? null
          : part(
              'ca_recent',
              'cp_reps_s',
              reps.length,
              h(
                'ul',
                { class: 'reads' },
                reps
                  .slice(0, 12)
                  .map((r) =>
                    h(
                      'li',
                      null,
                      out(r.url, r.title),
                      h(
                        'small',
                        null,
                        [SOURCE[r.src] ?? r.src, r.at && day(r.at), `${num(r.n)} IOC`].filter(Boolean).join(' · '),
                      ),
                    ),
                  ),
              ),
            ),
        who.length
          ? part(
              'c_acts',
              'c_acts_n',
              who.length,
              h(
                'p',
                { class: 'chips' },
                who.slice(0, 24).map(([id, n]) => h('a', { href: `${path(lang, 'actors')}#${id}` }, n)),
              ),
            )
          : null,
        cc ? null : part('cp_alerts', null, alerts.length, h('ul', { class: 'reads' }, alerts.map(line))),
        h('h2', { class: 'h3 big' }, t('cp_read')),
        h('p', { class: 'note' }, t('cp_read_s')),
        read.length
          ? h(
              'ul',
              { class: 'dots' },
              read.map((x) => h('li', null, x)),
            )
          : h('p', null, t('cp_i_none')),
        h('h2', { class: 'h3 big' }, t('cp_limits')),
        h(
          'ul',
          { class: 'dots' },
          limits.map((x) => h('li', null, x)),
        ),
        saver(
          `report-${a.replace(':', '-').toLowerCase()}-${p}d`,
          () => ({
            head: [
              'kind',
              'status',
              'title',
              'country',
              'sector',
              'date',
              'source',
              'url',
              'severity',
              'confidence',
              'priority',
            ],
            rows: rows(),
            deck: {
              title,
              sub: t('cp_span', {
                a: when(new Date(since).toISOString()),
                b: when(new Date(now).toISOString()),
                c: ago(S.at),
              }),
              foot: `Tellurion · ${location.origin}/`,
              lang: LOCALE[lang],
              slides: deck(),
            },
            stix: async () => {
              const at = new Date(now).toISOString(),
                objs = [
                  ...(await Promise.all(flaws.slice(0, 60).map(flaw))),
                  ...(await Promise.all(
                    [...new Set((world ? reps : []).flatMap((r) => r.act ?? []))]
                      .map((g) => K.actors.find((x) => x.id === g))
                      .filter((x) => !!x)
                      .map((x) => crew(x, S.at)),
                  )),
                  ...(await Promise.all(
                    [...new Set((world ? reps : []).flatMap((r) => r.mal ?? []))].map((m) => family(m, S.at)),
                  )),
                  ...(!world
                    ? []
                    : (
                        await Promise.all(
                          reps.slice(0, 20).map((r) =>
                            indicators(
                              (r.ioc ?? []).map((v) => ({
                                v,
                                from: r.at!,
                                why: r.title,
                                src: SOURCE[r.src] ?? r.src,
                                url: r.url,
                                conf: 80,
                              })),
                              { name: r.title, at: r.at!, url: r.url, src: SOURCE[r.src] ?? r.src },
                            ),
                          ),
                        )
                      ).flat()),
                ];
              return bundle([
                ...objs,
                ...(await report(
                  {
                    name: title,
                    at,
                    src: 'Tellurion',
                    kind: 'threat-report',
                    sum: [...read, ...(['cp_l1', 'cp_l2', 'cp_l3'] as const).map((k) => t(k))].join(' '),
                  },
                  objs,
                )),
              ]);
            },
          }),
          true,
          true,
        ),
        h('p', { class: 'note' }, t('cp_stix')),
      ),
    );
  }
  const q = new URLSearchParams(location.search),
    lands = [...new Set([...Object.keys(S.countries).filter((c) => S.countries[c].rw365 || S.countries[c].inc365)])]
      .map((c) => [`c:${c}`, place(c)] as [string, string])
      .sort((a, b) => a[1].localeCompare(b[1], lang)),
    secs = R.sec365
      .map(([s]) => [`s:${s}`, sector(lang, s)] as [string, string])
      .sort((a, b) => a[1].localeCompare(b[1], lang));
  const pick = (l: [string, string][], v: string) => {
    const s = h(
      'select',
      null,
      l.map(([k, n]) => h('option', { value: k }, n)),
    );
    s.value = v;
    if (s.selectedIndex < 0) s.selectedIndex = 0;
    return s;
  };
  const k = pick(
      [['full', t('cp_k_full')], ['vulns', t('cp_k_vulns')], ['apt', t('cp_k_apt')], ...THEMES],
      q.get('k') ?? 'full',
    ),
    p = pick(
      [
        ['1', t('cp_day')],
        ['7', t('cp_week')],
        ['30', t('cp_month')],
        ['90', THREE],
        ['365', YEAR],
      ],
      q.get('p') ?? '1',
    ),
    a = pick(
      [['all', t('cp_all')], ['maghreb', 'Maghreb'], ['africa', t('cp_africa')], ['ot', t('ot')], ...lands, ...secs],
      q.get('a') ?? 'all',
    );
  // Countries and sectors sit in the same list, each under its own heading.
  const under = (label: string, l: [string, string][]) =>
    h(
      'optgroup',
      { label },
      l.map(([k]) => a.querySelector(`option[value="${CSS.escape(k)}"]`)!),
    );
  const keep = a.value;
  a.append(under(t('f_country'), lands), under(t('k_sector'), secs));
  a.value = keep;
  /** Each kind has the periods its data can fill: the file of events goes back 45 days, the claims twelve months. */
  const suit = () => {
    a.disabled = k.value !== 'full';
    const ok = SPANS[k.value as Kind];
    for (const o of p.options) o.disabled = !ok.includes(Number(o.value));
    if (p.selectedOptions[0]?.disabled) p.value = String(ok.at(-1));
  };
  k.addEventListener('change', suit);
  // Sixteen reports ready to open. The sector, the region and the period can then be changed in the form.
  const MODELS: [name: string, sub: string, Kind, Span, angle: string][] = [
    [t('cm_daily'), t('cm_daily_s'), 'full', '1', 'all'],
    [t('cm_weekly'), t('cm_weekly_s'), 'full', '7', 'all'],
    [t('cm_monthly'), t('cm_monthly_s'), 'full', '30', 'all'],
    MORE.quarter,
    [t('cm_apt'), t('cm_apt_s'), 'apt', '30', 'all'],
    MORE.ransom,
    MORE.leak,
    [t('cm_vulns'), t('cm_vulns_s'), 'vulns', '7', 'all'],
    MORE.zero,
    MORE.africa,
    MORE.maghreb,
    MORE.dz,
    MORE.health,
    MORE.pharma,
    MORE.ot,
    MORE.supply,
  ];
  const models = h(
    'ul',
    { class: 'models' },
    MODELS.map(([name, sub, x, y, z]) =>
      h(
        'li',
        null,
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': 'false',
            on: {
              click: () => {
                k.value = x;
                p.value = y;
                a.value = z;
                go();
                box.scrollIntoView({ block: 'start' });
              },
            },
          },
          h('b', null, name),
          h('span', null, sub),
        ),
      ),
    ),
  );
  const go = () => {
    suit();
    history.replaceState(
      null,
      '',
      `${location.pathname}?k=${k.value}&p=${p.value}${a.disabled ? '' : `&a=${encodeURIComponent(a.value)}`}`,
    );
    for (const [i, m] of MODELS.entries())
      models.children[i].firstElementChild!.setAttribute(
        'aria-pressed',
        String(m[2] === k.value && m[3] === p.value && (a.disabled || m[4] === a.value)),
      );
    void make({ k: k.value as Kind, p: p.value as Span, a: a.value }).catch(() =>
      box.replaceChildren(h('p', { class: 'wait' }, t('failed'))),
    );
  };
  suit();
  if (q.has('p') || q.has('a') || q.has('k')) go();
  return h(
    'section',
    { class: 'compose' },
    h('h2', null, t('cp_make')),
    h('p', { class: 'note' }, t('cp_make_s')),
    models,
    h(
      'form',
      {
        class: 'filters',
        on: {
          submit: (e: Event) => {
            e.preventDefault();
            go();
          },
        },
      },
      h('label', null, t('cp_kind'), k),
      h('label', null, t('f_period'), p),
      h('label', null, t('cp_angle'), a),
      h('button', { type: 'submit', class: 'btn' }, t('cp_go')),
    ),
    box,
  );
}
