import { sector } from '../../i18n';
import { bars, columns, figure, heat } from '../lib/charts';
import { load, type Infra, type Knowledge, type Ransom, type Series, type Summary } from '../lib/data';
import { $, h } from '../lib/dom';
import { groupName } from '../lib/events';
import { year } from '../scenes';
import { ago, day, dayShort, HUE, lang, month, num, place, SOURCE, t } from '../lib/fmt';
export default async function (app: HTMLElement) {
  const [S, R, D, I, K] = await Promise.all([
    load<Summary>('summary.json'),
    load<Ransom>('ransomware.json'),
    load<Series>('series.json'),
    load<Infra>('infra.json'),
    load<Knowledge>('actors.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(S.at) });
  const tick = (i: number) => (i % 45 === 10 ? dayShort(D.days[i]) : null),
    one = (label: string, y: number[], color: string) =>
      h(
        'div',
        null,
        h('h3', null, h('i', { style: { '--c': color } }), label),
        columns({ label, color, x: D.days, y, height: 130, name: (i) => day(D.days[i]), tick, val: num }),
      );
  const geo = R.cc365
    .slice(0, 15)
    .map(([c]) => ({
      name: place(c),
      v: R.months.map((m) => Object.entries(D.geo).reduce((a, [d, x]) => a + (d.startsWith(m) ? (x[c] ?? 0) : 0), 0)),
    }));
  const g10 = [...R.groups]
      .sort((a, b) => b.n - a.n)
      .slice(0, 10)
      .map((g) => ({ name: groupName(g.g), v: g.m })),
    heads = R.months.map((m) => month(m)),
    hue = '229 72 77';
  const matrix = (rows: { name: string; v: number[] }[], label: string) =>
    heat({ rows, cols: heads, colName: (i) => month(R.months[i], true), rgb: hue, label, val: num });
  const mt = (rows: { name: string; v: number[] }[]) => () => ({
    head: ['', ...heads],
    rows: rows.map((r) => [r.name, ...r.v]),
  });
  const att = Object.entries(D.attack)
      .sort()
      .map(([d, m]) => [d, Object.values(m).reduce((a, b) => a + b, 0)] as const),
    sv = Object.entries(S.kpi.services)
      .filter((x) => x[1])
      .sort((a, b) => b[1] - a[1]),
    tech = [...K.tech].sort((a, b) => b[3] - a[3]).slice(0, 12);
  app.replaceChildren(
    h(
      'div',
      { class: 'grid2' },
      h(
        'div',
        { class: 'full' },
        figure(
          t('n_daily'),
          t('n_daily_s'),
          h(
            'div',
            { class: 'multi' },
            one(t('n_ransom'), D.ransom, HUE.ransom),
            one(t('n_press'), D.press, HUE.incident),
            one(t('n_kev'), D.kev, HUE.kev),
          ),
          () => ({
            head: [t('r_date'), t('n_ransom'), t('n_press'), t('n_kev')],
            rows: D.days.map((d, i) => [day(d), D.ransom[i], D.press[i], D.kev[i]] as (string | number)[]).reverse(),
          }),
        ),
      ),
      h('div', { class: 'full' }, figure(t('n_geo'), 'ransomware.live', matrix(geo, t('n_geo')), mt(geo))),
      h('div', { class: 'full' }, figure(t('n_groups'), 'ransomware.live', matrix(g10, t('n_groups')), mt(g10))),
      figure(
        t('n_sector'),
        'ransomware.live',
        bars({
          rows: R.sec365.slice(0, 14).map(([x, v]) => ({ name: sector(lang, x), v })),
          color: HUE.ransom,
          val: num,
        }),
        () => ({ head: [t('k_sector'), t('p_365')], rows: R.sec365.map(([x, v]) => [sector(lang, x), v]) }),
      ),
      figure(
        t('n_service'),
        t('n_service_s'),
        bars({ rows: sv.map(([name, v]) => ({ name, v })), color: HUE.attack, val: num }),
        () => ({ head: ['', 'IP'], rows: sv }),
      ),
      figure(
        t('n_ports'),
        t('n_ports_s'),
        bars({
          rows: S.ports.slice(0, 14).map((p) => ({ name: String(p.port), v: p.n })),
          color: HUE.attack,
          val: num,
        }),
        () => ({ head: ['Port', t('o_records')], rows: S.ports.map((p) => [String(p.port), p.n]) }),
      ),
      figure(
        t('n_tech'),
        'MITRE ATT&CK',
        bars({ rows: tech.map((x) => ({ name: `${x[0]} ${x[1]}`, v: x[3] })), color: HUE.c2, val: num }),
        () => ({ head: ['ATT&CK', t('r_groups')], rows: tech.map((x) => [`${x[0]} ${x[1]}`, x[3]]) }),
      ),
      figure(
        t('n_attack'),
        t('n_attack_s'),
        columns({
          label: t('n_attack'),
          color: HUE.attack,
          x: att.map((a) => a[0]),
          y: att.map((a) => a[1]),
          name: (i) => day(att[i][0]),
          tick: (i) => (i % Math.max(1, Math.ceil(att.length / 6)) === 0 ? dayShort(att[i][0]) : null),
          val: num,
          height: 220,
        }),
        () => ({ head: [t('r_date'), 'IP'], rows: att.map(([d, n]) => [day(d), n]).reverse() }),
      ),
      figure(
        t('n_overlap'),
        t('n_overlap_s'),
        bars({
          rows: I.overlap.slice(0, 10).map(([a, b, v]) => ({ name: `${SOURCE[a]} + ${SOURCE[b]}`, v })),
          color: HUE.c2,
          val: num,
        }),
        () => ({
          head: [t('sources'), t('kd_ioc')],
          rows: I.overlap.map(([a, b, v]) => [`${SOURCE[a]} + ${SOURCE[b]}`, v]),
        }),
      ),
    ),
  );
  void year(D);
}
