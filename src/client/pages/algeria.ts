import { path } from '../../i18n';
import { bars, figure } from '../lib/charts';
import { load, type Dz, type News, type Summary } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { meter } from '../lib/events';
import { colon, ago, defang, HUE, lang, num, place, t } from '../lib/fmt';
import { grow, hero, table } from '../lib/table';
import { algeria } from '../scenes';
import { bodies, guide, laws, noteOf } from './algeria-help';
import { article, show } from './news';
export default async function (app: HTMLElement) {
  const [D, S, N] = await Promise.all([
    load<Dz>('dz.json'),
    load<Summary>('summary.json'),
    load<{ items: News[] }>('news.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const p = S.countries.DZ ?? {},
    none = () => h('p', { class: 'empty' }, t('g_none'));
  const box = (title: string, sub: string, ...x: (Node | null | false)[]) =>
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
    around = D.around.map(([c, n, , , ever]) => [place(c), n, ever ?? n] as const).sort((a, b) => b[1] - a[1]);
  app.replaceChildren(
    hero(
      ['attack', num(D.total), t('g_ips')],
      ['c2', num(p.c2 ?? 0), t('l_c2')],
      ['apt', num(p.apt ?? 0), t('g_actors')],
    ),
    h(
      'div',
      { class: 'grid2' },
      h(
        'div',
        { class: 'full' },
        figure(
          t('g_around'),
          t('g_around_s'),
          bars({
            rows: around.map(([name, v, ever]) => ({
              name,
              v,
              note: t('g_all', { n: num(ever) }),
            })),
            color: HUE.ransom,
            val: num,
          }),
          () => ({
            head: [t('f_country'), t('p_365'), t('g_ever')],
            rows: around.map(([a, b, c]) => [a, b, c]),
          }),
        ),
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
      h('div', { class: 'full', id: 'help' }, guide(box)),
      h('div', { class: 'full' }, bodies(box)),
      h('div', { class: 'full' }, laws(box)),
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
                      a.from ? `${t('a_from')}${colon} ${place(a.from)}` : t('a_unknown'),
                      a.conf !== null ? ` · ${t('a_conf', { n: a.conf })}` : '',
                    ),
                    noteOf(a.name)
                      ? h('p', null, noteOf(a.name))
                      : h('p', { lang: 'en' }, a.what, a.what.length > 255 ? '…' : ''),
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
