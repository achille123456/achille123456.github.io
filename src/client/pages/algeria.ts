import { path, sector, type Key } from '../../i18n';
import { bars, figure } from '../lib/charts';
import { load, type Dz, type News, type Series, type Summary } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { groupName, meter } from '../lib/events';
import { ago, day, defang, HUE, lang, num, place, t } from '../lib/fmt';
import { grow, hero, table } from '../lib/table';
import { algeria } from '../scenes';
import { weeks } from '../country';
import { article, show } from './news';
/** Published numbers and addresses, checked in December 2026. */
const HELP: [Key, string, string][] = [
  ['g_police', '1548', 'tel:1548'],
  ['g_gend', '1055', 'tel:1055'],
  ['g_ppgn', 'ppgn.mdn.dz', 'https://ppgn.mdn.dz/'],
  ['g_cert', 'cerist.dz', 'https://www.cerist.dz/'],
];
export default async function (app: HTMLElement) {
  const [D, S, SE, N] = await Promise.all([
    load<Dz>('dz.json'),
    load<Summary>('summary.json'),
    load<Series>('series.json'),
    load<{ items: News[] }>('news.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const p = S.countries.DZ ?? {},
    none = () => h('p', { class: 'empty' }, t('g_none'));
  const box = (title: string, sub: string, ...x: (Node | null)[]) =>
    h('section', { class: 'fig in' }, h('h2', { class: 'h3' }, title), sub ? h('p', { class: 'note' }, sub) : null, x);
  const ips = grow<Dz['ips'][number]>(
    (r) =>
      h(
        'tr',
        null,
        h('td', null, h('a', { class: 'k mono', href: `${path(lang, 'ioc')}#${r[0]}` }, defang(r[0]))),
        h('td', { class: 'cut' }, r[8] ?? '–', r[7] ? h('div', { class: 'note' }, `AS${r[7]}`) : null),
        h('td', { class: 'cut' }, r[3].replaceAll(',', ', ') || (r[4] ? t('x_lists', { n: r[4] }) : '–')),
        h('td', { class: 'r' }, meter(r[6])),
      ),
    table([['IP'], [t('x_op')], [t('x_what')], [t('f_conf'), 'r']]),
    12,
  );
  ips.show(D.ips);
  const news = D.news.length ? D.news : N.items.filter((n) => n.lang === 'fr').slice(0, 5),
    around = D.around.map(([c, n]) => [place(c), n, c] as const).sort((a, b) => b[1] - a[1]);
  app.replaceChildren(
    hero(
      ['ransom', num(p.rw365 ?? 0), t('l_ransom'), t('p_365')],
      ['incident', num(p.inc365 ?? 0), t('l_press'), t('p_365')],
      ['attack', num(D.total), t('g_ips')],
      ['c2', num(p.c2 ?? 0), t('l_c2')],
      ['apt', num(p.apt ?? 0), t('g_actors')],
    ),
    h(
      'section',
      { class: 'help' },
      h('h2', null, t('g_help')),
      h('p', null, t('g_help_s')),
      h(
        'ul',
        null,
        HELP.map(([k, v, u]) =>
          h('li', null, h('span', null, t(k)), u.startsWith('tel') ? h('b', null, v) : out(u, v)),
        ),
      ),
    ),
    h('p', { class: 'go' }, h('a', { href: `${path(lang, 'sectors')}?zone=dz` }, t('se_go'))),
    h(
      'div',
      { class: 'grid2' },
      box(
        t('g_claims'),
        t('g_claims_s'),
        D.claims.length
          ? h(
              'ul',
              { class: 'rank' },
              D.claims.map((c) =>
                h(
                  'li',
                  { class: 'claim' },
                  h(
                    'span',
                    null,
                    h('strong', null, c.v ?? t('r_masked')),
                    c.d && c.d !== c.v ? ` ${c.d}` : '',
                    h(
                      'small',
                      { class: 'note' },
                      [groupName(c.g), c.s && sector(lang, c.s)].filter(Boolean).join(' · '),
                    ),
                  ),
                  h('b', null, day(c.pub)),
                ),
              ),
            )
          : none(),
        weeks('DZ', SE),
      ),
      figure(
        t('g_around'),
        t('g_around_s'),
        bars({ rows: around.map(([name, v]) => ({ name, v })), color: HUE.ransom, val: num }),
        () => ({ head: [t('f_country'), t('l_ransom')], rows: around.map(([a, b]) => [a, b]) }),
      ),
      h(
        'div',
        { class: 'full' },
        box(
          t('g_ips'),
          t('g_ips_s'),
          D.ips.length ? ips.el : none(),
          D.ops.length > 1
            ? h(
                'div',
                null,
                h('h3', null, t('g_ops')),
                bars({ rows: D.ops.map((o) => ({ name: o.name, v: o.n })), color: HUE.attack, val: num }),
              )
            : null,
        ),
      ),
      h(
        'div',
        { class: 'full' },
        box(
          t('g_news'),
          D.news.length ? '' : t('g_nonews'),
          h(
            'ul',
            { class: 'arts' },
            news.map((n) => article(n, show)),
          ),
        ),
      ),
      h(
        'div',
        { class: 'full' },
        box(
          t('g_actors'),
          '',
          D.actors.length
            ? h(
                'ul',
                { class: 'who' },
                D.actors.map((a) =>
                  h(
                    'li',
                    null,
                    h('h3', null, a.name),
                    h(
                      'p',
                      { class: 'note' },
                      a.from ? `${t('a_from')}: ${place(a.from)}` : t('a_unknown'),
                      a.conf !== null ? ` · ${t('a_conf', { n: a.conf })}` : '',
                    ),
                    h('p', { lang: 'en' }, a.what, a.what.length > 255 ? '…' : ''),
                    a.ref ? h('p', { class: 'go' }, out(a.ref, t('k_original'))) : null,
                  ),
                ),
              )
            : none(),
          h('p', { class: 'note' }, t('c_note')),
        ),
      ),
    ),
    h('p', { class: 'more sec' }, h('a', { class: 'btn', href: `${path(lang)}?c=DZ` }, t('c_on'))),
  );
  algeria();
}
