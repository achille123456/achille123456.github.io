import { path } from '../../i18n';
import { bars, figure } from '../lib/charts';
import { load, watch, type Infra, type Ip, type Summary } from '../lib/data';
import { saver } from '../lib/save';
import { $, h } from '../lib/dom';
import { meter } from '../lib/events';
import { ago, defang, HUE, lang, num, place, t } from '../lib/fmt';
import { addresses } from '../scenes';
import { filters, fold, grow, hero, table } from '../lib/table';
const BITS: [number, 'x_a' | 'x_s' | 'x_c' | 'x_p' | 'x_r' | 'x_o', string, string][] = [
  [1, 'x_a', 'blocklist.de', 'attack'],
  [2, 'x_s', 'SANS ISC / DShield', 'attack'],
  [4, 'x_c', 'C2IntelFeeds', 'c2'],
  [8, 'x_p', 'Phishing.Database', 'phish'],
  [16, 'x_r', 'IPsum', 'kev'],
  [32, 'x_o', 'TweetFeed', 'incident'],
];
const many = (b: number) => (b & (b - 1)) !== 0;
export default async function (app: HTMLElement) {
  let [{ at, rows, nets }, S, I] = await Promise.all([
    load<{ at: string; rows: Ip[]; nets: Record<string, string> }>('ips.json'),
    load<Summary>('summary.json'),
    load<Infra>('infra.json'),
  ]);
  const ccs = () => {
    const m = new Map<string, number>();
    for (const r of rows) if (r[1]) m.set(r[1], (m.get(r[1]) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const top = ccs(),
    stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(at) })),
    last = (s: string | null) => (s ? (s.length > 10 ? `${s.slice(0, 13)}:00:00Z` : `${s}T00:00:00Z`) : null);
  const op = (r: Ip) => (r[7] ? (nets[r[7]] ?? '') : '');
  const list = grow<Ip>(
    (r) =>
      h(
        'tr',
        null,
        h('td', null, h('a', { class: 'k mono', href: `${path(lang, 'ioc')}#${r[0]}` }, defang(r[0]))),
        h('td', null, r[1] ? place(r[1]) : '–'),
        h('td', { class: 'cut' }, op(r) || '–', r[7] ? h('div', { class: 'note' }, `AS${r[7]}`) : null),
        h(
          'td',
          { class: 'cut' },
          h(
            'span',
            { class: 'tags' },
            BITS.filter((b) => r[2] & b[0]).map((b) => h('span', { class: `dotted ${b[3]}`, title: b[2] }, t(b[1]))),
          ),
          r[3] || r[4]
            ? h(
                'div',
                { class: 'note' },
                [r[3].replaceAll(',', ', '), r[4] ? t('x_lists', { n: r[4] }) : ''].filter(Boolean).join(' · '),
              )
            : null,
        ),
        h('td', { class: 'r' }, last(r[5]) ? ago(last(r[5])!) : '–'),
        h('td', { class: 'r' }, meter(r[6])),
      ),
    table([['IP'], [t('f_country')], [t('x_op')], [t('x_what')], [t('i_last'), 'r'], [t('f_conf'), 'r']]),
  );
  const f = filters(
    [
      { id: 'q', label: t('x_find'), wide: true },
      {
        id: 'k',
        label: t('x_what'),
        options: [['', t('allf')], ...BITS.map((b) => [String(b[0]), t(b[1])] as [string, string])],
      },
      {
        id: 'c',
        label: t('f_country'),
        options: [
          ['', t('all')],
          ...top.map(([c]) => [c, place(c)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      {
        id: 'p',
        label: t('f_period'),
        options: [
          ['', t('allf')],
          ['1', t('p_1')],
          ['7', t('p_7')],
        ],
      },
      {
        id: 'v',
        label: t('x_v'),
        options: [
          ['', t('allf')],
          ['4', 'IPv4'],
          ['6', 'IPv6'],
        ],
      },
      {
        id: 'conf',
        label: t('f_conf'),
        options: [['', t('allf')], ...['50', '70', '90'].map((x) => [x, t('c_min', { n: x })] as [string, string])],
      },
    ],
    draw,
  );
  let shown = rows;
  function draw(v = f.read()) {
    const q = fold(v.q).replace(/\[\.\]/g, '.'),
      since = v.p ? Date.now() - Number(v.p) * 864e5 - 864e5 * (v.p === '7' ? 1 : 0) : 0,
      addr = /^[\d.]+$|^[\da-f]*:[\da-f:]*$/.test(q);
    const l = rows.filter(
      (r) =>
        (!v.k || r[2] & Number(v.k)) &&
        (!v.c || r[1] === v.c) &&
        (!v.v || r[0].includes(':') === (v.v === '6')) &&
        (!since || (r[5] && Date.parse(last(r[5])!) >= since)) &&
        (!v.conf || r[6] >= Number(v.conf)) &&
        (!q || (addr ? r[0].startsWith(q) : fold(`${r[3]} ${r[1] ? place(r[1]) : ''} ${op(r)} as${r[7]}`).includes(q))),
    );
    shown = l;
    f.count(l.length, rows.length);
    list.show(l);
  }
  app.replaceChildren(
    hero(
      ['kev', num(rows.length), t('x_total')],
      ['attack', num(S.kpi.obs24), t('x_attack')],
      ['c2', num(rows.filter((r) => r[2] & 4).length), t('x_c2')],
      ['phish', num(rows.filter((r) => r[2] & 8).length), t('x_phish')],
      ['incident', num(rows.filter((r) => many(r[2])).length), t('x_two')],
    ),
    f.el,
    saver('addresses', () => ({
      head: [
        'ip',
        'country_of_registration',
        'operator',
        'as',
        'reported_for',
        'detail',
        'other_lists',
        'last_seen',
        'confidence',
      ],
      rows: shown.map((r) => [
        r[0],
        r[1],
        op(r),
        r[7],
        BITS.filter((b) => r[2] & b[0])
          .map((b) => t(b[1]))
          .join('; '),
        r[3],
        r[4],
        last(r[5]),
        r[6],
      ]),
    })),
    h('p', { class: 'note' }, t('i_block')),
    list.el,
    h('p', { class: 'note sec' }, t('i_never')),
    h(
      'div',
      { class: 'grid2' },
      figure(
        t('n_nets'),
        t('n_nets_s'),
        bars({
          rows: I.nets
            .slice(0, 15)
            .map((x) => ({ name: x.name, v: x.n, key: x.name, note: x.cc ? place(x.cc) : undefined })),
          color: HUE.attack,
          val: num,
          pick: (x) => {
            f.set('q', x);
            f.el.scrollIntoView();
          },
        }),
        () => ({
          head: [t('x_op'), 'AS', 'IP'],
          rows: I.nets.map((x) => [x.name, x.as, x.n]),
        }),
      ),
      h(
        'div',
        null,
        figure(
          t('x_countries'),
          t('x_countries_s'),
          bars({
            rows: top.slice(0, 15).map(([c, v]) => ({ name: place(c), v, key: c })),
            color: HUE.attack,
            val: num,
            pick: (c) => {
              f.set('c', c);
              f.el.scrollIntoView();
            },
          }),
          () => ({ head: [t('f_country'), 'IP'], rows: top.map(([c, n]) => [place(c), n]) }),
        ),
      ),
    ),
  );
  stamp();
  draw();
  const cloud = () =>
    void addresses(rows, (r) => {
      location.href = `${path(lang, 'ioc')}#${r[0]}`;
    });
  cloud();
  watch<{ at: string; rows: Ip[]; nets: Record<string, string> }>('ips.json', (x) => {
    ({ at, rows, nets } = x);
    stamp();
    draw();
    cloud();
  });
}
