/** From publication to patch: only dates that a source gives. A step without a date says so. */
import { path } from '../../i18n';
import { product, why } from '../desk';
import { bars, columns, figure } from '../lib/charts';
import { load, type News, type Vuln } from '../lib/data';
import { $, h } from '../lib/dom';
import { dialog, facts, priTag } from '../lib/events';
import { ago, day, HUE, lang, month, num, pct, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { follow } from '../lib/shelf';
import { filters, fold, grow, hero, table } from '../lib/table';
import { words } from '../lib/words';
import { article, show } from './news';

const w = words({
  k1: [
    'Known as exploited on the day of publication, or before',
    'Connues comme exploitées le jour de la publication, ou avant',
  ],
  k2: ['within seven days', 'dans les sept jours'],
  k3: ['With a public exploit', 'Avec un exploit public'],
  k4: ['With a patch listed', 'Avec un correctif référencé'],
  year: ['since 1 January {y}', 'depuis le 1er janvier {y}'],
  of: ['{p} of the flaws known as exploited', '{p} des failles connues comme exploitées'],
  read: [
    'The delay goes from the publication of the flaw to the day CISA lists it as exploited. The first attack may be older: nobody publishes that date.',
    'Le délai va de la publication de la faille au jour où la CISA la déclare exploitée. La première attaque peut être plus ancienne : personne ne publie cette date.',
  ],
  mon: [
    'Exploited on publication day or before, month by month',
    'Exploitées dès la publication ou avant, mois par mois',
  ],
  mon_s: ['By month of publication, 24 months', 'Par mois de publication, 24 mois'],
  wait: [
    'How long before a flaw is known as exploited',
    'Combien de temps avant qu’une faille soit connue comme exploitée',
  ],
  wait_s: ['All the flaws of the CISA list', 'Toutes les failles de la liste de la CISA'],
  b0: ['Same day or before', 'Le jour même ou avant'],
  b1: ['1 to 7 days', '1 à 7 jours'],
  b2: ['8 to 30 days', '8 à 30 jours'],
  b3: ['31 days to a year', '31 jours à un an'],
  b4: ['More than a year', 'Plus d’un an'],
  who: ['Vendors most often affected', 'Éditeurs les plus touchés'],
  who_s: [
    'Flaws known as exploited within seven days of publication',
    'Failles connues comme exploitées dans les sept jours suivant leur publication',
  ],
  list: ['The flaws, latest first', 'Les failles, les plus récentes d’abord'],
  find: ['Flaw, vendor or product', 'Faille, éditeur ou produit'],
  delay: ['Delay', 'Délai'],
  any: ['Any delay', 'Tous les délais'],
  z: ['Same day or before', 'Le jour même ou avant'],
  week: ['Within seven days', 'Dans les sept jours'],
  mth: ['Within thirty days', 'Dans les trente jours'],
  exp: ['Exploit', 'Exploit'],
  expY: ['Public exploit known', 'Exploit public connu'],
  expN: ['None listed', 'Aucun référencé'],
  same: ['same day', 'le jour même'],
  bef: ['{n} d before', '{n} j avant'],
  aft: ['{n} d after', '{n} j après'],
  s1: ['Discovery', 'Découverte'],
  s2: ['Disclosure', 'Divulgation'],
  s3: ['Exploitation', 'Exploitation'],
  s4: ['Patch', 'Correctif'],
  s5: ['Adoption', 'Adoption'],
  s1n: ['No source gives the day it was found.', 'Aucune source ne donne le jour de la découverte.'],
  s2n: ['Published in the NVD.', 'Publiée dans la NVD.'],
  s3n: [
    'Listed by CISA as exploited. The first attack may be older.',
    'Déclarée exploitée par la CISA. La première attaque peut être plus ancienne.',
  ],
  s4y: [
    'A patch or a vendor notice is referenced; its date is not published in a reusable form.',
    'Un correctif ou un avis de l’éditeur est référencé ; sa date n’est pas publiée sous une forme réutilisable.',
  ],
  s4n: [
    'No patch is referenced in the data read. Check with the vendor.',
    'Aucun correctif n’est référencé dans les données lues. Vérifiez auprès de l’éditeur.',
  ],
  s5n: [
    'Not measured: nobody publishes how many systems are patched.',
    'Non mesurée : personne ne publie combien de systèmes sont corrigés.',
  ],
  s5d: ['United States agencies had to act by {d}.', 'Les agences américaines devaient agir avant le {d}.'],
  unk: ['Date unknown', 'Date inconnue'],
  und: ['Undated', 'Sans date'],
  steps: ['The five steps', 'Les cinq étapes'],
  sheet: ['Full sheet of the flaw', 'Fiche complète de la faille'],
  news: ['In the news', 'Dans l’actualité'],
  news_s: [
    'Articles naming a flaw of this page, or a zero-day',
    'Articles citant une faille de cette page, ou un zero-day',
  ],
});
type Row = { v: Vuln; pub: string; hit: string; gap: number };
const DAY = 864e5;
export default async function (app: HTMLElement) {
  const [V, N] = await Promise.all([
    load<{ at: string; vulns: Vuln[] }>('vulns.json'),
    load<{ items: News[] }>('news.json').catch(() => ({ items: [] as News[] })),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(V.at) });
  const all: Row[] = V.vulns
      .filter((v) => v.k && v.a && v.pub)
      .map((v) => ({
        v,
        pub: v.pub!.slice(0, 10),
        hit: v.a!.slice(0, 10),
        gap: Math.round((Date.parse(v.a!.slice(0, 10)) - Date.parse(v.pub!.slice(0, 10))) / DAY),
      }))
      .sort((a, b) => (a.pub < b.pub ? 1 : a.pub > b.pub ? -1 : a.gap - b.gap)),
    zero = all.filter((r) => r.gap <= 0),
    week = all.filter((r) => r.gap <= 7),
    year = V.at.slice(0, 4),
    open = (v: Vuln) => !!(v.x?.m?.length || v.x?.e?.length || v.x?.p),
    gapOf = (n: number) => (n === 0 ? w('same') : w(n < 0 ? 'bef' : 'aft', { n: num(Math.abs(n)) }));
  const sheet = (r: Row) => {
    const { v } = r;
    history.replaceState(null, '', `#${v.c}`);
    const step = (k: 's1' | 's2' | 's3' | 's4' | 's5', date: string, note: string, on: boolean) =>
      h('li', { class: on ? 'on' : '' }, h('b', null, w(k)), h('time', null, date), h('p', null, note));
    dialog(
      `${v.c} · ${product(v)}`,
      h('p', null, v.w),
      h('h3', null, w('steps')),
      h(
        'ol',
        { class: 'steps5' },
        step('s1', w('unk'), w('s1n'), false),
        step('s2', day(r.pub), w('s2n'), true),
        step('s3', day(r.hit), w('s3n'), true),
        step('s4', w('und'), w(v.fx ? 's4y' : 's4n'), !!v.fx),
        step('s5', w('unk'), `${w('s5n')}${v.d ? ` ${w('s5d', { d: day(v.d) })}` : ''}`, false),
      ),
      facts([
        [w('delay'), gapOf(r.gap)],
        [w('exp'), w(open(v) ? 'expY' : 'expN')],
        [t('f_pri'), priTag(v.pr)],
      ]),
      h('p', { class: 'go' }, h('a', { href: `${path(lang, 'vulns')}#${v.c}` }, w('sheet')), follow('cve', v.c, v.c)),
    );
  };
  let shown: Row[] = [];
  const list = grow<Row>(
    (r) =>
      h(
        'tr',
        null,
        h('td', null, h('button', { type: 'button', class: 'k mono', on: { click: () => sheet(r) } }, r.v.c)),
        h('td', { class: 'cut' }, h('strong', null, product(r.v)), h('div', { class: 'note' }, why(r.v))),
        h('td', { 'data-h': w('s2') }, day(r.pub)),
        h(
          'td',
          { 'data-h': w('delay') },
          h('span', { class: r.gap <= 0 ? 'sev critical' : r.gap <= 7 ? 'sev high' : '' }, gapOf(r.gap)),
        ),
        h('td', { 'data-h': w('exp') }, w(open(r.v) ? 'expY' : 'expN')),
        h('td', { 'data-h': t('f_pri') }, priTag(r.v.pr)),
      ),
    table([['CVE'], [t('su_part')], [w('s2')], [w('delay')], [w('exp')], [t('f_pri')]]),
    25,
  );
  const f = filters(
    [
      { id: 'q', label: w('find'), wide: true },
      {
        id: 'd',
        label: w('delay'),
        value: '7',
        options: [
          ['', w('any')],
          ['0', w('z')],
          ['7', w('week')],
          ['30', w('mth')],
        ],
      },
      {
        id: 'x',
        label: w('exp'),
        options: [
          ['', t('allf')],
          ['1', w('expY')],
          ['0', w('expN')],
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q);
    shown = all.filter(
      (r) =>
        (v.d === '' || r.gap <= +v.d) &&
        (!v.x || open(r.v) === (v.x === '1')) &&
        (!q || fold(`${r.v.c} ${r.v.ve} ${r.v.p} ${r.v.n ?? ''}`).includes(q)),
    );
    f.count(shown.length, all.length);
    list.show(shown);
  }
  const months: string[] = [],
    d = new Date(`${V.at.slice(0, 7)}-15T00:00:00Z`);
  for (let i = 0; i < 24; i++, d.setUTCMonth(d.getUTCMonth() - 1)) months.unshift(d.toISOString().slice(0, 7));
  const perMonth = months.map((m) => zero.filter((r) => r.pub.startsWith(m)).length),
    parts = [
      [w('b0'), zero.length],
      [w('b1'), all.filter((r) => r.gap > 0 && r.gap <= 7).length],
      [w('b2'), all.filter((r) => r.gap > 7 && r.gap <= 30).length],
      [w('b3'), all.filter((r) => r.gap > 30 && r.gap <= 365).length],
      [w('b4'), all.filter((r) => r.gap > 365).length],
    ] as [string, number][],
    vendor = new Map<string, number>();
  for (const r of week) vendor.set(r.v.ve, (vendor.get(r.v.ve) ?? 0) + 1);
  const top = [...vendor].sort((a, b) => b[1] - a[1]).slice(0, 12),
    here = new Set(week.slice(0, 150).map((r) => r.v.c)),
    news = N.items
      .filter((n) => !n.off && (n.cves?.some((c) => here.has(c)) || /zero[- ]?day|0-day|jour zéro/i.test(n.title)))
      .slice(0, 12),
    part = (n: number) => w('of', { p: pct(n / (all.length || 1)) });
  app.replaceChildren(
    hero(
      ['grave', num(zero.filter((r) => r.pub.startsWith(year)).length), w('k1'), w('year', { y: year })],
      ['kev', num(week.filter((r) => r.pub.startsWith(year)).length), w('k2'), w('year', { y: year })],
      ['ransom', num(all.filter((r) => open(r.v)).length), w('k3'), part(all.filter((r) => open(r.v)).length)],
      ['apt', num(all.filter((r) => r.v.fx).length), w('k4'), part(all.filter((r) => r.v.fx).length)],
    ),
    h('p', { class: 'note' }, w('read')),
    h('h2', { class: 'sec' }, w('list')),
    f.el,
    saver('zero-days', () => ({
      head: [
        'cve',
        'vendor',
        'product',
        'published',
        'listed_as_exploited',
        'delay_days',
        'public_exploit',
        'patch_listed',
        'priority',
      ],
      rows: shown.map((r) => [r.v.c, r.v.ve, r.v.p, r.pub, r.hit, r.gap, open(r.v) ? 1 : 0, r.v.fx ? 1 : 0, r.v.pr]),
    })),
    list.el,
    h(
      'div',
      { class: 'grid2 sec' },
      figure(
        w('mon'),
        w('mon_s'),
        columns({
          label: w('k1'),
          color: HUE.ransom,
          x: months,
          y: perMonth,
          name: (i) => month(months[i], true),
          tick: (i) => (i % 4 === 3 ? month(months[i]) : null),
          val: num,
        }),
        () => ({
          head: [t('r_date'), w('z')],
          rows: months.map((m, i) => [month(m, true), perMonth[i]] as [string, number]).reverse(),
        }),
      ),
      figure(
        w('wait'),
        w('wait_s'),
        bars({ rows: parts.map(([name, v]) => ({ name, v })), color: HUE.ransom, val: num }),
        () => ({
          head: [w('delay'), 'CVE'],
          rows: parts,
        }),
      ),
    ),
    figure(
      w('who'),
      w('who_s'),
      bars({
        rows: top.map(([name, v]) => ({ name, v, key: name })),
        color: HUE.ransom,
        val: num,
        pick: (k) => (f.set('q', k), f.el.scrollIntoView({ block: 'start' })),
      }),
      () => ({ head: [w('who'), 'CVE'], rows: top }),
    ),
    ...(news.length
      ? [
          h('h2', { class: 'sec' }, w('news')),
          h('p', { class: 'note' }, w('news_s')),
          h(
            'ul',
            { class: 'arts' },
            news.map((n) => article(n, show)),
          ),
        ]
      : []),
  );
  draw();
  const r = all.find((x) => `#${x.v.c}` === location.hash);
  if (r) sheet(r);
}
