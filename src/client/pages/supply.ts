import { path } from '../../i18n';
import { product, why } from '../desk';
import { bars, columns, figure } from '../lib/charts';
import { load, type Campaigns, type Knowledge, type News, type Summary, type Supply, type Vuln } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts, priTag } from '../lib/events';
import { ago, day, dayShort, HUE, lang, month, num, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';
import { article, show } from './news';

type Pack = Supply['pk'][number];
const SAFE = /^[\w@/.+-]+$/;
export default async function (app: HTMLElement) {
  const [D, S, V, K, C, N] = await Promise.all([
    load<Supply>('supply.json'),
    load<Summary>('summary.json'),
    load<{ vulns: Vuln[] }>('vulns.json'),
    load<Knowledge>('actors.json'),
    load<Campaigns>('campaigns.json'),
    load<{ items: News[] }>('news.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const open = (p: Pack) => {
    history.replaceState(null, '', `#${p[0]}`);
    dialog(
      p[1],
      h('p', { class: 'verdict bad' }, t('su_bad')),
      facts([
        [t('k_id'), h('code', null, p[0])],
        [t('su_eco'), p[2]],
        [t('v_ver'), p[6].length ? `${p[6].join(', ')}${p[4] > p[6].length ? '…' : ''}` : t('su_all')],
        [t('su_by'), p[5].join(', ')],
        [t('v_pubd'), day(p[3])],
      ]),
      h('p', { class: 'note' }, t('su_do')),
      h('p', { class: 'go' }, out(`https://osv.dev/vulnerability/${encodeURIComponent(p[0])}`, 'OSV.dev')),
    );
  };
  let shown: Pack[] = [];
  const list = grow<Pack>(
    (p) =>
      h(
        'tr',
        null,
        h('td', { class: 'cut' }, h('button', { type: 'button', class: 'k mono', on: { click: () => open(p) } }, p[1])),
        h('td', null, p[2]),
        h('td', { class: 'cut mono', 'data-h': t('v_ver') }, p[6].length ? p[6].slice(0, 3).join(', ') : t('su_all')),
        h('td', { class: 'cut' }, p[5].join(', ')),
        h('td', { class: 'r' }, day(p[3])),
      ),
    table([[t('su_pack')], [t('su_eco')], [t('v_ver')], [t('su_by')], [t('r_date'), 'r']]),
    20,
  );
  const f = filters(
    [
      { id: 'q', label: t('su_find'), wide: true },
      {
        id: 'e',
        label: t('su_eco'),
        options: [['', t('allf')], ...D.eco.map(([x]) => [x, x] as [string, string])],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q);
    shown = D.pk.filter((p) => (!v.e || p[2] === v.e) && (!q || fold(`${p[1]} ${p[0]}`).includes(q)));
    f.count(shown.length, D.pk.length);
    list.show(shown);
  }
  const by = new Map(V.vulns.map((v) => [v.c, v])),
    flaws = D.flaws
      .map((c) => by.get(c))
      .filter((v) => !!v)
      .sort((a, b) => a.pr - b.pr),
    who = D.actors.map((id) => K.actors.find((a) => a.id === id)).filter((a) => !!a),
    camps = D.camps.map((id) => C.camps.find((c) => c.id === id)).filter((c) => !!c),
    news = N.items.filter((n) => D.news.includes(n.id));
  const parts = grow<Vuln>(
    (v) =>
      h(
        'tr',
        null,
        h('td', null, h('a', { class: 'k mono', href: `${path(lang, 'vulns')}#${v.c}` }, v.c)),
        h('td', { class: 'cut' }, h('strong', null, product(v)), h('div', { class: 'note' }, why(v))),
        h('td', { 'data-h': t('f_pri') }, priTag(v.pr)),
      ),
    table([['CVE'], [t('su_part')], [t('f_pri')]]),
    12,
  );
  parts.show(flaws);
  app.replaceChildren(
    hero(
      ['phish', num(D.d7), t('su_k1'), t('p_7')],
      ['phish', num(D.d30), t('su_k1'), t('p_30')],
      ['kev', num(flaws.length), t('su_k2')],
      ['apt', num(who.length), t('su_k3')],
    ),
    h('h2', { class: 'sec' }, t('su_packs')),
    h('p', { class: 'note' }, t('su_packs_s')),
    f.el,
    saver('malicious-packages', () => ({
      head: ['id', 'name', 'ecosystem', 'published', 'versions', 'reported_by', 'url'],
      rows: shown.map((p) => [
        p[0],
        SAFE.test(p[1]) ? p[1] : p[1].replace(/[^\w@/.+-]/g, '?'),
        p[2],
        p[3],
        p[6].join(' '),
        p[5].join(' '),
        `https://osv.dev/vulnerability/${p[0]}`,
      ]),
    })),
    list.el,
    h(
      'div',
      { class: 'grid2 sec' },
      figure(
        t('su_daily'),
        t('su_daily_s'),
        columns({
          label: t('su_k1'),
          color: HUE.phish,
          x: D.days,
          y: D.byDay,
          name: (i) => day(D.days[i]),
          tick: (i) => (i % 12 === 5 ? dayShort(D.days[i]) : null),
          val: num,
        }),
        () => ({
          head: [t('r_date'), t('su_k1')],
          rows: D.days.map((d, i) => [day(d), D.byDay[i]] as [string, number]).reverse(),
        }),
      ),
      figure(
        t('su_eco'),
        'OSV.dev',
        bars({ rows: D.eco.map(([name, v]) => ({ name, v })), color: HUE.phish, val: num }),
        () => ({ head: [t('su_eco'), t('su_k1')], rows: D.eco }),
      ),
    ),
    h('h2', { class: 'sec' }, t('su_parts')),
    h('p', { class: 'note' }, t('su_parts_s')),
    parts.el,
    h('h2', { class: 'sec' }, t('su_who')),
    h('p', { class: 'note' }, t('su_who_s')),
    h(
      'p',
      { class: 'chips' },
      who.map((a) => h('a', { href: `${path(lang, 'actors')}#${a.id}` }, a.name)),
      camps.map((c) =>
        h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, `${c.name}${c.from ? `, ${month(c.from, true)}` : ''}`),
      ),
    ),
    ...(news.length
      ? [
          h('h2', { class: 'sec' }, t('news')),
          h(
            'ul',
            { class: 'arts' },
            news.map((n) => article(n, show)),
          ),
        ]
      : []),
    h('p', { class: 'note sec' }, t('su_limit', { n: num(S.kpi.packs7) })),
  );
  draw();
  const p = D.pk.find((x) => `#${x[0]}` === location.hash);
  if (p) open(p);
}
