/** The panels under the globe: what to patch, what is confirmed, how the year goes and the region. */
import { path, type Key } from '../i18n';
import { columns } from './lib/charts';
import { load, type Ev, type Summary, type Trends, type Vuln } from './lib/data';
import { h } from './lib/dom';
import { row } from './lib/events';
import { ago, day, HUE, lang, month, num, place, placeUrl, t } from './lib/fmt';

export const box = (title: string, sub: string, cls = '', ...kids: (Node | null)[]) =>
  h('section', { class: `box ${cls}` }, h('header', null, h('h2', null, title), sub ? h('p', null, sub) : null), kids);
/** "PaperCut PaperCut NG" reads badly: the vendor is written once. */
export const product = (v: Pick<Vuln, 've' | 'p'>) =>
  v.p.toLowerCase().startsWith(v.ve.toLowerCase()) ? v.p : `${v.ve} ${v.p}`;
export const why = (v: Pick<Vuln, 'wy'>) => v.wy.map((k) => t(`y_${k}` as Key)).join(', ');

const small = (label: string, color: string, x: string[], y: number[]) =>
  h(
    'div',
    null,
    h('h3', null, label, h('b', null, num(y.at(-1) ?? 0), h('small', null, ` ${t('this_month')}`))),
    columns({
      label,
      color,
      x,
      y,
      height: 142,
      axis: false,
      name: (i) => month(x[i], true),
      tick: (i) => (i % 3 === 2 ? month(x[i]) : null),
      val: num,
    }),
  );
export async function desk(el: HTMLElement, S: Summary, E: Ev[], open: (e: Ev) => void) {
  const [T, V] = await Promise.all([
    load<Trends>('trends.json', { fresh: !!el.firstChild }),
    load<{ first: Pick<Vuln, 'c' | 've' | 'p' | 'a' | 'wy'>[] }>('first.json', { fresh: !!el.firstChild }),
  ]).catch(() => [null, null] as const);
  if (!T || !V) return el.replaceChildren();
  const near = ['DZ', 'MA', 'TN', 'LY', 'MR'],
    done = E.filter((e) => e.type === 'incident' && e.status === 'confirmed').slice(0, 5);
  el.replaceChildren(
    box(
      t('dk_first'),
      t('dk_first_s'),
      'w6',
      h(
        'div',
        { class: 'todo' },
        V.first.map((v) =>
          h(
            'a',
            { href: `${path(lang, 'vulns')}#${v.c}` },
            h('code', null, v.c),
            h('span', null, product(v)),
            h('small', null, [v.a ? `KEV ${ago(`${v.a}T00:00:00`)}` : '', why(v)].filter(Boolean).join(' · ')),
          ),
        ),
      ),
      h('p', { class: 'go' }, h('a', { href: `${path(lang, 'vulns')}?pri=1` }, t('dk_all1', { n: num(S.kpi.now1) }))),
    ),
    box(
      t('dk_trend'),
      `${t('dk_trend_s')} ${T.wide ? t('wide', { d: day(T.wide) }) : ''}`,
      'w6',
      h(
        'div',
        { class: 'trio' },
        small(t('n_ransom'), HUE.ransom, T.months, T.claims),
        small(t('n_press'), HUE.incident, T.months, T.press),
        small(t('n_kev'), '#12a968', T.months, T.kev),
      ),
      h(
        'p',
        { class: 'go' },
        h('a', { href: path(lang, 'analytics') }, t('analytics')),
        h('a', { href: path(lang, 'reports') }, t('reports')),
      ),
    ),
    box(
      t('dk_home'),
      t('dk_home_s'),
      'w6',
      h(
        'table',
        { class: 'lands' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('th', { scope: 'col' }, t('f_country')),
            h('th', { scope: 'col' }, t('c_claims12')),
            h('th', { scope: 'col' }, t('l_press')),
          ),
        ),
        h(
          'tbody',
          null,
          near.map((c) => {
            const p = S.countries[c] ?? {};
            return h(
              'tr',
              null,
              h(
                'td',
                null,
                c === 'DZ' ? h('img', { src: '/flag-dz.svg', width: 18, height: 12, alt: '' }) : null,
                h('a', { href: c === 'DZ' ? path(lang, 'algeria') : placeUrl(c) }, place(c)),
              ),
              h('td', null, num(p.rw365 ?? 0)),
              h('td', null, num(p.inc365 ?? 0)),
            );
          }),
        ),
      ),
      h(
        'p',
        { class: 'go' },
        h('a', { href: path(lang, 'region') }, t('region')),
        h('a', { href: path(lang, 'algeria') }, t('algeria')),
      ),
    ),
    box(
      t('dk_ok'),
      t('dk_ok_s'),
      'w6',
      done.length
        ? h(
            'ul',
            { class: 'evs' },
            done.map((e) => row(e, open)),
          )
        : h('p', { class: 'note' }, t('none')),
      h('p', { class: 'go' }, h('a', { href: `${path(lang, 'incidents')}?p=45&st=confirmed` }, t('stream_all'))),
    ),
  );
}
