/** The four panels under the map: trends, sectors, groups, reports. */
import { path, sector } from '../i18n';
import { bars, lines, ring } from './lib/charts';
import type { Period, Ransom, Summary } from './lib/data';
import { $, fill, h, s } from './lib/dom';
import { groupName } from './lib/events';
import { day, dayShort, lang, month, num, pct, t } from './lib/fmt';

const RED = '#ff4f5a',
  BLUE = '#12a968',
  ORANGE = '#f0862a',
  SHARE = ['#1fae6b', '#8b5cf6', '#bd8f17', '#e5484d'],
  REST = '#406a51';

export function board(S: Summary, R: Ransom, reports: Period[]) {
  const P = S.pulse;
  if (P) {
    const series = [
      { name: t('b_claims'), color: RED, y: P.claims },
      { name: t('b_kev'), color: BLUE, y: P.kev },
      { name: t('b_inc'), color: ORANGE, y: P.inc, dash: true },
    ];
    fill(
      $('#trend')!,
      h(
        'ul',
        { class: 'key' },
        series.map((q) => h('li', { class: q.dash ? 'dash' : '', style: { '--c': q.color } }, h('i'), q.name)),
      ),
      lines({
        label: `${t('b_trend')}. ${series.map((q) => q.name).join(', ')}`,
        x: P.days,
        series,
        name: (i) => day(P.days[i]),
        tick: (i) => dayShort(P.days[i]),
        val: num,
        height: 158,
      }),
    );
  }
  const all = S.kpi.claims30,
    four = S.sectors30.slice(0, 4);
  if (four.length && all)
    fill(
      $('#sectors')!,
      ring({
        label: `${t('b_sec')}. ${t('b_sec_s')}`,
        rows: [
          ...four.map(([k, v], i) => ({ name: sector(lang, k), v, color: SHARE[i] })),
          { name: t('b_sec_o'), v: all - four.reduce((n, x) => n + x[1], 0), color: REST },
        ],
        pct,
        val: num,
      }),
    );
  const five = R.groups.slice(0, 5),
    sum = R.groups.reduce((n, g) => n + g.n30, 0) || 1,
    left = R.groups.filter((g) => g.n30).length - five.length;
  fill(
    $('#groups')!,
    bars({
      color: RED,
      val: (v) => pct(v / sum, 1),
      rows: [
        ...five.map((g) => ({
          name: h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(g.g)}` }, groupName(g.g)),
          v: g.n30,
        })),
      ],
    }),
    left > 0
      ? h(
          'p',
          { class: 'note' },
          h('span', null, t('b_grp_o', { n: num(left) })),
          h('span', null, pct(1 - five.reduce((n, g) => n + g.n30, 0) / sum, 1)),
        )
      : null,
  );
  const done = reports.filter((r) => !r.open);
  fill(
    $('#papers')!,
    h(
      'ul',
      { class: 'docs' },
      [...done.filter((r) => r.w).slice(0, 2), ...done.filter((r) => !r.w).slice(0, 1)].map((r) =>
        h(
          'li',
          null,
          h(
            'a',
            { href: `${path(lang, 'reports')}#${r.k}` },
            s('svg', { viewBox: '0 0 24 30', 'aria-hidden': 'true' }, [
              s('path', { d: 'M3 0h13l8 8v19a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z' }),
              s('path', { class: 'fold', d: 'M16 0v8h8z' }),
              s('text', { x: 12, y: 21, 'text-anchor': 'middle' }, 'PDF'),
            ]),
            h(
              'span',
              null,
              h('b', null, r.w ? t('rp_week', { n: Number(r.k.slice(-2)) }) : month(r.k, true)),
              h('small', null, `${t('rp_from', { a: dayShort(r.from), b: day(r.to) })} · ${t('b_rep_f')}`),
            ),
          ),
        ),
      ),
    ),
  );
}
