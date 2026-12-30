/** What is known about one country, in the side panel and on its own page. */
import { columns } from './lib/charts';
import type { Ev, Ransom, Series, Summary } from './lib/data';
import { h } from './lib/dom';
import { groupName, row } from './lib/events';
import { dayShort, HUE, num, place, placeUrl, t } from './lib/fmt';

export interface World {
  S: Summary;
  E: Ev[];
  SE: Series;
  R: Ransom;
}
const rank = (S: Summary, cc: string, k: 'rw30' | 'a' | 'c2') => {
  const l = Object.entries(S.countries)
      .filter(([, p]) => p[k])
      .sort((a, b) => b[1][k]! - a[1][k]!),
    i = l.findIndex(([c]) => c === cc);
  return i < 0 ? null : t('c_rank', { n: i + 1, m: l.length });
};
export function stats(cc: string, S: Summary) {
  const p = S.countries[cc] ?? {},
    f = (n: number | undefined, k: string, c: string, r?: string | null) =>
      h('div', { class: c }, h('dt', null, k), h('dd', null, num(n ?? 0), r ? h('small', null, r) : null));
  return h(
    'dl',
    { class: 'stats' },
    f(p.rw30, t('c_rw30'), 'ransom', rank(S, cc, 'rw30')),
    f(p.rw365, t('c_rw365'), 'ransom'),
    f(p.inc365, t('c_inc'), 'incident'),
    f(p.a, t('c_a'), 'attack', rank(S, cc, 'a')),
    f(p.c2, t('c_c2'), 'c2', rank(S, cc, 'c2')),
    f(p.ph, t('c_ph'), 'phish'),
    f(p.apt, t('c_apt'), 'apt'),
    f(p.from, t('c_from'), 'apt'),
  );
}
export function weeks(cc: string, SE: Series) {
  const n = Math.floor(SE.days.length / 7),
    off = SE.days.length - n * 7,
    y = Array.from({ length: n }, (_, w) =>
      SE.days.slice(off + w * 7, off + w * 7 + 7).reduce((a, d) => a + (SE.geo[d]?.[cc] ?? 0), 0),
    ),
    x = y.map((_, w) => SE.days[off + w * 7]);
  return columns({
    label: t('l_ransom'),
    color: HUE.ransom,
    x,
    y,
    height: 120,
    name: (i) => `${dayShort(x[i])} – ${dayShort(SE.days[off + i * 7 + 6])}`,
    tick: (i) => (i % 13 === 2 ? dayShort(x[i]) : null),
    val: num,
  });
}
export const localGroups = (cc: string, R: Ransom) =>
  R.groups
    .map((g) => [g, g.cc.find((c) => c[0] === cc)?.[1] ?? 0] as const)
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
export function file(cc: string, w: World, o: { close: () => void; open: (e: Ev) => void }) {
  const ev = w.E.filter((e) => e.cc === cc),
    gr = localGroups(cc, w.R);
  return h(
    'div',
    { class: 'cfile' },
    h(
      'div',
      { class: 'head' },
      h('div', null, h('p', { class: 'kick' }, t('c_file')), h('h2', null, place(cc))),
      h('button', { type: 'button', class: 'x', 'aria-label': t('close'), on: { click: o.close } }, '×'),
    ),
    stats(cc, w.S),
    h('h2', { class: 'h3' }, t('c_year')),
    weeks(cc, w.SE),
    gr.length
      ? [
          h('h2', { class: 'h3' }, t('c_groups')),
          h(
            'ol',
            { class: 'rank' },
            gr.map(([g, n]) => h('li', null, h('span', null, groupName(g.g)), h('b', null, num(n)))),
          ),
        ]
      : null,
    h('h2', { class: 'h3' }, t('c_recent')),
    ev.length
      ? h(
          'ul',
          { class: 'evs' },
          ev.slice(0, 12).map((e) => row(e, o.open)),
        )
      : h('p', { class: 'note' }, t('c_nothing')),
    h('p', { class: 'note' }, t('c_note')),
    h('p', { class: 'go' }, h('a', { href: placeUrl(cc) }, t('c_full'))),
  );
}
