/** Twelve sectors, for the world, one of its regions or Algeria: the same questions each time, answered with what is recorded. */
import { load, type Alerts, type Claim, type Sector, type Sectors, moment } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { bars, columns, figure, spark } from '../lib/charts';
import { groupName, sevTag } from '../lib/events';
import { ago, day, HUE, lang, month, num, place, SOURCE, t } from '../lib/fmt';
import { likes, prefer } from '../lib/prefs';
import { saver } from '../lib/save';
import { grow, hero, table } from '../lib/table';
import { path, type Key } from '../../i18n';
import { heading, sheet } from './warning';

const ZONES: [string, Key][] = [
  ['world', 'v_world'],
  ['dz', 'algeria'],
  ['maghreb', 'af_mg'],
  ['nafrica', 'se_nafrica'],
  ['africa', 'se_africa'],
  ['mideast', 'se_mideast'],
  ['europe', 'se_europe'],
  ['namerica', 'se_namerica'],
  ['latin', 'se_latin'],
  ['asia', 'se_asia'],
  ['apac', 'se_apac'],
];
/** What the list does not say, and how it is worked out here. */
const NOTES = ['telecom', 'critical', 'pharma', 'defence', 'government'];
export default async function (app: HTMLElement) {
  const [D, W] = await Promise.all([load<Sectors>('sectors.json'), load<Alerts>('warning.json').catch(() => null)]);
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const ids = Object.keys(D.fields),
    land: Record<string, Set<string> | null> = {
      ...Object.fromEntries(Object.entries(D.zones).map(([k, l]) => [k, new Set(l)])),
      world: null,
      dz: new Set(['DZ']),
    },
    name = (k: string) => t(`se_${k}` as Key),
    ask = new URLSearchParams(location.search);
  let at = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'health',
    zone = ZONES.find(([z]) => z === (ask.get('zone') ?? likes('zone')))?.[0] ?? 'world';
  const total = (x: Sector) => (land[zone] ? x.cc.reduce((n, [c, v]) => n + (land[zone]!.has(c) ? v : 0), 0) : x.n365);
  const tabs = h('div', { class: 'fields', role: 'group', 'aria-label': t('se_pick') }),
    zones = h('div', { class: 'seg wide', role: 'group', 'aria-label': t('wr_zone') }),
    body = h('div', { class: 'dossier' });
  const list = grow<Claim>(
    (c) =>
      h(
        'tr',
        null,
        h('td', null, day(c[1])),
        h('td', { class: 'cut' }, h('strong', null, c[4] ?? t('r_masked'))),
        h('td', null, c[6] ? place(c[6]) : '–'),
        h('td', null, h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(c[3])}` }, groupName(c[3]))),
        h('td', { class: 'go' }, c[8] ? out(c[8], t('seen_ref')) : null, c[9] ? out(c[9], t('k_press')) : null),
      ),
    table([[t('r_date')], [t('k_who')], [t('f_country')], [t('k_group')], [t('source')]]),
    15,
  );
  let shown: Claim[] = [];
  const save = saver('sector-claims', () => ({
    head: 'published,attacked,organisation,website,country,sector,group,status,url'.split(','),
    rows: shown.map((c) => [c[1], c[2], c[4], c[5], c[6], c[7], c[3], 'claimed', c[8]]),
  }));
  const part = (title: string, note: string | null, ...kids: (Node | null)[]) =>
    h('section', { class: 'part' }, h('h3', null, title), note ? h('p', { class: 'note' }, note) : null, ...kids);
  const none = (k: Key = 'se_none') => h('p', { class: 'empty' }, t(k));
  function draw() {
    const x = D.fields[at],
      in_ = land[zone],
      here = <T>(l: T[], cc: (y: T) => string | null) => (in_ ? l.filter((y) => in_.has(cc(y) ?? '')) : l),
      place_ = t(ZONES.find(([z]) => z === zone)![1]);
    fill(
      tabs,
      ids.map((k) => {
        const y = D.fields[k];
        return h(
          'button',
          { type: 'button', 'aria-pressed': String(k === at), on: { click: () => go(k) } },
          h('b', null, name(k)),
          h('span', null, num(total(y)), ' ', h('small', null, t('se_12'))),
          in_ ? null : spark(y.by, HUE.ransom, 110, 26),
        );
      }),
    );
    fill(
      zones,
      ZONES.map(([z, k]) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(z === zone),
            on: { click: () => ((zone = z), prefer('zone', z), draw()) },
          },
          t(k),
        ),
      ),
    );
    shown = here(x.claims, (c) => c[6]);
    const press = here(x.press, (p) => p[3]),
      news = here(x.news, (n) => n[3]),
      // Every claim of Algeria is in the file; a region has its own figures, since only its latest claims are.
      z = zone === 'dz' ? null : x.z[zone],
      by = z ? z[2] : in_ ? D.months.map((m) => shown.filter((c) => c[1].startsWith(m)).length) : x.by,
      since = new Date(moment() - 30 * 864e5).toISOString(),
      n30 = z ? z[0] : in_ ? shown.filter((c) => c[1] > since).length : x.n30,
      tally = (f: (c: Claim) => string | null) => {
        const m = new Map<string, number>();
        for (const c of shown) if (f(c)) m.set(f(c)!, (m.get(f(c)!) ?? 0) + 1);
        return [...m].sort((a, b) => b[1] - a[1]);
      },
      groups = z ? z[3] : in_ ? tally((c) => c[3]) : x.g,
      lands = in_ ? x.cc.filter(([c]) => in_.has(c)) : x.cc,
      move = x.p30 ? Math.round((x.n30 / x.p30 - 1) * 100) : null,
      alerts = in_ ? [] : x.alerts.flatMap((id) => W?.rows.find((w) => w.id === id) ?? []);
    fill(
      body,
      h('h2', null, `${name(at)} · ${place_}`),
      NOTES.includes(at) ? h('p', { class: 'note' }, t(`se_n_${at}` as Key)) : null,
      hero(
        [
          'ransom',
          num(n30),
          t('n_ransom'),
          in_ || move === null ? t('p_30') : `${t('p_30')} · \u200e${move > 0 ? '+' : ''}${num(move)} %`,
        ],
        ['ransom', num(total(x)), t('n_ransom'), t('p_365')],
        ['incident', num(z ? z[4] : in_ ? press.length : x.inc), t('l_press'), t('p_365')],
        ['ot', num(x.adv), t('se_adv'), t('v_world')],
        ['apt', num(x.actors.length), t('se_groups'), t('v_world')],
      ),
      h('p', { class: 'verdict' }, t('st_claimed')),
      alerts.length
        ? part(
            t('wr_list'),
            null,
            h(
              'ul',
              { class: 'lines' },
              alerts.map((w) =>
                h(
                  'li',
                  null,
                  sevTag(w),
                  h('button', { type: 'button', on: { click: () => sheet(w) } }, heading(w)),
                  h('small', null, day(w.at)),
                ),
              ),
            ),
          )
        : null,
      total(x)
        ? h(
            'div',
            { class: 'grid2' },
            figure(
              t('se_trend'),
              `${t('n_ransom')} · ${t('p_365')}`,
              columns({
                label: t('n_ransom'),
                color: HUE.ransom,
                x: D.months,
                y: by,
                name: (i) => month(D.months[i], true),
                tick: (i) => (i % 2 ? null : month(D.months[i])),
                val: num,
              }),
              () => ({
                head: [t('r_date'), t('n_ransom')],
                rows: D.months.map((m, i) => [month(m, true), by[i]]).reverse(),
              }),
            ),
            figure(
              t('r_groups'),
              `${t('n_ransom')} · ${t('p_365')}`,
              bars({
                rows: groups.slice(0, 8).map(([g, v]) => ({ name: groupName(g), v })),
                color: HUE.ransom,
                val: num,
              }),
              () => ({ head: [t('k_group'), t('n_ransom')], rows: groups.map(([g, n]) => [groupName(g), n]) }),
            ),
            zone === 'dz'
              ? null
              : figure(
                  t('r_countries'),
                  `${t('n_ransom')} · ${t('p_365')}`,
                  bars({
                    rows: lands.slice(0, 8).map(([c, v]) => ({ name: place(c), v, key: c })),
                    color: HUE.ransom,
                    val: num,
                  }),
                  () => ({ head: [t('f_country'), t('n_ransom')], rows: lands.map(([c, n]) => [place(c), n]) }),
                ),
          )
        : none('se_quiet'),
      part(
        t('af_press'),
        t('se_press_s'),
        press.length
          ? h(
              'ul',
              { class: 'reads two' },
              press
                .slice(0, 16)
                .map(([d, title, url, cc]) =>
                  h(
                    'li',
                    null,
                    out(url, title),
                    h('small', null, [cc && place(cc), day(d)].filter(Boolean).join(' · ')),
                  ),
                ),
            )
          : none(),
      ),
      part(
        t('se_flaws'),
        t('se_flaws_s'),
        x.vulns.length
          ? h(
              'ul',
              { class: 'lines flaws' },
              x.vulns.map(([c, p, d, s, why]) =>
                h(
                  'li',
                  null,
                  h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${c}` }, c),
                  h('span', null, h('strong', null, p), s == null ? '' : ` · CVSS ${num(s)}`),
                  h('small', null, why.map(([k, n]) => t(`se_v_${k}` as Key, { x: n })).join(' · ')),
                  d ? h('time', { datetime: d }, day(d)) : null,
                ),
              ),
            )
          : none(),
      ),
      h(
        'div',
        { class: 'grid2' },
        part(
          t('se_groups'),
          t('se_groups_s'),
          x.actors.length
            ? h(
                'p',
                { class: 'chips' },
                x.actors.slice(0, 40).map(([id, n]) => h('a', { href: `${path(lang, 'actors')}#${id}` }, n)),
              )
            : none(),
        ),
        part(
          t('se_camps'),
          t('se_camps_s'),
          x.camps.length
            ? h(
                'ul',
                { class: 'reads' },
                x.camps.map(([id, n, from, to]) =>
                  h(
                    'li',
                    null,
                    h('a', { href: `${path(lang, 'campaigns')}#${id}` }, n),
                    h('small', null, [from, to].filter(Boolean).join(' → ')),
                  ),
                ),
              )
            : none(),
        ),
      ),
      news.length
        ? part(
            t('se_news'),
            null,
            h(
              'ul',
              { class: 'reads two' },
              news.map(([d, title, url, , src]) =>
                h('li', null, out(url, title), h('small', null, `${SOURCE[src] ?? src} · ${day(d)}`)),
              ),
            ),
          )
        : null,
      shown.length ? part(t('se_claims'), shown.length < total(x) ? t('se_last') : null, save, list.el) : null,
    );
    list.show(shown);
  }
  function go(k: string) {
    at = k;
    history.replaceState(null, '', `${location.pathname}${location.search}#${k}`);
    draw();
  }
  app.replaceChildren(zones, tabs, body);
  draw();
  addEventListener('hashchange', () => {
    const k = location.hash.slice(1);
    if (ids.includes(k) && k !== at) go(k);
  });
}
