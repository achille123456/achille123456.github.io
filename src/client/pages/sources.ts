import { load, type Health, type Source } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { streams } from '../scenes';
import { ago, num, t } from '../lib/fmt';
import type { Key } from '../../i18n';
import { hero } from '../lib/table';
const every = (m: number) =>
  m < 60
    ? t('o_min', { n: m })
    : m < 2880
      ? t('o_h', { n: Math.round(m / 60) })
      : t('o_d', { n: Math.round(m / 1440) });
export default async function (app: HTMLElement) {
  const H = await load<Health>('health.json'),
    on = H.sources.filter((x) => x.status !== 'off' && x.status !== 'refused');
  $('#stamp')!.textContent = t('updated', { t: ago(H.at) });
  const why = (x: Source) =>
    x.why ? t(`w_${x.why}` as Key, { k: x.key ?? '' }) : x.err ? `${t('o_err')}: ${x.err}` : '';
  const row = (x: Source) =>
    h(
      'tr',
      null,
      h(
        'td',
        null,
        out(x.home, x.name),
        h(
          'div',
          { class: 'note' },
          [x.kind !== 'none' ? t(`kd_${x.kind}` as Key) : '', x.licence].filter(Boolean).join(' · '),
        ),
      ),
      h(
        'td',
        null,
        h('span', { class: `state ${x.status}` }, t(`o_${x.status}` as Key)),
        why(x) ? h('div', { class: 'note cut' }, why(x)) : null,
      ),
      h('td', { class: 'r', 'data-h': `${t('o_last')}:` }, x.ok ? ago(x.ok) : '–'),
      h('td', { class: 'r', 'data-h': `${t('o_records')}:` }, x.n === null || x.n === undefined ? '–' : num(x.n)),
      h('td', { class: 'r', 'data-h': `${t('o_every')}:` }, x.every ? every(x.every) : '–'),
      h('td', { class: 'r', 'data-h': `${t('o_latency')}:` }, x.ms ? `${(x.ms / 1000).toFixed(1)} s` : '–'),
      h(
        'td',
        { 'data-h': `${t('o_up')}:` },
        x.runs
          ? h(
              'span',
              { class: 'runs', role: 'img', 'aria-label': `${x.up} %` },
              [...x.runs].slice(-30).map((r) => h('i', { class: r === '1' ? '' : 'no' })),
            )
          : '–',
      ),
    );
  const tbl = (l: Source[]) =>
    h(
      'div',
      { class: 'rows' },
      h(
        'div',
        { class: 'scroll' },
        h(
          'table',
          { class: 'tb stack' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              [t('source'), t('o_state'), t('o_last'), t('o_records'), t('o_every'), t('o_latency'), t('o_runs')].map(
                (n, i) => h('th', { scope: 'col', class: i > 1 && i < 6 ? 'r' : '' }, n),
              ),
            ),
          ),
          h('tbody', null, l.map(row)),
        ),
      ),
    );
  app.replaceChildren(
    hero(
      ['kev', `${on.filter((x) => x.status === 'ok').length} / ${on.length}`, t('k8'), t('k8s')],
      ['attack', num(H.stats.indicators), t('kd_ioc')],
      ['attack', num(H.stats.events), t('incidents'), t('p_45')],
    ),
    tbl(on),
    h('h2', { class: 'sec' }, t('o_off')),
    tbl(H.sources.filter((x) => !on.includes(x))),
  );
  streams(H.sources);
}
