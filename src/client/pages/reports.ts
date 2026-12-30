import { path, sector } from '../../i18n';
import { bars, figure } from '../lib/charts';
import { load, type Knowledge, type Period as Report } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { groupName } from '../lib/events';
import { ago, day, dayShort, HUE, lang, month, num, pct, place, t } from '../lib/fmt';
import { pulse } from '../scenes';
import { composer } from './compose';
import { saver } from '../lib/save';
const title = (r: Report) => (r.w ? t('rp_week', { n: Number(r.k.slice(-2)) }) : month(r.k, true));
const span = (r: Report) => t('rp_from', { a: dayShort(r.from), b: day(r.to) });
const delta = ([n, p]: [number, number]) =>
  !p || Math.abs(n / p - 1) < 0.02 ? t('rp_same') : t(n > p ? 'rp_up' : 'rp_down', { p: pct(Math.abs(n / p - 1)) });
export default async function (app: HTMLElement) {
  const [{ at, list }, K] = await Promise.all([
      load<{ at: string; list: Report[] }>('reports.json'),
      load<Knowledge>('actors.json'),
    ]),
    tech = new Map(K.tech.map((x) => [x[0], x[1]]));
  $('#stamp')!.textContent = t('updated', { t: ago(at) });
  const page = h('article', { class: 'card report', 'aria-live': 'polite' }),
    pick = h('div', { class: 'pick' });
  const tile = (c: string, [n, p]: [number, number], label: string) =>
    h(
      'div',
      { class: c },
      h('span', null, label),
      h('b', null, num(n)),
      h('small', null, `${n > p ? '▲' : n < p ? '▼' : '='} ${t('n_vs', { n: num(p) })}`),
    );
  const versus = (rows: [string, number, number][], color: string, head: string) =>
    figure(
      head,
      '',
      bars({
        rows: rows.map(([name, v, p]) => ({ name, v, note: `${t('rp_prev')} ${num(p)}` })),
        color,
        val: num,
      }),
      () => ({ head: [head, title(now), t('rp_prev')], rows }),
    );
  let now = list[0];
  function show(r: Report, push = true) {
    now = r;
    if (push) history.replaceState(null, '', `#${r.k}`);
    pick.querySelectorAll('[aria-current]').forEach((x) => x.removeAttribute('aria-current'));
    pick.querySelector(`[data-id="${r.k}"]`)?.setAttribute('aria-current', 'true');
    const g = r.groups[0],
      c = r.cc[0],
      s = r.sec.find((x) => x[0]);
    fill(
      page,
      h(
        'header',
        null,
        h(
          'div',
          null,
          h('h2', null, title(r)),
          h('p', { class: 'note' }, span(r), r.open ? ` · ${t('rp_open')}. ${t('rp_open_s')}` : ''),
        ),
        h('button', { type: 'button', class: 'btn', on: { click: () => print() } }, t('rp_print')),
      ),
      h(
        'div',
        { class: 'hero' },
        tile('ransom', r.claims, t('rp_claims')),
        tile('incident', r.press, t('rp_press')),
        tile('kev', r.kev, t('rp_kev')),
      ),
      h(
        'div',
        { class: 'sum' },
        g
          ? h('p', null, t('rp_s1', { n: num(r.claims[0]), d: delta(r.claims), g: groupName(g[0]), m: num(g[1]) }))
          : h('p', null, t('rp_none')),
        c && s ? h('p', null, t('rp_s2', { c: place(c[0]), n: num(c[1]), s: sector(lang, s[0]), m: num(s[1]) })) : null,
        h('p', null, t('rp_s3', { n: num(r.kev[0]), m: num(r.kev[1]) })),
        r.busy ? h('p', null, t('rp_busy', { d: day(r.busy[0]), n: num(r.busy[1]) })) : null,
      ),
      r.groups.length
        ? h(
            'div',
            { class: 'grid2' },
            versus(
              r.groups.slice(0, 8).map(([a, b, d]) => [groupName(a), b, d]),
              HUE.ransom,
              t('rp_groups'),
            ),
            versus(
              r.cc.slice(0, 8).map(([a, b, d]) => [place(a), b, d]),
              HUE.ransom,
              t('r_countries'),
            ),
            versus(
              r.sec.slice(0, 8).map(([a, b, d]) => [sector(lang, a), b, d]),
              HUE.ransom,
              t('r_sectors'),
            ),
            r.tech.length
              ? figure(
                  t('rp_tech'),
                  t('rp_tech_s'),
                  bars({
                    rows: r.tech.slice(0, 8).map(([x, v]) => ({ name: `${x} ${tech.get(x) ?? ''}`, v })),
                    color: HUE.c2,
                    val: num,
                  }),
                  () => ({
                    head: ['ATT&CK', t('r_groups')],
                    rows: r.tech.map(([x, n]) => [`${x} ${tech.get(x) ?? ''}`, n]),
                  }),
                )
              : null,
          )
        : null,
      r.fresh.length
        ? h(
            'section',
            null,
            h('h3', null, t('rp_new')),
            h(
              'p',
              { class: 'chips' },
              r.fresh.map((x) => h('span', null, groupName(x))),
            ),
          )
        : null,
      r.flaws.length
        ? h(
            'section',
            null,
            h('h3', null, t('rp_flaws')),
            h(
              'ul',
              { class: 'rank' },
              r.flaws.map(([x, p, e]) =>
                h(
                  'li',
                  null,
                  h('span', null, h('a', { href: `${path(lang, 'vulns')}#${x}` }, x), ` ${p}`),
                  h('b', null, e === null ? '–' : `EPSS ${pct(e)}`),
                ),
              ),
            ),
          )
        : null,
      r.told.length
        ? h(
            'section',
            null,
            h('h3', null, t('rp_told')),
            h(
              'ul',
              { class: 'rank' },
              r.told.map(([d, x, u, k]) =>
                h('li', null, h('span', null, out(u, x), k ? ` · ${place(k)}` : ''), h('b', null, dayShort(d))),
              ),
            ),
          )
        : null,
      h('p', { class: 'note' }, 'ransomware.live, CISA KEV, FIRST EPSS, MITRE ATT&CK. ', t('g_claims_s')),
      saver(`period-${r.k}`, () => ({
        head: ['measure', 'name', 'value', 'previous'],
        rows: [
          ['claims', '', ...r.claims],
          ['press', '', ...r.press],
          ['kev', '', ...r.kev],
          ...r.groups.map(([a, b, c]) => ['group', a, b, c]),
          ...r.cc.map(([a, b, c]) => ['country', a, b, c]),
          ...r.sec.map(([a, b, c]) => ['sector', a, b, c]),
        ],
        json: [r],
      })),
    );
    lit(list.indexOf(r));
  }
  const group = (name: string, l: Report[]) => [
    h('p', { class: 'kick' }, name),
    ...l.map((r) =>
      h(
        'button',
        {
          type: 'button',
          'data-id': r.k,
          on: {
            click: () => {
              show(r);
              if (innerWidth <= 900) page.scrollIntoView();
            },
          },
        },
        h('b', null, title(r)),
        h('em', null, num(r.claims[0])),
        h('small', null, r.open ? t('rp_open') : span(r)),
      ),
    ),
  ];
  let lit: (i: number) => void = () => {};
  pick.append(
    ...group(
      t('rp_weeks'),
      list.filter((r) => r.w),
    ),
    ...group(
      t('rp_months'),
      list.filter((r) => !r.w),
    ),
  );
  app.replaceChildren(
    await composer(),
    h('h2', { class: 'sec' }, t('cp_old')),
    h('p', { class: 'note' }, t('cp_old_s')),
    h('div', { class: 'split' }, pick, page),
  );
  lit = pulse(
    list.map((r) => ({ n: r.claims[0], label: title(r), week: !!r.w })),
    (i) => show(list[i]),
  );
  const from = () => list.find((r) => `#${r.k}` === location.hash);
  addEventListener('hashchange', () => from() && show(from()!, false));
  // A finished week says more than one that has just begun.
  show(from() ?? list.find((r) => !r.open) ?? list[0], false);
}
