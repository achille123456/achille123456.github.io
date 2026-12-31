import { follow, keep } from '../lib/shelf';
import { gangPath, path, sector, slugOf } from '../../i18n';
import { bars, columns, figure, spark } from '../lib/charts';
import {
  load,
  watch,
  type Campaigns,
  type Claim,
  type Group,
  type Knowledge,
  type Mal,
  type Ransom,
  type Series,
  moment,
} from '../lib/data';
import { saver } from '../lib/save';
import { $, h, out } from '../lib/dom';
import { dialog, facts, groupName } from '../lib/events';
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
  settled,
  t,
  when,
  widened,
} from '../lib/fmt';
import { victims } from '../scenes';
import { filters, fold, grow, hero, table } from '../lib/table';

export default async function (app: HTMLElement) {
  const [R, S] = await Promise.all([load<Ransom>('ransomware.json'), load<Series>('series.json')]),
    months = [...R.months].reverse();
  let at = '';
  const read = async (m: string, fresh = false) => {
    const x = await load<{ at: string; rows: Claim[] }>(`victims/${m}.json`, { fresh });
    if (m === months[0]) at = x.at;
    return x.rows;
  };
  const kept = new Map<string, Claim[]>();
  await Promise.all(months.slice(0, 2).map(async (m) => kept.set(m, await read(m))));
  $('#stamp')!.textContent = t('updated', { t: ago(at) });

  // ── every organisation named ──
  const open = (c: Claim) =>
    dialog(
      c[4] ?? t('r_masked'),
      h('p', { class: 'verdict claimed' }, t('st_claimed')),
      facts([
        [t('k_group'), groupName(c[3])],
        [t('k_site'), c[5]],
        [t('k_where'), c[6] ? h('a', { href: placeUrl(c[6]) }, place(c[6])) : t('k_none')],
        [t('k_sector'), c[7] ? sector(lang, c[7]) : t('k_none')],
        [t('k_at'), when(c[2])],
        [t('k_pub'), when(c[1])],
        [t('k_id'), h('code', null, c[0])],
      ]),
      h('p', { class: 'note' }, c[4] ? t('k_named') : t('k_nameless')),
      h('p', { class: 'go' }, c[8] ? out(c[8], t('k_original')) : null, c[9] ? out(c[9], t('k_press')) : null),
    );
  const list = grow<Claim>(
    (c) =>
      h(
        'tr',
        null,
        h(
          'td',
          { class: 'cut' },
          h('button', { type: 'button', class: 'k', on: { click: () => open(c) } }, c[4] ?? t('r_masked')),
          c[5] ? h('div', { class: 'note' }, c[5]) : null,
        ),
        h('td', { 'data-h': `${t('k_group')}${colon}` }, groupName(c[3])),
        h('td', null, c[6] ? place(c[6]) : '–'),
        h('td', null, c[7] ? sector(lang, c[7]) : '–'),
        h(
          'td',
          { class: 'r' },
          h('time', { datetime: c[1], title: when(c[1]) }, ago(c[1])),
          c[9] ? h('div', { class: 'note' }, t('r_inpress')) : null,
        ),
      ),
    table([[t('k_who')], [t('k_group')], [t('f_country')], [t('k_sector')], [t('r_date'), 'r']]),
  );
  const opt = (l: string[], n: (x: string) => string) =>
    l.map((x) => [x, n(x)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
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
          ...(R.files?.length
            ? [
                ...[...new Set([...months.map((m) => m.slice(0, 4)), ...R.files])]
                  .sort()
                  .reverse()
                  .map((y) => [`y${y}`, y] as [string, string]),
                ['all', t('r_since', { y: R.files[0] })] as [string, string],
              ]
            : []),
        ],
      },
      {
        id: 'g',
        label: t('k_group'),
        options: [['', t('all')], ...opt([...new Set([...R.groups.map((g) => g.g), ...(R.old ?? [])])], groupName)],
      },
      {
        id: 'c',
        label: t('f_country'),
        options: [['', t('all')], ...opt([...new Set([...R.cc365, ...(R.ccAll ?? [])].map((c) => c[0]))], place)],
      },
      {
        id: 's',
        label: t('k_sector'),
        options: [
          ['', t('all')],
          ...opt(
            R.sec365.map((c) => c[0]),
            (x) => sector(lang, x),
          ),
        ],
      },
    ],
    draw,
  );
  let shown: Claim[] = [];
  async function draw(v = f.read()) {
    const year = /^y\d{4}$/.test(v.p) ? v.p.slice(1) : '',
      whole = v.p === 'all',
      days = Number(v.p) || 0,
      need = year
        ? [...months, ...(R.files ?? [])].filter((m) => m.startsWith(year))
        : whole
          ? [...months, ...(R.files ?? []).slice().reverse()]
          : months.slice(0, days > 90 ? 12 : days > 30 ? 4 : 2),
      miss = need.filter((m) => !kept.has(m));
    if (miss.length) {
      f.say(t('r_deep'));
      // A year that did not come is not remembered as an empty one: the next try asks again.
      await Promise.all(
        miss.map((m) =>
          read(m).then(
            (x) => void kept.set(m, x),
            () => {},
          ),
        ),
      );
      if (JSON.stringify(f.read()) !== JSON.stringify(v)) return;
    }
    const since = moment() - days * 864e5,
      q = fold(v.q),
      all = need.flatMap((m) => kept.get(m) ?? []).filter((c) => !days || Date.parse(c[1]) >= since);
    const l = all.filter(
      (c) =>
        (!v.g || c[3] === v.g) &&
        (!v.c || c[6] === v.c) &&
        (!v.s || c[7] === v.s) &&
        (!q ||
          fold(
            `${c[4] ?? ''} ${c[5] ?? ''} ${c[3]} ${c[6] ? place(c[6]) : ''} ${c[7] ? sector(lang, c[7]) : ''}`,
          ).includes(q)),
    );
    shown = l;
    f.count(l.length, all.length);
    list.show(l);
  }
  const jump = (id: string, v: string) => {
    f.set('p', '365');
    f.set(id, v);
    f.el.scrollIntoView({ block: 'start' });
  };

  // ── groups ──
  const file = async (g: Group) => {
    history.replaceState(null, '', `${location.pathname}${location.search}#${encodeURIComponent(g.g)}`);
    const [K, C, M] = await Promise.all([
        load<Knowledge>('actors.json'),
        load<Campaigns>('campaigns.json'),
        load<{ rows: Mal[] }>('malware.json'),
      ]),
      k = g.att ? K.actors.find((a) => a.id === g.att) : null,
      fam = M.rows.filter((m) => m[9] === g.g),
      names = new Set(fam.map((m) => m[0])),
      camps = C.camps.filter((c) => k && c.g.includes(k.id)),
      reps = C.reports.filter((x) => (k && x.act?.includes(k.id)) || x.mal?.some((m) => names.has(m)));
    const chips = (l: Node[]) => l.length > 0 && h('p', { class: 'chips' }, l);
    dialog(
      groupName(g.g),
      h(
        'p',
        { class: 'acts' },
        follow('g', g.g, groupName(g.g)),
        keep(`g:${g.g}`, groupName(g.g), `${path(lang, 'ransomware')}#${encodeURIComponent(g.g)}`),
        settled(g.first) && slugOf(g.g) ? h('a', { class: 'mini', href: gangPath(lang, g.g) }, t('flp_page')) : null,
      ),
      h('p', { class: 'verdict claimed' }, t('st_claimed')),
      g.what ? h('p', { lang: 'en' }, g.what) : null,
      facts([
        [t('a_alias'), [...new Set([...(k?.alias ?? []), ...fam.flatMap((m) => m[2])])].slice(0, 12).join(', ')],
        [t('n_ransom'), t('r_spans', { a: num(g.n7), b: num(g.n30), c: num(g.n90), d: num(g.n) })],
        [t('r_first'), day(g.first)],
        [t('r_last'), day(g.last)],
        [t('r_countries'), g.cc.map(([c, n]) => `${place(c)} (${n})`).join(', ')],
        [t('r_sectors'), g.sec.map(([x, n]) => `${sector(lang, x)} (${n})`).join(', ')],
        [
          t('k_mal'),
          chips(
            fam.map((m) => h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(m[0])}` }, groupName(m[0]))),
          ),
        ],
        [t('r_known'), k && h('a', { href: `${path(lang, 'actors')}#${k.id}` }, k.name)],
        [
          t('campaigns'),
          chips(camps.map((c) => h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, c.name))) || t('r_nocamp'),
        ],
        [
          t('ca_recent'),
          chips(
            reps
              .slice(0, 8)
              .map((x) => h('a', { href: `${path(lang, 'campaigns')}#${encodeURIComponent(x.id)}` }, x.title)),
          ),
        ],
      ]),
      columns({
        label: t('n_ransom'),
        color: HUE.ransom,
        x: R.months,
        y: g.m,
        height: 120,
        name: (i) => month(R.months[i], true),
        tick: (i) => (i % 2 ? null : month(R.months[i])),
        val: num,
      }),
      g.ttp
        ? h(
            'div',
            null,
            h('h3', null, t('r_ttp')),
            h(
              'p',
              { class: 'chips' },
              g.ttp.map((x) => h('a', { class: 'mono', href: `${path(lang, 'matrix')}#${x}` }, x)),
            ),
          )
        : null,
      h(
        'p',
        { class: 'go' },
        h(
          'button',
          {
            type: 'button',
            class: 'mini',
            on: {
              click: (e: Event) => {
                (e.currentTarget as Element).closest('dialog')!.close();
                jump('g', g.g);
              },
            },
          },
          t('r_victims'),
        ),
        g.url ? out(g.url, t('seen_ref')) : null,
        k ? out(k.url, t('r_known')) : null,
      ),
    );
  };
  // ── two to four groups next to each other, always on the same scale
  const chosen = new Set(R.groups.slice(0, 3).map((g) => g.g)),
    versus = h('div', { class: 'versus' });
  const compare = () => {
    const l = R.groups.filter((g) => chosen.has(g.g)),
      top = Math.max(...l.flatMap((g) => g.m), 1);
    versus.replaceChildren(
      ...l.map((g) =>
        h(
          'section',
          { class: 'box' },
          h(
            'header',
            null,
            h(
              'h2',
              null,
              h('button', { type: 'button', class: 'k', on: { click: () => void file(g) } }, groupName(g.g)),
            ),
            h('p', null, t('r_spans', { a: num(g.n7), b: num(g.n30), c: num(g.n90), d: num(g.n) })),
          ),
          columns({
            label: groupName(g.g),
            color: HUE.ransom,
            x: R.months,
            y: g.m,
            max: top,
            height: 130,
            name: (i) => month(R.months[i], true),
            tick: (i) => (i % 3 ? null : month(R.months[i])),
            val: num,
          }),
          facts([
            [
              t('r_countries'),
              g.cc
                .slice(0, 3)
                .map(([c, n]) => `${place(c)} (${n})`)
                .join(', '),
            ],
            [
              t('r_sectors'),
              g.sec
                .slice(0, 3)
                .map(([x, n]) => `${sector(lang, x)} (${n})`)
                .join(', '),
            ],
          ]),
        ),
      ),
    );
  };
  const box = (g: Group) => {
    const i = h('input', {
      type: 'checkbox',
      checked: chosen.has(g.g),
      'aria-label': t('r_put', { g: groupName(g.g) }),
    });
    i.addEventListener('change', () => {
      if (!i.checked) chosen.delete(g.g);
      else if (chosen.size < 4) chosen.add(g.g);
      else i.checked = false;
      compare();
    });
    return i;
  };
  compare();
  const act = R.groups.filter((g) => g.n30).slice(0, 24);
  const way = (g: Group) =>
    g.n30 === g.p30 ? '=' : g.n30 > g.p30 ? `+${num(g.n30 - g.p30)}` : `−${num(g.p30 - g.n30)}`;
  const groups = grow<Group>(
    (g) =>
      h(
        'tr',
        null,
        h('td', { class: 'tick' }, box(g)),
        h('td', null, h('button', { type: 'button', class: 'k', on: { click: () => void file(g) } }, groupName(g.g))),
        h('td', { class: 'r', 'data-h': `${t('p_7')}${colon}` }, num(g.n7)),
        h('td', { class: 'r', 'data-h': `${t('p_30')}${colon}` }, num(g.n30)),
        h('td', { class: 'r', 'data-h': `${t('r_way')}${colon}` }, way(g)),
        h('td', { class: 'r', 'data-h': `${t('p_90')}${colon}` }, num(g.n90)),
        h('td', { class: 'r', 'data-h': `${t('r_12m')}${colon}` }, num(g.n)),
        h('td', null, spark(g.m, HUE.ransom)),
        h(
          'td',
          { 'data-h': `${t('r_countries')}${colon}` },
          g.cc
            .slice(0, 3)
            .map((c) => place(c[0]))
            .join(', '),
        ),
        h('td', { class: 'r', 'data-h': `${t('r_last')}${colon}` }, ago(g.last)),
      ),
    table([
      [t('r_cmp')],
      [t('k_group')],
      [t('p_7'), 'r'],
      [t('p_30'), 'r'],
      [t('r_way'), 'r'],
      [t('p_90'), 'r'],
      [t('r_12m'), 'r'],
      [t('r_curve')],
      [t('r_countries')],
      [t('r_last'), 'r'],
    ]),
    12,
  );
  groups.show(R.groups);

  app.replaceChildren(
    hero(
      ['ransom', num(R.d1), `${t('n_ransom')}, ${t('p_1')}`],
      ['ransom', num(R.d7), t('p_7')],
      ['ransom', num(R.d30), t('p_30'), t('r_vs', { n: num(R.p30) })],
      [
        'ransom',
        num(R.total),
        t('p_365'),
        R.all && R.files?.length ? `${num(R.all)} ${t('r_since', { y: R.files[0] })}` : null,
      ],
      ['incident', pct(R.press / Math.max(1, R.d30), 1), t('r_press'), t('r_press_s')],
    ),
    h('h2', { class: 'sec' }, t('r_victims')),
    f.el,
    saver('ransomware-claims', () => ({
      head: 'id,published,attacked,group,organisation,website,country,sector,status,url,press'.split(','),
      rows: shown.map((c) => [c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], 'claimed', c[8], c[9]]),
    })),
    list.el,
    h('p', { class: 'note sec' }, t('r_remove')),
    h(
      'div',
      { class: 'grid2' },
      h(
        'div',
        { class: 'full' },
        figure(
          t('r_daily'),
          `${t('unv')}${widened(R.wide)}`,
          columns({
            label: t('n_ransom'),
            color: HUE.ransom,
            x: S.days,
            y: S.ransom,
            name: (i) => day(S.days[i]),
            tick: (i) => (i % 45 === 10 ? dayShort(S.days[i]) : null),
            val: num,
          }),
          () => ({
            head: [t('r_date'), t('n_ransom')],
            rows: S.days.map((d, i) => [day(d), S.ransom[i]] as [string, number]).reverse(),
          }),
        ),
      ),
      R.years && R.files?.length
        ? h(
            'div',
            { class: 'full' },
            figure(
              t('r_years'),
              t('r_years_s'),
              columns({
                label: t('n_ransom'),
                color: HUE.ransom,
                x: R.years.map((y) => y[0]),
                y: R.years.map((y) => y[1]),
                name: (i) => R.years![i][0],
                tick: (i) => R.years![i][0],
                val: num,
              }),
              () => ({ head: [t('r_year'), t('n_ransom')], rows: [...R.years!].reverse().map(([y, n]) => [y, n]) }),
            ),
          )
        : null,
      figure(
        t('r_countries'),
        `${t('p_30')} · ${t('r_missing', { n: num(R.noCountry30) })}`,
        bars({
          rows: R.cc30.slice(0, 12).map(([c, v]) => ({ name: place(c), v, key: c })),
          color: HUE.ransom,
          val: num,
          pick: (c) => jump('c', c),
        }),
        () => ({ head: [t('f_country'), t('p_30')], rows: R.cc30.map(([c, n]) => [place(c), n]) }),
      ),
      figure(
        t('r_sectors'),
        `${t('p_30')} · ${t('r_missing', { n: num(R.noSector30) })}`,
        bars({
          rows: R.sec30.slice(0, 12).map(([c, v]) => ({ name: sector(lang, c), v, key: c })),
          color: HUE.ransom,
          val: num,
          pick: (c) => jump('s', c),
        }),
        () => ({ head: [t('k_sector'), t('p_30')], rows: R.sec30.map(([c, n]) => [sector(lang, c), n]) }),
      ),
    ),
    h('h2', { class: 'sec' }, `${t('r_groups')} (${num(act.length && R.groups.filter((g) => g.n30).length)})`),
    h('p', { class: 'note' }, t('r_cmp_s')),
    versus,
    groups.el,
  );
  const from = () => {
    try {
      const g = R.groups.find((x) => x.g === decodeURIComponent(location.hash.slice(1)));
      if (g) void file(g);
    } catch {}
  };
  from();
  addEventListener('hashchange', from);
  void draw();
  const cloud = () =>
    void victims(
      months.slice(0, 3).flatMap((m) => kept.get(m) ?? []),
      open,
    );
  if (months[2])
    await read(months[2]).then(
      (x) => kept.set(months[2], x),
      () => {},
    );
  cloud();
  watch<{ at: string; rows: Claim[] }>(`victims/${months[0]}.json`, (x) => {
    kept.set(months[0], x.rows);
    at = x.at;
    $('#stamp')!.textContent = t('updated', { t: ago(at) });
    void draw();
    cloud();
  });
}
