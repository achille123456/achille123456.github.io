/** What is known about one country, in the side panel and on its own page. */
import { columns } from './lib/charts';
import { path, sector } from '../i18n';
import type { Ev, Ransom, Series, Spotlight, Summary } from './lib/data';
import { h, out } from './lib/dom';
import { groupName, row } from './lib/events';
import { ago, day, dayShort, HUE, lang, num, place, placeUrl, quiet, SOURCE, t } from './lib/fmt';
import { TYPES } from './sift';

export interface World {
  S: Summary;
  E: Ev[];
  SE: Series;
  R: Ransom;
  P?: Spotlight;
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
    quiet(cc)
      ? null
      : [
          f(p.rw30, t('c_rw30'), 'ransom', rank(S, cc, 'rw30')),
          f(p.rw365, t('c_rw365'), 'ransom'),
          f(p.inc365, t('c_inc'), 'incident'),
        ],
    f(p.a, t('c_a'), 'attack', rank(S, cc, 'a')),
    f(p.c2, t('c_c2'), 'c2', rank(S, cc, 'c2')),
    f(p.ph, t('c_ph'), 'phish'),
    f(p.apt, t('c_apt'), 'apt'),
    f(p.vx, t('c_vx'), 'kev'),
    quiet(cc) ? null : f(p.ot30, t('c_ot'), 'ot'),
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
    gr = localGroups(cc, w.R),
    P = w.P ?? {},
    kinds = TYPES.map((x) => [x, ev.filter((e) => e.type === x).length] as const).filter((x) => x[1]);
  const part = (title: string, ...kids: Parameters<typeof h>[2][]) => [h('h2', { class: 'h3' }, title), ...kids];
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
    kinds.length
      ? part(
          t('c_cats'),
          h(
            'ul',
            { class: 'rank' },
            kinds.map(([x, n]) => h('li', null, h('span', { class: `type ${x}` }, t(`e_${x}`)), h('b', null, num(n)))),
          ),
        )
      : null,
    quiet(cc) ? h('p', { class: 'note' }, t('q_note')) : part(t('c_year'), weeks(cc, w.SE)),
    gr.length
      ? [
          h('h2', { class: 'h3' }, t('c_groups')),
          h(
            'ol',
            { class: 'rank' },
            gr.map(([g, n]) =>
              h(
                'li',
                null,
                h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(g.g)}` }, groupName(g.g)),
                h('b', null, num(n)),
              ),
            ),
          ),
        ]
      : null,
    P.sec?.length
      ? part(
          t('c_secs'),
          h(
            'ol',
            { class: 'rank' },
            P.sec.map(([x, n]) => h('li', null, h('span', null, sector(lang, x)), h('b', null, num(n)))),
          ),
        )
      : null,
    P.act?.length
      ? part(
          t('c_acts'),
          h(
            'p',
            { class: 'chips' },
            P.act.slice(0, 24).map(([id, n]) => h('a', { href: `${path(lang, 'actors')}#${id}` }, n)),
          ),
          h('p', { class: 'note' }, t('c_acts_n')),
        )
      : null,
    P.vx?.length
      ? part(
          t('c_vulns'),
          h(
            'ul',
            { class: 'rank' },
            P.vx
              .slice(0, 8)
              .map(([c, n]) =>
                h('li', null, h('span', null, n), h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${c}` }, c)),
              ),
          ),
        )
      : null,
    h('h2', { class: 'h3' }, t('c_recent')),
    ev.length
      ? h(
          'ul',
          { class: 'evs' },
          ev.slice(0, 12).map((e) => row(e, o.open)),
        )
      : h('p', { class: 'note' }, t('c_nothing')),
    P.nw?.length
      ? part(
          t('c_news'),
          h(
            'ul',
            { class: 'reads' },
            P.nw.map(([at, title, url, src]) =>
              h('li', null, out(url, title), h('small', null, `${SOURCE[src] ?? src} · ${ago(at)}`)),
            ),
          ),
        )
      : null,
    P.last ? h('p', { class: 'note' }, t('c_last', { d: day(P.last) })) : null,
    h('p', { class: 'note' }, t('c_note')),
    h('p', { class: 'go' }, h('a', { href: placeUrl(cc) }, t('c_full'))),
  );
}
