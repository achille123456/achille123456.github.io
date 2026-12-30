import { path, sector } from '../../i18n';
import { bars, columns, figure } from '../lib/charts';
import { load, type Campaigns, type Matrix, type Ot, type Summary } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts, groupName } from '../lib/events';
import { ago, day, HUE, lang, month, num, place, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';

type Adv = Ot['adv'][number];
const grade = (n: number | null) =>
  n === null ? null : n >= 9 ? 'critical' : n >= 7 ? 'high' : n >= 4 ? 'medium' : 'low';
const score = (n: number | null) =>
  n === null ? '–' : h('span', { class: `sev ${grade(n)}`, title: t(`s_${grade(n)!}`) }, n.toFixed(1));

export default async function (app: HTMLElement) {
  const [D, S, A, C] = await Promise.all([
    load<Ot>('ot.json'),
    load<Summary>('summary.json'),
    load<Matrix>('attack.json'),
    load<Campaigns>('campaigns.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const open = (a: Adv) => {
    history.replaceState(null, '', `#${a.id}`);
    dialog(
      a.title,
      h('p', { class: 'tags' }, h('span', { class: 'type ot' }, a.id), a.med ? h('span', null, t('ot_med')) : null),
      h('p', { lang: 'en' }, a.sum),
      facts([
        [t('v_vendor'), a.vendor],
        [t('ot_prod'), a.products.join(', ')],
        ['CVSS', a.cvss !== null && score(a.cvss)],
        [t('v_vec'), a.vec && h('code', null, a.vec)],
        ['CVE', a.cves.length > 0 && a.cves.map((c, i) => [i ? ', ' : '', h('span', { class: 'mono' }, c)])],
        [t('v_exploit'), a.ex?.length ? t('ot_ex', { c: a.ex.join(', ') }) : a.quiet ? t('ot_quiet') : t('v_unk')],
        [t('v_patch'), a.fix ? t('v_fixed') : t('ot_nofix')],
        [t('ot_secs'), a.sectors.join(', ')],
        [t('ot_where'), a.where],
        [t('ot_from'), a.from],
        [t('v_pubd'), day(a.at)],
        [t('v_mod'), a.mod && a.mod !== a.at && day(a.mod)],
      ]),
      h('p', { class: 'go' }, out(a.url, t('k_original'))),
    );
  };
  let shown: Adv[] = [];
  const list = grow<Adv>(
    (a) =>
      h(
        'tr',
        { class: a.ex?.length ? 'act' : '' },
        h(
          'td',
          null,
          h('button', { type: 'button', class: 'k mono', on: { click: () => open(a) } }, a.id),
          a.ex?.length ? h('div', { class: 'hot' }, t('v_x_used')) : null,
        ),
        h('td', { class: 'cut' }, h('strong', null, a.title), h('div', { class: 'note' }, a.sectors.join(', '))),
        h('td', { class: 'r', 'data-h': 'CVSS' }, score(a.cvss)),
        h('td', { class: 'r', 'data-h': 'CVE' }, num(a.cves.length)),
        h('td', { class: 'r', 'data-h': t('v_patch') }, a.fix ? h('span', { class: 'yes' }, t('v_fixed')) : '–'),
        h('td', { class: 'r' }, day(a.at)),
      ),
    table([['ID'], [t('v_product')], ['CVSS', 'r'], ['CVE', 'r'], [t('v_patch'), 'r'], [t('r_date'), 'r']]),
    20,
  );
  const f = filters(
    [
      { id: 'q', label: t('ot_find'), wide: true },
      {
        id: 've',
        label: t('v_vendor'),
        options: [['', t('allf')], ...D.vendors.map(([x]) => [x, x] as [string, string])],
      },
      {
        id: 's',
        label: t('ot_secs'),
        options: [['', t('allf')], ...D.sectors.map(([x]) => [x, x] as [string, string])],
      },
      {
        id: 'sev',
        label: t('f_sev'),
        options: [
          ['', t('allf')],
          ...(['critical', 'high', 'medium', 'low'] as const).map((x) => [x, t(`s_${x}`)] as [string, string]),
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q);
    shown = D.adv.filter(
      (a) =>
        (!v.ve || a.vendor === v.ve) &&
        (!v.s || a.sectors.includes(v.s)) &&
        (!v.sev || grade(a.cvss) === v.sev) &&
        (!q || fold(`${a.id} ${a.title} ${a.vendor} ${a.products.join(' ')} ${a.cves.join(' ')}`).includes(q)),
    );
    f.count(shown.length, D.adv.length);
    list.show(shown);
  }
  const tick = (i: number) => (i % 2 ? null : month(D.months[i])),
    camps = C.camps.filter((c) => D.camps.includes(c.id)),
    used = [...A.ics.tech].sort((a, b) => b[4] + b[5] + b[6] - (a[4] + a[5] + a[6])).slice(0, 12);
  app.replaceChildren(
    hero(
      ['ot', num(S.kpi.ics30), t('ot_k1'), t('p_30')],
      ['kev', num(D.adv.filter((a) => a.ex?.length).length), t('ot_k2'), t('ot_k2_s')],
      ['ransom', num(D.claims30), t('ot_k3'), t('r_vs', { n: num(D.claimsPrev) })],
      ['c2', num(camps.length), t('ot_k4'), 'MITRE ATT&CK for ICS'],
    ),
    h('h2', { class: 'sec' }, t('ot_adv')),
    h('p', { class: 'note' }, t('ot_adv_s')),
    f.el,
    saver('industrial-advisories', () => ({
      head: 'id,title,vendor,products,cvss,vector,cves,exploited,patch,sectors,published,modified,url'.split(','),
      rows: shown.map((a) => [
        a.id,
        a.title,
        a.vendor,
        a.products.join(' | '),
        a.cvss,
        a.vec,
        a.cves.join(' '),
        a.ex?.join(' '),
        a.fix ? 'yes' : '',
        a.sectors.join(' | '),
        a.at,
        a.mod,
        a.url,
      ]),
    })),
    list.el,
    h('h2', { class: 'sec' }, t('ot_rw')),
    h('p', { class: 'note' }, t('ot_rw_s')),
    h(
      'div',
      { class: 'grid2' },
      figure(
        t('ot_claims'),
        t('ot_claims_s'),
        columns({
          label: t('ot_claims'),
          color: HUE.ransom,
          x: D.months,
          y: D.claimsBy,
          name: (i) => month(D.months[i], true),
          tick,
          val: num,
        }),
        () => ({
          head: [t('r_date'), t('ot_claims')],
          rows: D.months.map((m, i) => [month(m, true), D.claimsBy[i]] as [string, number]).reverse(),
        }),
      ),
      figure(
        t('ot_months'),
        'CISA ICS',
        columns({
          label: t('ot_months'),
          color: HUE.ot,
          x: D.months,
          y: D.advBy,
          name: (i) => month(D.months[i], true),
          tick,
          val: num,
        }),
        () => ({
          head: [t('r_date'), t('ot_months')],
          rows: D.months.map((m, i) => [month(m, true), D.advBy[i]] as [string, number]).reverse(),
        }),
      ),
      figure(
        t('r_countries'),
        `${t('ot_claims')} · ${t('p_30')}`,
        bars({ rows: D.cc30.slice(0, 10).map(([c, v]) => ({ name: place(c), v })), color: HUE.ransom, val: num }),
        () => ({ head: [t('f_country'), t('p_30')], rows: D.cc30.map(([c, n]) => [place(c), n]) }),
      ),
      figure(
        t('r_groups'),
        `${t('ot_claims')} · ${t('p_30')}`,
        bars({
          rows: D.groups30.map(([g, v]) => ({
            name: h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(g)}` }, groupName(g)),
            v,
          })),
          color: HUE.ransom,
          val: num,
        }),
        () => ({ head: [t('k_group'), t('p_30')], rows: D.groups30.map(([g, n]) => [groupName(g), n]) }),
      ),
    ),
    h('h2', { class: 'sec' }, t('ot_press')),
    h('p', { class: 'note' }, t('ot_press_s')),
    h(
      'ul',
      { class: 'reads two' },
      D.press
        .slice(0, 20)
        .map(([at, title, url, cc, s]) =>
          h(
            'li',
            null,
            out(url, title),
            h('small', null, [day(at), cc && place(cc), sector(lang, s)].filter(Boolean).join(' · ')),
          ),
        ),
    ),
    h('h2', { class: 'sec' }, t('ot_camps')),
    h('p', { class: 'note' }, t('ot_camps_s')),
    h(
      'ul',
      { class: 'cards' },
      camps.map((c) =>
        h(
          'li',
          null,
          h('h3', null, h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, c.name)),
          h(
            'p',
            { class: 'note' },
            [c.from && month(c.from, true), c.to && c.to !== c.from && month(c.to, true)].filter(Boolean).join(' – '),
          ),
          h('p', { lang: 'en' }, c.what),
        ),
      ),
    ),
    h('h2', { class: 'sec' }, t('ot_tech')),
    h('p', { class: 'note' }, t('ot_tech_s')),
    h(
      'p',
      { class: 'chips' },
      used.map((x) =>
        h('a', { href: `${path(lang, 'matrix')}#${x[0]}` }, h('span', { class: 'mono' }, x[0]), ` ${x[1]}`),
      ),
    ),
  );
  draw();
  const from = () => {
    const a = D.adv.find((x) => `#${x.id}` === location.hash);
    if (a) open(a);
  };
  from();
  addEventListener('hashchange', from);
}
