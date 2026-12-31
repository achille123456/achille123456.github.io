import { follow } from '../lib/shelf';
import { LEVELS, NATURE, STATE } from '../../lib/leaks';
import { path, sector, type Key } from '../../i18n';
import { bars, columns, figure, hideTip, ring, showTip, spark } from '../lib/charts';
import { load, watch, type Crew, type Health, type Leak, type LeakAlert, type Leaks, moment } from '../lib/data';
import { $, calm, fill, h, out, s as svg } from '../lib/dom';
import { dialog, facts, groupName, meter } from '../lib/events';
import {
  colon,
  ago,
  day,
  dayShort,
  HUE,
  lang,
  month,
  num,
  pct,
  place,
  placeUrl,
  SOURCE,
  t,
  when,
  widened,
} from '../lib/fmt';
import { likes, prefer } from '../lib/prefs';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';
import { spot, Stage } from '../stage';

const DAY = 864e5,
  RED = '#ff4f5a',
  /** Claims in red, what the press reports in orange, what the organisation acknowledges in green. */
  TONE = ['#c9414b', '#bd8f17', '#1fae6b', '#8b5cf6', '#406a51'],
  FOLLOW = ['confirmed', 'maghreb', 'health', 'vital', 'surge', 'newgroup'] as const;
/** Bytes in words. Announced by criminals: never more digits than they give. */
export function size(b: number) {
  const u = {
      en: ['KB', 'MB', 'GB', 'TB', 'PB'],
      fr: ['Ko', 'Mo', 'Go', 'To', 'Po'],
      ar: ['كيلوبايت', 'ميغابايت', 'غيغابايت', 'تيرابايت', 'بيتابايت'],
    }[lang],
    i = Math.min(4, Math.max(0, Math.floor(Math.log10(b) / 3) - 1)),
    v = b / 1000 ** (i + 1);
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v)} ${u[i]}`;
}
const flag = (c: string | null) =>
  c === 'DZ' ? h('img', { src: '/flag-dz.svg', width: 20, height: 13, alt: '' }) : null;
const level = (n: number) => h('span', { class: `sev ${LEVELS[n]}` }, t(`s_${LEVELS[n]}`));
const state = (n: number) => h('span', { class: `stance st-${STATE[n]}` }, t(`dk_st_${STATE[n]}` as Key));
const land = (c: string | null) => (c ? place(c) : t('c_unknown'));
const name = (l: Leak) => l[2] ?? t(l[11] === 4 ? 'dk_gone_n' : 'r_masked');
const kinds = (l: number[]) => l.map((i) => t(`dk_n_${NATURE[i]}` as Key)).join(', ');

export default async function (app: HTMLElement) {
  let D = await load<Leaks>('leaks.json');
  const health = await load<Health>('health.json').catch(() => null),
    before = likes('leaks-seen') ?? '',
    all = new Map<string, Leak>(),
    kept = new Set<string>();
  const put = (l: Leak[]) => l.forEach((x) => all.set(x[0], x));
  put(D.rows);
  prefer('leaks-seen', D.at);
  let sorted: Leak[] = [];
  const sort = () => (sorted = [...all.values()].sort((a, b) => (a[6] < b[6] ? 1 : a[6] > b[6] ? -1 : 0)));
  sort();
  /** The first file holds 45 days. Older months are read when the reader asks for them. */
  async function deep(days: number) {
    const need = days <= 45 ? 0 : days <= 90 ? 4 : 12,
      miss = [...D.months]
        .reverse()
        .slice(0, need)
        .filter((m) => !kept.has(m));
    await Promise.all(
      miss.map(async (m) => {
        put((await load<{ rows: Leak[] }>(`leaks/${m}.json`)).rows);
        kept.add(m);
      }),
    );
    if (miss.length) sort();
  }
  const stamp = () => ($('#stamp')!.textContent = `${t('updated', { t: ago(D.at) })} · ${t('dk_cycle')}`);
  stamp();
  const africa = Object.fromEntries(Object.entries(D.zones).flatMap(([z, l]) => l.map((c) => [c, z])));
  const inZone = (cc: string | null, z: string) =>
    !z ||
    (!!cc &&
      (z.length === 2
        ? cc === z
        : z === 'mg'
          ? africa[cc] === 'maghreb'
          : z === 'north'
            ? africa[cc] === 'maghreb' || africa[cc] === 'north'
            : !!africa[cc] && africa[cc] !== 'maghreb' && africa[cc] !== 'north'));

  // ── one claim ──
  const read = (l: Leak) => {
    const m = D.read.months[l[6].slice(0, 7)],
      twin = l[16].some((x) => x[0] === 'rlook') ? D.read.rlook : null;
    return [m, twin].filter(Boolean).sort().at(-1) ?? D.read.rlive;
  };
  function open(l: Leak) {
    history.replaceState(null, '', `${location.pathname}${location.search}#${l[0]}`);
    const story: [string, string][] = [];
    if (l[7]) story.push([l[7], t('dk_h_at')]);
    for (const [, , at] of l[16]) story.push([at, t('dk_h_pub', { g: groupName(l[1]) })]);
    for (const at of l[20]) story.push([at, t('dk_h_again')]);
    if (l[8]) story.push([l[8], t('dk_h_seen')]);
    for (const [, title, at] of l[17]) if (at) story.push([at, `${t('dk_h_news')}${title ? `: ${title}` : ''}`]);
    for (const [at, a, b] of l[19])
      story.push([at, t('dk_h_move', { a: t(`dk_st_${STATE[a]}` as Key), b: t(`dk_st_${STATE[b]}` as Key) })]);
    story.sort((a, b) => (a[0] < b[0] ? -1 : 1));
    dialog(
      name(l),
      h('p', { class: `verdict ${l[11] === 2 ? 'confirmed' : l[11] === 1 ? 'reported' : 'claimed'}` }, [
        t(`dk_v_${STATE[l[11]]}` as Key),
      ]),
      l[11] === 2 ? h('p', { class: 'note' }, `${t(`k_ok_${l[18] ?? 'site'}` as Key)} ${t('dk_v_limit')}`) : null,
      h(
        'dl',
        { class: 'measures' },
        h('div', null, h('dt', null, t('dk_sev')), h('dd', null, level(l[13]))),
        h('div', null, h('dt', null, t('f_conf')), h('dd', null, meter(l[12]))),
        h('div', null, h('dt', null, t('o_state')), h('dd', null, state(l[11]))),
      ),
      facts([
        [t('dk_who'), l[2] ? [flag(l[4]), ' ', l[2]] : t(l[11] === 4 ? 'dk_gone_s' : 'k_nameless')],
        [t('k_site'), l[3]],
        [
          t('k_group'),
          h(
            'button',
            { type: 'button', class: 'k', on: { click: () => void crew(D.groups.find((g) => g.g === l[1])) } },
            groupName(l[1]),
          ),
        ],
        [t('f_country'), l[4] ? h('a', { href: placeUrl(l[4]) }, place(l[4])) : t('dk_nocc')],
        [t('k_sector'), l[5] ? `${sector(lang, l[5])}${l[22] ? ` (${t('dk_byname')})` : ''}` : t('k_none')],
        [t('dk_size'), l[9] ? `${size(l[9])} (${t('dk_said')})` : t('dk_nosize')],
        [t('dk_data'), l[10].length ? `${kinds(l[10])} (${t('dk_said')})` : t('dk_nodata')],
        [t('dk_pub'), when(l[6])],
        [t('dk_seen'), l[8] ? when(l[8]) : t('dk_old', { d: day(D.since) })],
        [t('dk_check'), read(l) ? when(read(l)!) : null],
      ]),
      h('h3', null, t('dk_why')),
      h(
        'ul',
        { class: 'dots' },
        l[14].length ? l[14].map((k) => h('li', null, t(`dk_w_${k}` as Key))) : h('li', null, t('dk_w_none')),
      ),
      h('h3', null, t('dk_trust')),
      h(
        'ul',
        { class: 'dots' },
        l[15].map((k) => h('li', null, t(`dk_t_${k}` as Key))),
      ),
      h('h3', null, t('dk_story')),
      h(
        'ol',
        { class: 'story' },
        story.map(([at, x]) => h('li', null, h('time', { datetime: at }, when(at)), h('span', null, x))),
      ),
      l[17].length
        ? h(
            'div',
            null,
            h('h3', null, t(l[11] === 2 ? 'dk_proof' : 'dk_press')),
            h(
              'ul',
              { class: 'reads' },
              l[17].map(([u, title]) => h('li', null, out(u, title ?? new URL(u).hostname))),
            ),
          )
        : h('p', { class: 'note' }, t('dk_nopress')),
      l[21].length
        ? h(
            'div',
            null,
            h('h3', null, t('dk_same')),
            h(
              'p',
              { class: 'chips' },
              l[21].map(([id, g, at]) =>
                h('button', { type: 'button', on: { click: () => void find(id) } }, `${groupName(g)} · ${day(at)}`),
              ),
            ),
          )
        : null,
      h('p', { class: 'note' }, t('dk_never')),
      h(
        'p',
        { class: 'go' },
        l[16].filter((x) => x[1]).map(([src, u]) => out(u, SOURCE[src])),
        l[2] ? h('a', { href: `${path(lang, 'graph')}?n=${encodeURIComponent(`g:${l[1]}`)}` }, t('lk_open')) : null,
      ),
    );
  }
  /** Opens a claim by its number, wherever it is kept. */
  async function find(id: string) {
    if (!all.has(id)) await deep(365).catch(() => {});
    const l = all.get(id);
    if (l) open(l);
  }

  // ── one group ──
  async function crew(g?: Crew) {
    if (!g) return;
    const box = h('div', null, h('p', { class: 'wait' }, t('loading')));
    history.replaceState(null, '', `${location.pathname}${location.search}#g=${encodeURIComponent(g.g)}`);
    const known = D.d365.cc.length ? g.n / Math.max(1, Math.round((moment() - Date.parse(g.first)) / (7 * DAY))) : 0;
    dialog(
      groupName(g.g),
      h('p', { class: 'acts' }, follow('g', g.g, groupName(g.g))),
      h('p', { class: 'verdict claimed' }, t('dk_v_claimed')),
      facts([
        [t('n_ransom'), t('dk_spans', { a: num(g.n7), b: num(g.n30), c: num(g.n) })],
        [
          t('dk_pace'),
          t('dk_pace_v', {
            n: known < 10 ? known.toFixed(1).replace('.', lang === 'en' ? '.' : ',') : num(Math.round(known)),
          }),
        ],
        [t('dk_since1'), day(g.first)],
        [t('r_last'), when(g.last)],
        [t('r_countries'), g.cc.map(([c, n]) => `${place(c)} (${num(n)})`).join(', ')],
        [t('r_sectors'), g.sec.map(([x, n]) => `${sector(lang, x)} (${num(n)})`).join(', ')],
        [t('dk_size'), g.zn ? t('dk_vol', { z: size(g.z), n: num(g.zn) }) : t('dk_nosize')],
        [t('dk_okn'), num(g.ok)],
      ]),
      columns({
        label: t('n_ransom'),
        color: HUE.ransom,
        x: D.months,
        y: g.m,
        height: 120,
        name: (i) => month(D.months[i], true),
        tick: (i) => (i % 2 ? null : month(D.months[i])),
        val: num,
      }),
      h('h3', null, t('dk_all')),
      box,
      h(
        'p',
        { class: 'go' },
        h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(g.g)}` }, t('ransomware')),
        h('a', { href: `${path(lang, 'graph')}?n=${encodeURIComponent(`g:${g.g}`)}` }, t('lk_open')),
      ),
    );
    await deep(365).catch(() => {});
    const l = grow<Leak>(
      (x) =>
        h(
          'tr',
          null,
          h('td', null, day(x[6])),
          h('td', null, h('button', { type: 'button', class: 'k', on: { click: () => open(x) } }, name(x))),
          h('td', null, land(x[4])),
          h('td', null, state(x[11])),
        ),
      table([[t('r_date')], [t('k_who')], [t('f_country')], [t('o_state')]]),
      15,
    );
    l.show(sorted.filter((x) => x[1] === g.g));
    box.replaceChildren(l.el);
  }

  // ── filters and list ──
  const opt = (l: string[], n: (x: string) => string) =>
    l.map((x) => [x, n(x)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], lang));
  const f = filters(
    [
      { id: 'q', label: t('r_vfind'), wide: true },
      {
        id: 'p',
        label: t('f_period'),
        value: '30',
        options: [
          ['1', t('p_1')],
          ['7', t('p_7')],
          ['30', t('p_30')],
          ['90', t('p_90')],
          ['365', t('p_365')],
        ],
      },
      {
        id: 'z',
        label: t('region'),
        options: [
          ['', t('allf')],
          ...(['DZ', 'MA', 'TN', 'EG'].map((c) => [c, place(c)]) as [string, string][]),
          ['mg', t('af_mg')],
          ['north', t('af_north')],
          ['sub', t('dk_sub')],
        ],
      },
      {
        id: 'c',
        label: t('f_country'),
        options: [
          ['', t('all')],
          ...opt(
            D.d365.cc.map((c) => c[0]),
            place,
          ),
        ],
      },
      {
        id: 'g',
        label: t('k_group'),
        options: [
          ['', t('all')],
          ...opt(
            D.groups.map((g) => g.g),
            groupName,
          ),
        ],
      },
      {
        id: 's',
        label: t('k_sector'),
        options: [
          ['', t('all')],
          ...opt(
            D.d365.sec.map((c) => c[0]),
            (x) => sector(lang, x),
          ),
        ],
      },
      {
        id: 'v',
        label: t('dk_sev'),
        options: [
          ['', t('allf')],
          ...([3, 2, 1, 0].map((n) => [String(n), t(`s_${LEVELS[n]}`)]) as [string, string][]),
        ],
      },
      {
        id: 'e',
        label: t('o_state'),
        options: [['', t('all')], ...(STATE.map((x, i) => [String(i), t(`dk_st_${x}` as Key)]) as [string, string][])],
      },
    ],
    () => void draw(),
  );
  const isNew = (l: Leak) => !!before && (l[8] ?? l[6]) > before;
  const list = grow<Leak>(
    (l) =>
      h(
        'tr',
        null,
        h(
          'td',
          { class: 'cut' },
          h('button', { type: 'button', class: 'k', on: { click: () => open(l) } }, flag(l[4]), name(l)),
          isNew(l) ? h('span', { class: 'fresh' }, t('dk_new')) : null,
          l[3] && l[3] !== l[2] ? h('div', { class: 'note' }, l[3]) : null,
        ),
        h('td', { 'data-h': `${t('k_group')}${colon}` }, groupName(l[1])),
        h('td', { 'data-h': `${t('f_country')}${colon}` }, land(l[4])),
        h('td', { 'data-h': `${t('k_sector')}${colon}` }, l[5] ? sector(lang, l[5]) : '–'),
        h('td', { class: 'r', 'data-h': `${t('dk_size')}${colon}` }, l[9] ? size(l[9]) : '–'),
        h('td', { 'data-h': `${t('dk_sev')}${colon}` }, level(l[13])),
        h('td', { 'data-h': `${t('o_state')}${colon}` }, state(l[11])),
        h(
          'td',
          { class: 'r', 'data-h': `${t('r_date')}${colon}` },
          h('time', { datetime: l[6], title: when(l[6]) }, ago(l[6])),
        ),
      ),
    table([
      [t('dk_who')],
      [t('k_group')],
      [t('f_country')],
      [t('k_sector')],
      [t('dk_size'), 'r'],
      [t('dk_sev')],
      [t('o_state')],
      [t('r_date'), 'r'],
    ]),
    30,
  );

  // ── map ──
  const canvas = h('canvas', { 'aria-hidden': 'true' }),
    hit = h('div', { class: 'hit', tabindex: 0, role: 'application', 'aria-label': t('dk_map_a') }),
    scrub = h('input', { type: 'range', min: 0, max: 29, value: 29, 'aria-label': t('dk_time') }),
    said = h('p', { class: 'said', role: 'status' }),
    icon = svg('path', { d: 'M4 2.500v11l9-5.500z' }),
    word = h('span', null, t('dk_play')),
    play = h(
      'button',
      { type: 'button', class: 'mini play', 'aria-pressed': 'false' },
      svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, icon),
      word,
    ),
    feed = h('ul', { class: 'leakfeed' }),
    feedT = h('p', { class: 'note' });
  const button = (label: string, text: string, go: () => void) =>
    h('button', { type: 'button', class: 'mini', 'aria-label': label, on: { click: go } }, text);
  let st: Stage | null = null,
    shown: Leak[] = [],
    span = 30,
    running = 0;
  const theatre = h(
    'section',
    { class: 'leakmap' },
    h(
      'div',
      { class: 'plan' },
      canvas,
      hit,
      h(
        'div',
        { class: 'zoom' },
        button(t('zoomin'), '+', () => st?.zoom(1.5)),
        button(t('zoomout'), '−', () => st?.zoom(0.667)),
        button(t('recenter'), '○', () => {
          f.set('c', '');
          st?.world();
        }),
      ),
      h('p', { class: 'scale' }, t('dk_few'), h('i'), t('dk_many')),
    ),
    h('div', { class: 'ruler' }, play, h('div', null, said, scrub)),
    h('aside', null, h('h2', { class: 'h3' }, t('dk_live')), feedT, feed),
  );
  const tally = (l: Leak[], k: (x: Leak) => string | null) => {
    const m: Record<string, number> = {};
    for (const x of l) if (k(x)) m[k(x)!] = (m[k(x)!] ?? 0) + 1;
    return m;
  };
  const top3 = (l: Leak[], k: (x: Leak) => string | null, n: (x: string) => string) =>
    Object.entries(tally(l, k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([x, v]) => `${n(x)} (${v})`)
      .join(', ');
  const dayAt = (i: number) => new Date(Date.parse(D.at) - (span - 1 - i) * DAY).toISOString().slice(0, 10);
  /** Everything of the period, or the week that ends on the chosen day. */
  function show(i: number) {
    const last = i >= span - 1,
      d = dayAt(i),
      from = new Date(Date.parse(d) - 6 * DAY).toISOString().slice(0, 10),
      l = last ? shown : shown.filter((x) => x[6].slice(0, 10) <= d && x[6].slice(0, 10) >= from);
    scrub.value = String(i);
    const text = last
      ? t('dk_span', { n: num(shown.length), d: t(`p_${span}` as Key) })
      : t('dk_week', { d: day(d), n: num(l.length) });
    said.textContent = text;
    scrub.setAttribute('aria-valuetext', text);
    st?.only(tally(l, (x) => x[4]));
    view = l;
    const lost = l.filter((x) => !x[4]).length;
    feedT.textContent = lost ? t('dk_lost', { n: num(lost) }) : '';
    fill(
      feed,
      l.length
        ? l
            .slice(0, 14)
            .map((x, j) =>
              h(
                'li',
                { style: { '--i': j } },
                h(
                  'button',
                  { type: 'button', on: { click: () => open(x) } },
                  h('b', null, flag(x[4]), name(x)),
                  h('span', null, `${groupName(x[1])} · ${land(x[4])}`),
                  h('span', { class: 'l3' }, level(x[13]), state(x[11]), h('time', { datetime: x[6] }, ago(x[6]))),
                ),
              ),
            )
        : h('li', { class: 'wait' }, t('none')),
    );
    return l;
  }
  let view: Leak[] = [];
  const stop = () => {
    clearInterval(running);
    running = 0;
    play.setAttribute('aria-pressed', 'false');
    word.textContent = t('dk_play');
    icon.setAttribute('d', 'M4 2.500v11l9-5.500z');
  };
  play.addEventListener('click', () => {
    if (running) return stop();
    let i = Number(scrub.value) >= span - 1 ? 0 : Number(scrub.value);
    play.setAttribute('aria-pressed', 'true');
    word.textContent = t('pause');
    icon.setAttribute('d', 'M4 2.500h3v11H4zM9.500 2.500h3v11h-3z');
    show(i);
    running = window.setInterval(
      () => {
        if (document.hidden) return;
        if (++i >= span - 1) stop();
        const d = dayAt(i),
          l = show(i);
        if (!calm)
          for (const cc of new Set(l.filter((x) => x[4] && x[6].startsWith(d)).map((x) => x[4]!))) st?.ping(cc);
      },
      span > 90 ? 160 : 520,
    );
  });
  scrub.addEventListener('input', () => {
    stop();
    show(Number(scrub.value));
  });

  let turn = 0;
  async function draw() {
    const v = f.read(),
      me = ++turn;
    if (Number(v.p) > 45 && kept.size < (Number(v.p) > 90 ? 12 : 4)) {
      f.say(t('r_deep'));
      await deep(Number(v.p)).catch(() => {});
      if (me !== turn) return;
    }
    const since = new Date(Date.parse(D.at) - Number(v.p) * DAY).toISOString(),
      q = fold(v.q),
      pool = sorted.filter((l) => l[6] >= since);
    shown = pool.filter(
      (l) =>
        inZone(l[4], v.z) &&
        (!v.c || l[4] === v.c) &&
        (!v.g || l[1] === v.g) &&
        (!v.s || l[5] === v.s) &&
        (!v.v || l[13] === Number(v.v)) &&
        (!v.e || l[11] === Number(v.e)) &&
        (!q || fold(`${l[2] ?? ''} ${l[3] ?? ''} ${l[1]} ${land(l[4])} ${l[5] ? sector(lang, l[5]) : ''}`).includes(q)),
    );
    stop();
    span = Number(v.p);
    scrub.max = String(span - 1);
    f.count(shown.length, pool.length);
    list.show(shown);
    if (st && st.picked !== (v.c || null)) st.select(v.c || null);
    if (st && !v.c && v.z !== zone) {
      if (v.z.length === 2) st.go(spot.get(v.z)!.lat, spot.get(v.z)!.lon, 3.4);
      else if (v.z === 'mg' || v.z === 'north') st.go(29, 8, 2.8);
      else if (v.z === 'sub') st.go(2, 20, 1.9);
      else st.world();
    }
    zone = v.z;
    show(span - 1);
  }
  let zone = '';
  const jump = (id: string, v: string, p = '365') => {
    f.set('p', p);
    f.set(id, v);
    f.el.scrollIntoView({ block: 'start' });
  };

  // ── alerts ──
  const chosen = new Set((likes('follow') ?? FOLLOW.join(',')).split(',').filter(Boolean)),
    bell = h('ul', { class: 'bells' }),
    count = h('p', { class: 'note', role: 'status' });
  const say = (a: LeakAlert) => {
    const l = a[3] ? all.get(a[3]) : null;
    if (a[0][0] === 'surge') return t('dk_a_surge_s', { g: groupName(a[4]!), n: num(a[5]!), m: num(a[6]!) });
    if (a[0][0] === 'newgroup') return t('dk_a_newgroup_s', { g: groupName(a[4]!), n: num(a[5]!) });
    return l ? t(l[11] === 2 ? 'dk_a_ok' : 'dk_a_said', { g: groupName(l[1]), v: name(l), c: land(l[4]) }) : '';
  };
  const ring1 = () => {
    const l = D.alerts.filter((a) => a[0].some((k) => chosen.has(k)) && say(a)),
      fresh = before ? l.filter((a) => a[2] > before).length : 0;
    count.textContent = `${t('dk_alerts_n', { n: num(l.length) })}${before ? ` · ${t('dk_alerts_new', { n: num(fresh) })}` : ''}`;
    fill(
      bell,
      l.length
        ? l.slice(0, 40).map((a) =>
            h(
              'li',
              { class: LEVELS[a[1]] },
              h(
                'button',
                {
                  type: 'button',
                  on: { click: () => (a[3] ? void find(a[3]) : void crew(D.groups.find((g) => g.g === a[4]))) },
                },
                level(a[1]),
                h(
                  'span',
                  { class: 'txt' },
                  h('b', null, say(a)),
                  h('small', null, a[0].map((k) => t(`dk_a_${k}` as Key)).join(' · ')),
                ),
                h('time', { datetime: a[2] }, ago(a[2])),
                before && a[2] > before ? h('span', { class: 'fresh' }, t('dk_new')) : null,
              ),
            ),
          )
        : h('li', { class: 'wait' }, t('none')),
    );
  };
  const toggles = h(
    'div',
    { class: 'follows', role: 'group', 'aria-label': t('dk_follow') },
    FOLLOW.map((k) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(chosen.has(k)) }, t(`dk_a_${k}`));
      b.addEventListener('click', () => {
        if (!chosen.delete(k)) chosen.add(k);
        b.setAttribute('aria-pressed', String(chosen.has(k)));
        prefer('follow', [...chosen].join(',') || ' ');
        ring1();
      });
      return b;
    }),
  );

  // ── Algeria, the Maghreb, Egypt ──
  const lands = h('ul', { class: 'cards lead even' });
  const home = () =>
    lands.replaceChildren(
      ...['DZ', 'MA', 'TN', 'EG', 'LY', 'MR'].map((c) => {
        const l = sorted.filter((x) => x[4] === c && x[11] !== 4),
          within = (d: number) => l.filter((x) => Date.parse(x[6]) > Date.parse(D.at) - d * DAY).length;
        return h(
          'li',
          { class: c === 'DZ' ? 'dz' : '' },
          h('h3', null, flag(c), h('a', { href: c === 'DZ' ? path(lang, 'algeria') : placeUrl(c) }, place(c))),
          h(
            'dl',
            { class: 'nums' },
            (
              [
                [within(30), 'p_30'],
                [within(365), 'p_365'],
                [l.filter((x) => x[14].includes('vital')).length, 'dk_vital'],
                [l.filter((x) => x[11] === 1 || x[11] === 2).length, 'dk_backed'],
              ] as [number, Key][]
            ).map(([n, k]) => h('div', null, h('dt', null, t(k)), h('dd', null, num(n)))),
          ),
          l.length
            ? h(
                'ul',
                { class: 'mini-l' },
                l
                  .slice(0, 3)
                  .map((x) =>
                    h(
                      'li',
                      null,
                      h('button', { type: 'button', class: 'k', on: { click: () => open(x) } }, name(x)),
                      h('small', null, `${groupName(x[1])} · ${day(x[6])}`),
                    ),
                  ),
              )
            : h('p', { class: 'note' }, t('dk_calm')),
          l.length
            ? h(
                'p',
                { class: 'go' },
                h('button', { type: 'button', class: 'mini', on: { click: () => jump('c', c) } }, t('dk_seeall')),
              )
            : null,
        );
      }),
    );
  home();

  // ── groups ──
  const way = (a: number, b: number) => (a === b ? '=' : a > b ? `+${num(a - b)}` : `−${num(b - a)}`);
  const crews = grow<Crew>(
    (g) =>
      h(
        'tr',
        null,
        h('td', null, h('button', { type: 'button', class: 'k', on: { click: () => void crew(g) } }, groupName(g.g))),
        h('td', { class: 'r', 'data-h': `${t('p_7')}${colon}` }, `${num(g.n7)} (${way(g.n7, g.p7)})`),
        h('td', { class: 'r', 'data-h': `${t('p_30')}${colon}` }, `${num(g.n30)} (${way(g.n30, g.p30)})`),
        h('td', { class: 'r', 'data-h': `${t('p_365')}${colon}` }, num(g.n)),
        h('td', null, spark(g.m, HUE.ransom)),
        h(
          'td',
          { 'data-h': `${t('r_sectors')}${colon}` },
          g.sec
            .slice(0, 2)
            .map(([x]) => sector(lang, x))
            .join(', ') || '–',
        ),
        h(
          'td',
          { 'data-h': `${t('r_countries')}${colon}` },
          g.cc
            .slice(0, 3)
            .map(([c]) => place(c))
            .join(', ') || '–',
        ),
        h(
          'td',
          { 'data-h': `${t('dk_lastv')}${colon}` },
          g.v
            .slice(0, 2)
            .map((x) => x[1])
            .join(', ') || '–',
        ),
        h('td', { class: 'r', 'data-h': `${t('r_last')}${colon}` }, ago(g.last)),
      ),
    table([
      [t('k_group')],
      [t('p_7'), 'r'],
      [t('p_30'), 'r'],
      [t('p_365'), 'r'],
      [t('dk_monthly')],
      [t('r_sectors')],
      [t('r_countries')],
      [t('dk_lastv')],
      [t('r_last'), 'r'],
    ]),
    12,
  );
  crews.show(D.groups);

  // ── figures ──
  const R = D.d30,
    Y = D.d365;
  const sources = h(
    'ul',
    { class: 'feeds' },
    (['rlive', 'rlook', 'rpress'] as const).map((id) => {
      const x = health?.sources.find((q) => q.id === id),
        on = x?.state ?? (D.read[id] ? 'on' : 'down');
      return h(
        'li',
        { class: `is-${on}` },
        h('i'),
        h('b', null, t(id === 'rlive' ? 'dk_src_1' : id === 'rlook' ? 'dk_src_2' : 'dk_src_press')),
        h('span', null, t(`o_${on}` as Key)),
        h('small', null, D.read[id] ? t('dk_read', { t: ago(D.read[id]!), n: num(x?.every ?? 30) }) : t('dk_unread')),
      );
    }),
  );
  const nav = h(
    'nav',
    { class: 'jump', 'aria-label': t('dk_jump') },
    (
      [
        ['map', 'dk_map'],
        ['dz', 'dk_dz'],
        ['list', 'dk_list'],
        ['alerts', 'dk_alerts'],
        ['groups', 'dk_groups'],
        ['stats', 'dk_stats'],
        ['how', 'dk_how'],
      ] as [string, Key][]
    ).map(([id, k]) =>
      h(
        'button',
        {
          type: 'button',
          class: 'mini',
          on: { click: () => $(`#dk-${id}`)!.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }) },
        },
        t(k),
      ),
    ),
  );
  const head = (id: string, k: Key, sub?: string) => [
    h('h2', { class: 'sec', id: `dk-${id}` }, t(k)),
    sub ? h('p', { class: 'note' }, sub) : null,
  ];
  const rank = (title: Key, l: [string, number][], n: (x: string) => string, note: string, id?: string) =>
    figure(
      t(title),
      note,
      bars({
        rows: l.slice(0, 12).map(([k, v]) => ({ name: n(k), v, key: k })),
        color: HUE.ransom,
        val: num,
        pick: id ? (k) => jump(id, k, '30') : undefined,
      }),
      () => ({ head: [t(title), t('p_30')], rows: l.map(([k, v]) => [n(k), v]) }),
    );

  app.replaceChildren(
    h('p', { class: 'verdict claimed' }, t('dk_warn')),
    sources,
    hero(
      ['ransom', num(D.d1.n), t('dk_k1')],
      ['ransom', num(D.d7.n), t('p_7'), t('dk_vs7', { n: num(D.d7.prev) })],
      ['ransom', num(R.n), t('p_30'), t('r_vs', { n: num(R.prev) })],
      ['incident', num(R.st[1] + R.st[2]), t('dk_k4'), t('dk_k4_s', { a: num(R.st[1]), b: num(R.st[2]) })],
      ['ransom', R.zn ? size(R.z) : '–', t('dk_k5'), t('dk_k5_s', { n: num(R.zn), m: num(R.n) })],
    ),
    nav,
    h('div', { id: 'dk-map' }, theatre),
    ...(head('dz', 'dk_dz', t('dk_dz_s')) as Node[]),
    lands,
    ...(head('list', 'dk_list', t('dk_list_s')) as Node[]),
    f.el,
    saver(
      'leak-claims',
      () => ({
        head: 'id,published,detected,group,organisation,website,country,sector,claimed_bytes,claimed_data,severity,confidence,status,source,press'.split(
          ',',
        ),
        rows: shown.map((l) => [
          l[0],
          l[6],
          l[8],
          l[1],
          l[2],
          l[3],
          l[4],
          l[5],
          l[9],
          l[10].map((i) => NATURE[i]).join(' '),
          LEVELS[l[13]],
          l[12],
          STATE[l[11]],
          l[16][0]?.[1],
          l[17][0]?.[0],
        ]),
        stix: async () =>
          (await import('../lib/stix')).claims(
            shown
              .filter((l) => l[2] && l[11] !== 4)
              .map((l) => ({
                id: l[0],
                g: l[1],
                who: l[2]!,
                cc: l[4],
                sector: l[5],
                pub: l[6],
                status: STATE[l[11]],
                conf: l[12],
                url: l[16][0][1],
                src: SOURCE[l[16][0][0]],
              })),
          ),
      }),
      true,
    ),
    list.el,
    h('p', { class: 'note sec' }, t('r_remove')),
    ...(head('alerts', 'dk_alerts', t('dk_alerts_s')) as Node[]),
    toggles,
    count,
    bell,
    h(
      'p',
      { class: 'feedlinks' },
      h('span', null, t('dk_feeds')),
      (
        [
          ['leaks.atom', 'dk_f_all'],
          ['leaks-maghreb.atom', 'dk_f_mg'],
          ['leaks-vital.atom', 'dk_f_vital'],
        ] as [string, Key][]
      ).map(([u, k]) => h('a', { class: 'btn', href: `/v1/${u}` }, t(k))),
    ),
    h('p', { class: 'note' }, t('dk_feeds_s')),
    ...(head('groups', 'dk_groups', t('dk_groups_s')) as Node[]),
    crews.el,
    ...(head('stats', 'dk_stats', t('dk_stats_s')) as Node[]),
    h(
      'div',
      { class: 'grid2' },
      h(
        'div',
        { class: 'full' },
        figure(
          t('dk_daily'),
          `${t('p_365')}${widened(D.wide)}`,
          columns({
            label: t('n_ransom'),
            color: HUE.ransom,
            x: D.days,
            y: D.perDay,
            name: (i) => day(D.days[i]),
            tick: (i) => (i % 45 === 10 ? dayShort(D.days[i]) : null),
            val: num,
          }),
          () => ({
            head: [t('r_date'), t('n_ransom')],
            rows: D.days.map((d, i) => [day(d), D.perDay[i]] as [string, number]).reverse(),
          }),
        ),
      ),
      figure(
        t('dk_monthly'),
        `${t('p_365')}${widened(D.wide)}`,
        columns({
          label: t('n_ransom'),
          color: HUE.ransom,
          x: D.months,
          y: D.perMonth,
          name: (i) => month(D.months[i], true),
          tick: (i) => month(D.months[i]),
          val: num,
        }),
        () => ({
          head: [t('r_date'), t('n_ransom')],
          rows: D.months.map((m, i) => [month(m, true), D.perMonth[i]] as [string, number]).reverse(),
        }),
      ),
      figure(
        t('dk_split'),
        `${t('p_30')} · ${t('dk_split_s')}`,
        ring({
          label: t('dk_split'),
          rows: STATE.map((x, i) => ({ name: t(`dk_st_${x}` as Key), v: R.st[i], color: TONE[i] })).filter((x) => x.v),
          pct: (x) => pct(x, 1),
          val: num,
        }),
        () => ({ head: [t('o_state'), t('p_30')], rows: STATE.map((x, i) => [t(`dk_st_${x}` as Key), R.st[i]]) }),
      ),
      rank('r_countries', R.cc, place, `${t('p_30')} · ${t('r_missing', { n: num(R.noCc) })}`, 'c'),
      rank('r_sectors', R.sec, (x) => sector(lang, x), `${t('p_30')} · ${t('r_missing', { n: num(R.noSec) })}`, 's'),
      rank(
        'r_groups',
        D.groups.filter((g) => g.n30).map((g) => [g.g, g.n30]),
        groupName,
        t('p_30'),
        'g',
      ),
      rank('dk_data', R.data, (x) => t(`dk_n_${x}` as Key), `${t('p_30')} · ${t('dk_data_s')}`),
      h(
        'div',
        { class: 'full' },
        h(
          'p',
          { class: 'note' },
          t('dk_mix', { a: num(R.n), b: num(R.only[0]), c: num(R.only[1]), d: num(R.n - R.only[0] - R.only[1]) }),
          ' ',
          t('dk_vol12', { z: Y.z ? size(Y.z) : '–', n: num(Y.zn), m: num(Y.n) }),
        ),
      ),
    ),
    ...(head('how', 'dk_how') as Node[]),
    h(
      'ul',
      { class: 'dots terms' },
      (['dk_m1', 'dk_m2', 'dk_m3', 'dk_m4', 'dk_m5', 'dk_m6', 'dk_m7'] as Key[]).map((k) => h('li', null, t(k))),
    ),
  );

  st = new Stage(canvas, hit, true);
  if (!st.globe.ok) {
    st = null;
    theatre.querySelector('.plan')!.replaceChildren(h('p', { class: 'empty' }, t('nogl')));
  } else {
    st.onpick = (cc) => f.set('c', cc && cc !== st!.picked && D.d365.cc.some((x) => x[0] === cc) ? cc : '');
    st.onhover = (cc, x, y) => {
      if (!cc) return hideTip();
      const l = view.filter((v) => v[4] === cc);
      showTip(
        x,
        y - 6,
        place(cc),
        [t('n_ransom'), num(l.length), RED],
        ...(l.length
          ? ([
              [t('dk_backed'), num(l.filter((v) => v[11] === 1 || v[11] === 2).length), TONE[1]],
              [
                t('r_sectors'),
                top3(
                  l,
                  (v) => v[5],
                  (k) => sector(lang, k),
                ) || '–',
              ],
              [t('r_groups'), top3(l, (v) => v[1], groupName)],
            ] as [string, string, string?][])
          : []),
      );
    };
  }
  ring1();
  await draw();
  const from = () => {
    const x = decodeURIComponent(location.hash.slice(1));
    if (/^r[wk]-[a-f\d]{14}$/.test(x)) void find(x);
    else if (x.startsWith('g=')) void crew(D.groups.find((g) => g.g === x.slice(2)));
  };
  try {
    from();
  } catch {}
  addEventListener('hashchange', () => {
    try {
      from();
    } catch {}
  });
  watch<Leaks>('leaks.json', (x) => {
    const old = new Set(all.keys());
    D = x;
    put(x.rows);
    sort();
    stamp();
    home();
    ring1();
    void draw().then(() => {
      if (!calm) for (const l of x.rows.filter((r) => !old.has(r[0])).slice(0, 12)) if (l[4]) st?.ping(l[4]);
    });
  });
}
