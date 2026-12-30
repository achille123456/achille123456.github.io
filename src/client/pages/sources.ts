import { load, type Health, type Source } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { streams } from '../scenes';
import { ago, num, t } from '../lib/fmt';
import { stateOf, STATES } from '../../../pipeline/state.mjs';
import { saver } from '../lib/save';
import { filters, fold } from '../lib/table';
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
    // The state is worked out again here: a page left open, or a job that stopped, must not keep saying that all is well.
    live = (x: Source) => stateOf(x),
    on = H.sources.filter((x) => !['key', 'out'].includes(live(x)));
  $('#stamp')!.textContent = t('updated', { t: ago(H.at) });
  const why = (x: Source) => (x.why ? t(`w_${x.why}` as Key, { k: x.key ?? '' }) : '');
  const access = (x: Source) => (x.key ? t('o_a_key') : x.api ? t('o_a_acc') : live(x) === 'out' ? '–' : t('o_a_free'));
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
          [x.kind !== 'none' ? t(`kd_${x.kind}` as Key) : '', x.licence, x.quota].filter(Boolean).join(' · '),
        ),
      ),
      h(
        'td',
        null,
        h('span', { class: `state s-${live(x)}` }, t(`o_${live(x)}`)),
        why(x) ? h('div', { class: 'note cut' }, why(x)) : null,
      ),
      h('td', null, access(x)),
      h('td', { class: 'r', 'data-h': `${t('o_last')}:` }, x.ok ? ago(x.ok) : '–'),
      h(
        'td',
        { class: 'cut', 'data-h': `${t('o_err')}:` },
        x.err ? h('span', null, x.err, x.tried ? h('div', { class: 'note' }, ago(x.tried)) : null) : '–',
      ),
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
              [
                t('source'),
                t('o_state'),
                t('o_access'),
                t('o_last'),
                t('o_err'),
                t('o_records'),
                t('o_every'),
                t('o_latency'),
                t('o_runs'),
              ].map((n, i) => h('th', { scope: 'col', class: i === 3 || (i > 4 && i < 8) ? 'r' : '' }, n)),
            ),
          ),
          h('tbody', null, l.map(row)),
        ),
      ),
    );
  const list = h('div', null);
  const f = filters(
    [
      { id: 'q', label: t('f_search'), wide: true },
      {
        id: 's',
        label: t('o_state'),
        options: [['', t('allf')], ...STATES.map((x) => [x, t(`o_${x}`)] as [string, string])],
      },
      {
        id: 'k',
        label: t('f_type'),
        options: [
          ['', t('allf')],
          ...[...new Set(H.sources.map((x) => x.kind))]
            .filter((x) => x !== 'none')
            .map((x) => [x, t(`kd_${x}` as Key)] as [string, string]),
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q),
      l = H.sources.filter(
        (x) => (!v.s || live(x) === v.s) && (!v.k || x.kind === v.k) && (!q || fold(`${x.name} ${x.id}`).includes(q)),
      ),
      off = l.filter((x) => !on.includes(x));
    f.count(l.length, H.sources.length);
    list.replaceChildren(
      ...(l.length > off.length ? [tbl(l.filter((x) => on.includes(x)))] : []),
      ...(off.length ? [h('h2', { class: 'sec' }, t('o_off')), h('p', { class: 'note' }, t('o_off_s')), tbl(off)] : []),
    );
  }
  const n = (s: (typeof STATES)[number]) => H.sources.filter((x) => live(x) === s).length;
  app.replaceChildren(
    hero(
      ['attack', `${n('on') + n('link')} / ${on.length}`, t('k8'), t('k8s')],
      ['attack', num(H.stats.indicators), t('kd_ioc')],
      ['attack', num(H.stats.events), t('incidents'), t('p_45')],
    ),
    h(
      'ul',
      { class: 'states' },
      STATES.map((s) =>
        h(
          'li',
          { class: `s-${s}` },
          h(
            'button',
            { type: 'button', on: { click: () => f.set('s', s) } },
            h('b', null, num(n(s))),
            h('span', null, t(`o_${s}`)),
            h('small', null, t(`o_${s}_i`)),
          ),
        ),
      ),
    ),
    f.el,
    saver('sources', () => ({
      head: [
        'id',
        'name',
        'state',
        'kind',
        'licence',
        'key',
        'every_minutes',
        'last_success',
        'last_try',
        'last_error',
        'records',
        'success_rate',
        'home',
      ],
      rows: H.sources.map((x) => [
        x.id,
        x.name,
        live(x),
        x.kind,
        x.licence,
        x.key,
        x.every,
        x.ok,
        x.tried,
        x.err,
        x.n,
        x.up,
        x.home,
      ]),
    })),
    list,
  );
  draw();
  streams(H.sources);
}
