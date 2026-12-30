import { sector } from '../../i18n';
import { bars, columns, figure, spark } from '../lib/charts';
import { load, watch, type Claim, type Group, type Knowledge, type Ransom, type Series } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts, groupName } from '../lib/events';
import { ago, day, dayShort, HUE, lang, month, num, pct, place, placeUrl, t, when } from '../lib/fmt';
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
        [t('source'), 'ransomware.live'],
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
        h('td', { 'data-h': `${t('k_group')}:` }, groupName(c[3])),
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
        ],
      },
      {
        id: 'g',
        label: t('k_group'),
        options: [
          ['', t('all')],
          ...opt(
            R.groups.map((g) => g.g),
            groupName,
          ),
        ],
      },
      {
        id: 'c',
        label: t('f_country'),
        options: [
          ['', t('all')],
          ...opt(
            R.cc365.map((c) => c[0]),
            place,
          ),
        ],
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
  async function draw(v = f.read()) {
    const need = Number(v.p) > 90 ? 12 : Number(v.p) > 30 ? 4 : 2,
      miss = months.slice(0, need).filter((m) => !kept.has(m));
    if (miss.length) {
      f.say(t('r_deep'));
      await Promise.all(miss.map(async (m) => kept.set(m, await read(m).catch(() => []))));
      if (JSON.stringify(f.read()) !== JSON.stringify(v)) return;
    }
    const since = Date.now() - Number(v.p) * 864e5,
      q = fold(v.q),
      all = months
        .slice(0, need)
        .flatMap((m) => kept.get(m) ?? [])
        .filter((c) => Date.parse(c[1]) >= since);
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
    const k = g.att ? (await load<Knowledge>('actors.json')).actors.find((a) => a.id === g.att) : null;
    dialog(
      groupName(g.g),
      g.what ? h('p', null, g.what) : null,
      facts([
        [t('p_30'), num(g.n30)],
        [t('r_12m'), num(g.n)],
        [t('r_last'), day(g.last)],
        [t('r_countries'), g.cc.map(([c, n]) => `${place(c)} (${n})`).join(', ')],
        [t('r_sectors'), g.sec.map(([x, n]) => `${sector(lang, x)} (${n})`).join(', ')],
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
              g.ttp.map((x) =>
                h(
                  'a',
                  {
                    href: `https://attack.mitre.org/techniques/${x.replace('.', '/')}/`,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  },
                  x,
                ),
              ),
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
        g.url ? out(g.url, 'ransomware.live') : null,
        k ? out(k.url, t('r_known')) : null,
      ),
    );
  };
  const act = R.groups.filter((g) => g.n30).slice(0, 24);
  const groups = grow<Group>(
    (g) =>
      h(
        'tr',
        null,
        h('td', null, h('button', { type: 'button', class: 'k', on: { click: () => void file(g) } }, groupName(g.g))),
        h('td', { class: 'r', 'data-h': `${t('p_30')}:` }, num(g.n30)),
        h('td', { class: 'r', 'data-h': `${t('r_12m')}:` }, num(g.n)),
        h('td', null, spark(g.m, HUE.ransom)),
        h(
          'td',
          { 'data-h': `${t('r_countries')}:` },
          g.cc
            .slice(0, 3)
            .map((c) => place(c[0]))
            .join(', '),
        ),
        h('td', { class: 'r', 'data-h': `${t('r_last')}:` }, ago(g.last)),
      ),
    table([
      [t('k_group')],
      [t('p_30'), 'r'],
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
      ['ransom', num(R.total), t('p_365')],
      ['incident', pct(R.press / Math.max(1, R.d30), 1), t('r_press'), t('r_press_s')],
    ),
    h('h2', { class: 'sec' }, t('r_victims')),
    f.el,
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
          'ransomware.live',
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
    groups.el,
  );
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
