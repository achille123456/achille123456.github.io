/** Early warning: one alert for one written rule, with what the rule saw. Order, filters and marks are those of the reader. */
import { load, watch, type Alert, type AlertKind, type Alerts, moment } from '../lib/data';
import { $, fill, h, onWidth, out, s } from '../lib/dom';
import { dialog, facts, groupName, meter, sevTag } from '../lib/events';
import { ago, cap, day, dayShort, lang, num, place, SOURCE, t } from '../lib/fmt';
import { likes, prefer } from '../lib/prefs';
import { saver } from '../lib/save';
import { filters, fold, grow, hero } from '../lib/table';
import { path, sector, type Key, type Module } from '../../i18n';

const KINDS: [AlertKind, string][] = [
  ['flaw', '#e8b33c'],
  ['ransom', '#ff4d57'],
  ['vital', '#a3d34a'],
  ['supply', '#f08a2c'],
  ['ioc', '#33d17f'],
  ['malware', '#9b7dff'],
  ['phish', '#e055ad'],
  ['group', '#e3ede6'],
];
const RANK = { critical: 0, high: 1, medium: 2, low: 3 },
  MAGHREB = ['DZ', 'MA', 'TN', 'LY', 'MR'];
const own = new Set(['new', 'pace', 'flaw', 'packs', 'hit', 'wave']);
/** Titles worded here are translated; those of an article or a study stay as their author wrote them. */
export function heading(w: Alert) {
  if (!Array.isArray(w.t)) return w.t;
  const [k, a, n] = w.t;
  if (!own.has(k)) return '';
  return t(`wr_t_${k}${k === 'flaw' && Number(n) > 1 ? 's' : ''}` as Key, {
    x:
      k === 'wave'
        ? sector(lang, String(a))
        : k === 'new' || k === 'pace'
          ? groupName(String(a))
          : typeof a === 'number'
            ? num(a)
            : a,
    n: num(Number(n) || 0),
  });
}
export const reason = ([k, a, b]: Alert['why'][number]) =>
  t(`wr_w_${k}` as Key, {
    a:
      k === 'sector'
        ? sector(lang, String(a))
        : k === 'first'
          ? day(String(a))
          : typeof a === 'number'
            ? num(a)
            : (a ?? ''),
    b: typeof b === 'number' ? num(b) : (b ?? ''),
  });
const link = (w: Alert) =>
  w.to && `${path(lang, w.to[0] as Module)}${w.to[1] ? `#${encodeURIComponent(w.to[1])}` : ''}`;
export function sheet(w: Alert) {
  history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(w.id)}`);
  const to = link(w);
  dialog(
    heading(w),
    w.by === 'claim' ? h('p', { class: 'verdict' }, t('wr_claim')) : null,
    h(
      'dl',
      { class: 'measures' },
      h('div', null, h('dt', null, t('f_sev')), h('dd', null, sevTag(w))),
      h('div', null, h('dt', null, t('f_conf')), h('dd', null, meter(w.conf))),
      h('div', null, h('dt', null, t('wr_by')), h('dd', null, t(`wr_v_${w.by}`))),
    ),
    h(
      'section',
      null,
      h('h3', null, t('wr_why')),
      h(
        'ul',
        { class: 'reasons' },
        w.why.map((x) => h('li', null, reason(x))),
      ),
    ),
    facts([
      [t('f_cat'), t(`wr_k_${w.k}`)],
      [t('r_date'), day(w.at)],
      [t('f_country'), w.cc && place(w.cc)],
      [
        t('wr_flaws'),
        w.cve?.length &&
          h(
            'span',
            { class: 'chips' },
            w.cve.map((c) => h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${c}` }, c)),
          ),
      ],
      [
        t('wr_groups'),
        w.act?.length &&
          h(
            'span',
            { class: 'chips' },
            w.act.map(([id, n]) => h('a', { href: `${path(lang, 'actors')}#${id}` }, n)),
          ),
      ],
      [
        t('sources'),
        h(
          'ul',
          { class: 'list' },
          w.src.map(([k, u]) => h('li', null, u ? out(u, SOURCE[k] ?? k) : (SOURCE[k] ?? k))),
        ),
      ],
    ]),
    h('p', { class: 'note' }, t(`wr_r_${w.k}`)),
    to ? h('p', { class: 'go' }, h('a', { href: to }, t('wr_more'))) : null,
  );
}
/** Fourteen days, one line for each kind: where the alerts gather is seen at once. */
function lanes(rows: Alert[], open: (w: Alert) => void, pick: (k: string) => void) {
  const box = h('div', { class: 'lanes' }),
    end = moment(),
    span = 14 * 864e5;
  onWidth(box, (w) => {
    const left = Math.min(190, w * 0.36),
      H = 30,
      x = (d: string) => left + 8 + Math.max(0, 1 - (end - Date.parse(d)) / span) * (w - left - 22),
      few = w < 560;
    fill(
      box,
      s(
        'svg',
        { width: w, height: KINDS.length * H + 26, role: 'group', 'aria-label': t('wr_lanes') },
        KINDS.map(([k, c], i) => {
          const y = i * H + 15,
            l = rows.filter((r) => r.k === k),
            spots = new Map<string, Alert[]>();
          for (const r of l) {
            const key = r.at.slice(0, 10);
            (spots.get(key) ?? spots.set(key, []).get(key)!).push(r);
          }
          return s(
            'g',
            null,
            s(
              'text',
              { x: 0, y: y + 4, class: 'name', on: { click: () => pick(k) } },
              few ? t(`wr_s_${k}`) : `${t(`wr_s_${k}`)} (${num(l.length)})`,
            ),
            s('line', { x1: left, x2: w - 8, y1: y, y2: y }),
            [...spots].map(([d, m]) => {
              const top = m.toSorted((a, b) => RANK[a.sev] - RANK[b.sev])[0],
                name = `${t(`wr_s_${k}`)}, ${day(d)}: ${heading(top)}${m.length > 1 ? ` (+${num(m.length - 1)})` : ''}`;
              return s(
                'g',
                {
                  role: 'button',
                  tabindex: 0,
                  'aria-label': name,
                  class: top.sev,
                  on: {
                    click: () => open(top),
                    keydown: (e: KeyboardEvent) =>
                      (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open(top)),
                  },
                },
                s('title', null, name),
                s('circle', { class: 'hit', cx: x(`${d}T12:00:00Z`), cy: y, r: 13 }),
                s('circle', {
                  cx: x(`${d}T12:00:00Z`),
                  cy: y,
                  r: Math.min(12, 4.5 + 2 * Math.sqrt(m.length)),
                  fill: c,
                }),
              );
            }),
          );
        }),
        Array.from({ length: 14 }, (_, i) => i)
          .filter((i) => i % (few ? 6 : 3) === 1)
          .map((i) => {
            const d = new Date(end - (13 - i) * 864e5).toISOString();
            return s(
              'text',
              {
                class: 'day',
                x: i === 13 ? w - 4 : x(d),
                y: KINDS.length * H + 18,
                'text-anchor': i === 13 ? 'end' : 'middle',
              },
              dayShort(d),
            );
          }),
      ),
    );
  });
  return box;
}
export default async function (app: HTMLElement) {
  let D = await load<Alerts>('warning.json');
  const before = likes('warn-seen') ?? '';
  prefer('warn-seen', D.at);
  const stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(D.at) }));
  stamp();
  const top = h('div', null),
    field = h('div', null);
  const card = (w: Alert) => {
    const to = w.src.find((x) => x[1]);
    return h(
      'li',
      { class: `warn ${w.sev}` },
      h(
        'div',
        { class: 'l1' },
        sevTag(w),
        h('span', null, t(`wr_s_${w.k}`)),
        w.at > before && before ? h('b', { class: 'fresh' }, t('wr_new')) : null,
        h('time', { datetime: w.at }, w.at.endsWith('T12:00:00.000Z') ? day(w.at) : ago(w.at)),
      ),
      h('button', { type: 'button', class: 'k', on: { click: () => sheet(w) } }, heading(w)),
      h('p', { class: 'why' }, cap(w.why.map(reason).join(' · '))),
      h(
        'div',
        { class: 'l3' },
        h('span', null, t(`wr_v_${w.by}`)),
        meter(w.conf),
        w.cc ? h('span', null, place(w.cc)) : null,
        to ? out(to[1]!, SOURCE[to[0]] ?? to[0]) : h('span', null, SOURCE[w.src[0]?.[0]] ?? ''),
      ),
    );
  };
  const list = grow<Alert>(
    card,
    (rows) => {
      const el = h('ul', { class: 'warns' }, rows);
      return { el, into: el };
    },
    24,
  );
  const f = filters(
    [
      { id: 'q', label: t('wr_find'), wide: true },
      {
        id: 'k',
        label: t('f_cat'),
        options: [['', t('allf')], ...KINDS.map(([k]) => [k, t(`wr_k_${k}`)] as [string, string])],
      },
      {
        id: 'sev',
        label: t('f_sev'),
        options: [
          ['', t('allf')],
          ['critical', t('s_critical')],
          ['high', t('wr_high')],
        ],
      },
      {
        id: 'c',
        label: t('wr_conf'),
        options: [['', t('allf')], ...['60', '80', '90'].map((x) => [x, `≥ ${x}/100`] as [string, string])],
      },
      {
        id: 'by',
        label: t('wr_by'),
        options: [
          ['', t('allf')],
          ...(['official', 'research', 'press', 'claim', 'count'] as const).map(
            (x) => [x, t(`wr_v_${x}`)] as [string, string],
          ),
        ],
      },
      {
        id: 'z',
        label: t('wr_zone'),
        options: [
          ['', t('v_world')],
          ['dz', t('algeria')],
          ['mg', t('af_mg')],
          ['new', t('wr_unseen')],
        ],
      },
      {
        id: 'p',
        label: t('f_period'),
        options: [
          ['', t('wr_14')],
          ['1', t('p_1')],
          ['7', t('p_7')],
        ],
      },
      {
        id: 'o',
        label: t('f_sort'),
        options: [
          ['', t('r_date')],
          ['s', t('f_sev')],
          ['c', t('f_conf')],
        ],
      },
    ],
    draw,
  );
  let shown: Alert[] = [];
  function draw(v = f.read()) {
    const q = fold(v.q),
      since = v.p ? new Date(moment() - Number(v.p) * 864e5).toISOString() : '';
    shown = D.rows.filter(
      (w) =>
        (!v.k || w.k === v.k) &&
        (!v.sev || RANK[w.sev] <= RANK[v.sev as Alert['sev']]) &&
        (!v.c || w.conf >= Number(v.c)) &&
        (!v.by || w.by === v.by) &&
        (!v.z || (v.z === 'new' ? w.at > before : v.z === 'dz' ? w.cc === 'DZ' : !!w.cc && MAGHREB.includes(w.cc))) &&
        (!since || w.at >= since) &&
        (!q || fold(`${heading(w)} ${w.cve?.join(' ') ?? ''} ${w.why.map(reason).join(' ')}`).includes(q)),
    );
    if (v.o === 's') shown.sort((a, b) => RANK[a.sev] - RANK[b.sev] || b.conf - a.conf);
    if (v.o === 'c') shown.sort((a, b) => b.conf - a.conf || RANK[a.sev] - RANK[b.sev]);
    f.count(shown.length, D.rows.length);
    list.show(shown);
  }
  function head() {
    const week = D.rows.filter((w) => moment() - Date.parse(w.at) < 7 * 864e5),
      n = (x: (w: Alert) => boolean) => num(week.filter(x).length);
    fill(
      top,
      hero(
        ['ransom', n((w) => w.sev === 'critical'), t('wr_h1'), t('p_7')],
        ['kev', n((w) => w.k === 'flaw'), t('wr_k_flaw'), t('p_7')],
        ['incident', n((w) => w.k === 'vital'), t('wr_k_vital'), t('p_7')],
        ['c2', n((w) => w.by === 'official' || w.by === 'research'), t('wr_h4'), t('p_7')],
        ['attack', num(D.rows.length), t('wr_h5'), t('wr_14')],
      ),
    );
    fill(
      field,
      lanes(D.rows, sheet, (k) => f.set('k', k)),
    );
  }
  head();
  app.replaceChildren(
    top,
    h('section', null, h('h2', null, t('wr_lanes')), h('p', { class: 'note' }, t('wr_lanes_s')), field),
    h('h2', { class: 'sec' }, t('wr_list')),
    f.el,
    list.el,
    saver('early-warning', () => ({
      head: [
        'date',
        'category',
        'severity',
        'confidence',
        'stated_by',
        'title',
        'reasons',
        'country',
        'cve',
        'sources',
      ],
      rows: shown.map((w) => [
        w.at,
        w.k,
        w.sev,
        w.conf,
        w.by,
        heading(w),
        w.why.map(reason).join(' | '),
        w.cc,
        w.cve?.join(' '),
        w.src.map(([k, u]) => u ?? SOURCE[k] ?? k).join(' '),
      ]),
    })),
    h(
      'p',
      { class: 'feedlinks' },
      h('span', null, t('dk_feeds')),
      h('a', { class: 'btn', href: '/v1/warning.atom' }, 'Atom'),
      h('a', { class: 'btn', href: '/v1/warning.feed.json' }, 'JSON Feed'),
    ),
    h('p', { class: 'note' }, t('dk_feeds_s')),
    h(
      'section',
      { class: 'sec' },
      h('h2', null, t('wr_rules')),
      h('p', { class: 'note' }, t('wr_rules_s')),
      h(
        'dl',
        { class: 'rules' },
        KINDS.map(([k]) => h('div', null, h('dt', null, t(`wr_k_${k}`)), h('dd', null, t(`wr_r_${k}`)))),
      ),
    ),
  );
  draw();
  const from = () => {
    let id = '';
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {}
    const w = id && D.rows.find((x) => x.id === id);
    if (w) sheet(w);
  };
  from();
  addEventListener('hashchange', from);
  watch<Alerts>('warning.json', (x) => {
    D = x;
    stamp();
    head();
    draw();
  });
}
