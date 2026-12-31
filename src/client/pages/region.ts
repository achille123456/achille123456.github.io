import { path, sector, type Key } from '../../i18n';
import { bars, columns, figure } from '../lib/charts';
import { load, type Africa, type Claim, type Spotlight, type Summary } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { groupName } from '../lib/events';
import { colon, ago, day, HUE, lang, month, num, place, placeUrl, quiet, SOURCE, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';

const flag = (c: string) => (c === 'DZ' ? h('img', { src: '/flag-dz.svg', width: 20, height: 13, alt: '' }) : null);
export default async function (app: HTMLElement) {
  const [D, S, { places: P }] = await Promise.all([
    load<Africa>('africa.json'),
    load<Summary>('summary.json'),
    load<{ places: Record<string, Spotlight> }>('places.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const zone = Object.fromEntries(Object.entries(D.zones).flatMap(([z, l]) => l.map((c) => [c, z]))),
    zn = (z: string) => t(`af_${z === 'maghreb' ? 'mg' : z}` as Key),
    sum = (l: number[]) => l.reduce((a, b) => a + b, 0),
    of = (c: string) => D.table.find((r) => r[0] === c) ?? ([c, 0, 0, 0, 0, 0, 0, 0] as Africa['table'][number]),
    maghreb = D.zones.maghreb.map(of);
  const card = (r: Africa['table'][number]) => {
    const [c, m1, y1, inc, a, c2, ph] = r,
      p = P[c] ?? {};
    return h(
      'li',
      null,
      h('h3', null, flag(c), h('a', { href: c === 'DZ' ? path(lang, 'algeria') : placeUrl(c) }, place(c))),
      h(
        'dl',
        { class: 'nums' },
        (
          [
            ...(quiet(c)
              ? []
              : [
                  [y1, 'c_claims12'],
                  [m1, 'c_30'],
                  [inc, 'l_press'],
                ]),
            [a, 'c_a'],
            [c2 + ph, 'af_infra'],
          ] as [number, Key][]
        ).map(([n, k]) => h('div', null, h('dt', null, t(k)), h('dd', null, num(n)))),
      ),
      p.sec?.length
        ? h(
            'p',
            { class: 'note' },
            `${t('k_sector')}${colon} ${p.sec
              .slice(0, 3)
              .map(([x]) => sector(lang, x))
              .join(', ')}`,
          )
        : null,
      p.g?.length
        ? h(
            'p',
            { class: 'note' },
            `${t('r_groups')}${colon} ${p.g
              .slice(0, 4)
              .map(([x]) => groupName(x))
              .join(', ')}`,
          )
        : null,
      p.act?.length
        ? h(
            'p',
            { class: 'chips' },
            p.act.slice(0, 5).map(([id, n]) => h('a', { href: `${path(lang, 'actors')}#${id}` }, n)),
          )
        : null,
    );
  };
  let shown: Claim[] = [];
  const list = grow<Claim>(
    (c) =>
      h(
        'tr',
        null,
        h('td', null, day(c[1])),
        h(
          'td',
          { class: 'cut' },
          h('strong', null, c[4] ?? t('r_masked')),
          c[5] && c[5] !== c[4] ? h('div', { class: 'note' }, c[5]) : null,
        ),
        h('td', null, c[6] ? place(c[6]) : '–'),
        h('td', null, c[7] ? sector(lang, c[7]) : '–'),
        h('td', null, h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(c[3])}` }, groupName(c[3]))),
        h('td', { class: 'go' }, c[8] ? out(c[8], t('seen_ref')) : null, c[9] ? out(c[9], t('k_press')) : null),
      ),
    table([[t('r_date')], [t('k_who')], [t('f_country')], [t('k_sector')], [t('k_group')], [t('source')]]),
    20,
  );
  const lands = [...new Set(D.claims.map((c) => c[6]!))]
    .map((c) => [c, place(c)] as [string, string])
    .sort((a, b) => a[1].localeCompare(b[1], lang));
  const f = filters(
    [
      { id: 'q', label: t('f_search'), wide: true },
      {
        id: 'z',
        label: t('region'),
        options: [['', t('allf')], ...Object.keys(D.zones).map((z) => [z, zn(z)] as [string, string])],
      },
      { id: 'c', label: t('f_country'), options: [['', t('all')], ...lands] },
      {
        id: 's',
        label: t('k_sector'),
        options: [
          ['', t('all')],
          ...[...new Set(D.claims.map((c) => c[7]).filter((x) => !!x))]
            .map((x) => [x, sector(lang, x!)] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1], lang)),
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q);
    shown = D.claims.filter(
      (c) =>
        (!v.z || zone[c[6]!] === v.z) &&
        (!v.c || c[6] === v.c) &&
        (!v.s || c[7] === v.s) &&
        (!q || fold(`${c[4] ?? ''} ${c[5] ?? ''} ${c[3]}`).includes(q)),
    );
    f.count(shown.length, D.claims.length);
    list.show(shown);
  }
  const all = D.months.map((_, i) => sum(Object.values(D.by).map((l) => l[i]))),
    tally = (k: number) => {
      const m = new Map<string, number>();
      for (const c of D.claims) if (c[k]) m.set(c[k] as string, (m.get(c[k] as string) ?? 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1]);
    };
  app.replaceChildren(
    hero(
      ['ransom', num(sum(maghreb.map((r) => r[2]))), t('af_k1'), t('p_365')],
      ['ransom', num(D.claims.length), t('af_k2'), t('p_365')],
      ['incident', num(D.press.length), t('af_k3'), t('p_365')],
      ['attack', num(sum(D.table.map((r) => r[4]))), t('af_k4'), t('p_1')],
    ),
    h('h2', { class: 'sec' }, t('af_maghreb')),
    h('p', { class: 'note' }, `${t('dk_home_s')} ${t('q_note')}`),
    h('ul', { class: 'cards lead' }, maghreb.map(card)),
    h('p', { class: 'go' }, h('a', { href: `${path(lang, 'sectors')}?zone=maghreb` }, t('se_go'))),
    h(
      'div',
      { class: 'grid2 sec' },
      figure(
        t('af_months'),
        t('af_months_s'),
        columns({
          label: t('n_ransom'),
          color: HUE.ransom,
          x: D.months,
          y: all,
          name: (i) => month(D.months[i], true),
          tick: (i) => (i % 2 ? null : month(D.months[i])),
          val: num,
        }),
        () => ({
          head: [t('r_date'), ...Object.keys(D.by).map(zn)],
          rows: D.months.map((m, i) => [month(m, true), ...Object.values(D.by).map((l) => l[i])]).reverse(),
        }),
      ),
      figure(
        t('r_countries'),
        `${t('n_ransom')} · ${t('p_365')}`,
        bars({
          rows: tally(6)
            .slice(0, 12)
            .map(([c, v]) => ({ name: place(c), v, key: c })),
          color: HUE.ransom,
          val: num,
          pick: (c) => {
            f.set('c', c);
            f.el.scrollIntoView();
          },
        }),
        () => ({ head: [t('f_country'), t('n_ransom')], rows: tally(6).map(([c, n]) => [place(c), n]) }),
      ),
      figure(
        t('r_sectors'),
        `${t('n_ransom')} · ${t('p_365')}`,
        bars({
          rows: tally(7)
            .slice(0, 10)
            .map(([c, v]) => ({ name: sector(lang, c), v })),
          color: HUE.ransom,
          val: num,
        }),
        () => ({ head: [t('k_sector'), t('n_ransom')], rows: tally(7).map(([c, n]) => [sector(lang, c), n]) }),
      ),
      figure(
        t('r_groups'),
        `${t('n_ransom')} · ${t('p_365')}`,
        bars({
          rows: tally(3)
            .slice(0, 10)
            .map(([c, v]) => ({ name: groupName(c), v })),
          color: HUE.ransom,
          val: num,
        }),
        () => ({ head: [t('k_group'), t('n_ransom')], rows: tally(3).map(([c, n]) => [groupName(c), n]) }),
      ),
    ),
    h('h2', { class: 'sec' }, t('af_claims')),
    h('p', { class: 'note' }, t('st_claimed')),
    f.el,
    saver('africa-claims', () => ({
      head: 'published,attacked,organisation,website,country,sector,group,status,url'.split(','),
      rows: shown.map((c) => [c[1], c[2], c[4], c[5], c[6], c[7], c[3], 'claimed', c[8]]),
    })),
    list.el,
    h('h2', { class: 'sec' }, t('af_press')),
    h('p', { class: 'note' }, t('af_press_s')),
    h(
      'ul',
      { class: 'reads two' },
      D.press.map(([at, title, url, cc]) =>
        h('li', null, out(url, title), h('small', null, `${place(cc)} · ${day(at)}`)),
      ),
      D.news.map(([at, title, url, cc, src]) =>
        h(
          'li',
          null,
          out(url, title),
          h('small', null, [cc && place(cc), SOURCE[src] ?? src, day(at)].filter(Boolean).join(' · ')),
        ),
      ),
    ),
    h('h2', { class: 'sec' }, t('af_all')),
    h('p', { class: 'note' }, t('af_all_s')),
    table([
      [t('f_country')],
      [t('region')],
      [t('c_30'), 'r'],
      [t('c_claims12'), 'r'],
      [t('l_press'), 'r'],
      [t('c_a'), 'r'],
      [t('af_infra'), 'r'],
    ])(
      D.table
        .toSorted((a, b) => b[2] - a[2])
        .map((r) =>
          h(
            'tr',
            null,
            h('td', null, h('a', { href: placeUrl(r[0]) }, place(r[0]))),
            h('td', null, zn(zone[r[0]])),
            [r[1], r[2], r[3], r[4], r[5] + r[6]].map((n, i) =>
              h(
                'td',
                {
                  class: 'r',
                  'data-h': `${[t('c_30'), t('c_claims12'), t('l_press'), t('c_a'), t('af_infra')][i]}:`,
                },
                i < 3 && quiet(r[0]) ? '–' : num(n),
              ),
            ),
          ),
        ),
    ).el,
    h('p', { class: 'note sec' }, t('af_limit', { n: num(S.kpi.claims30) })),
  );
  draw();
}
