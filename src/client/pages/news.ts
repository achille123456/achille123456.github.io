import { bars, figure } from '../lib/charts';
import { load, watch, type News, type Summary, moment } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { colon, ago, HUE, lang, num, place, SOURCE, t, when } from '../lib/fmt';
import { filters, fold, grow, hero } from '../lib/table';
import { headlines } from '../scenes';
import { path, type Key } from '../../i18n';
const SUBJECTS = [
  'ransomware',
  'breach',
  'attack',
  'malware',
  'phishing',
  'vuln',
  'apt',
  'ddos',
  'infra',
  'supply',
  'law',
  'other',
] as const;
export const subject = (k: string) => t(`nc_${k}` as Key);
export const subjects = (n: News) => (n.cat.length ? n.cat : ['other']);
export const article = (n: News, open: (n: News) => void) =>
  h(
    'li',
    { class: 'art' },
    h(
      'p',
      { class: 'l1' },
      h('b', null, SOURCE[n.src] ?? n.src),
      h('time', { datetime: n.at, title: when(n.at) }, ago(n.at)),
      n.lang !== lang ? h('span', { class: 'lng' }, n.lang.toUpperCase()) : null,
    ),
    h('h2', null, out(n.url, n.title)),
    h(
      'p',
      { class: 'chips' },
      subjects(n).map((k) => h('span', null, subject(k))),
      n.cc ? h('span', { title: t('w_cc') }, place(n.cc)) : null,
      h(
        'button',
        { type: 'button', 'aria-label': `${t('details')}${colon} ${n.title}`, on: { click: () => open(n) } },
        t('details'),
      ),
    ),
  );
export const show = (n: News) =>
  void dialog(
    n.title,
    facts([
      [t('w_media'), SOURCE[n.src] ?? n.src],
      [t('k_pub'), when(n.at)],
      [t('w_cat'), subjects(n).map(subject).join(', ')],
      [t('w_cc'), n.cc && place(n.cc)],
      [t('w_lang'), n.lang === 'fr' ? 'Français' : 'English'],
      [
        t('w_flaws'),
        !!n.cves?.length &&
          h(
            'span',
            { class: 'chips' },
            n.cves.map((c) => h('a', { href: `${path(lang, 'vulns')}#${c}` }, c)),
          ),
      ],
    ]),
    n.also.length
      ? h(
          'div',
          null,
          h('h3', null, t('w_also')),
          h(
            'ul',
            null,
            n.also.map(([s, u]) => h('li', null, out(u, SOURCE[s] ?? s))),
          ),
        )
      : null,
    h('p', { class: 'go' }, out(n.url, t('k_original'))),
  );
export default async function (app: HTMLElement) {
  let [{ at, items }, S] = await Promise.all([
    load<{ at: string; items: News[] }>('news.json'),
    load<Summary>('summary.json'),
  ]);
  const count = (f: (n: News) => string[]) => {
    const m = new Map<string, number>(),
      since = moment() - 30 * 864e5;
    for (const n of items) if (!n.off && Date.parse(n.at) >= since) for (const k of f(n)) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const srcs = [...new Set(items.map((n) => n.src))],
    ccs = [...new Set(items.map((n) => n.cc).filter((c) => !!c))] as string[],
    stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(at) }));
  const list = grow<News>(
    (n) => article(n, show),
    () => {
      const el = h('ul', { class: 'arts' });
      return { el, into: el };
    },
    30,
  );
  const f = filters(
    [
      { id: 'q', label: t('w_find'), wide: true },
      {
        id: 'k',
        label: t('w_cat'),
        options: [['', t('w_all')], ...SUBJECTS.map((k) => [k, subject(k)] as [string, string]), ['off', t('nc_off')]],
      },
      {
        id: 'p',
        label: t('f_period'),
        options: [
          ['', t('allf')],
          ['1', t('p_1')],
          ['7', t('p_7')],
          ['30', t('p_30')],
        ],
      },
      {
        id: 's',
        label: t('w_media'),
        options: [
          ['', t('allf')],
          ...srcs.map((x) => [x, SOURCE[x] ?? x] as [string, string]).sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      {
        id: 'c',
        label: t('w_cc'),
        options: [
          ['', t('all')],
          ...ccs.map((c) => [c, place(c)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      {
        id: 'l',
        label: t('w_lang'),
        options: [
          ['', t('allf')],
          ['fr', 'Français'],
          ['en', 'English'],
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q),
      since = v.p ? moment() - Number(v.p) * 864e5 : 0;
    const l = items.filter(
      (n) =>
        // What says nothing of a threat is put aside, and shown only when asked for.
        (v.k === 'off' ? !!n.off : !n.off && (!v.k || subjects(n).includes(v.k))) &&
        Date.parse(n.at) >= since &&
        (!v.s || n.src === v.s || n.also.some((a) => a[0] === v.s)) &&
        (!v.c || n.cc === v.c) &&
        (!v.l || n.lang === v.l) &&
        (!q || fold(`${n.title} ${n.cves?.join(' ') ?? ''}`).includes(q)),
    );
    f.count(l.length, items.filter((n) => !n.off || v.k === 'off').length);
    list.show(l);
  }
  const cat = count(subjects),
    cc = count((n) => (n.cc ? [n.cc] : [])),
    pick = (id: string) => (v: string) => {
      f.set(id, v);
      f.el.scrollIntoView();
    };
  app.replaceChildren(
    hero(
      ['attack', num(S.kpi.news24 ?? 0), t('w_day')],
      ['attack', num(S.kpi.news7 ?? 0), t('w_week')],
      ['kev', num(srcs.length), t('w_srcs')],
    ),
    f.el,
    list.el,
    h(
      'div',
      { class: 'grid2 sec' },
      figure(
        t('w_subjects'),
        '',
        bars({
          rows: cat.map(([k, v]) => ({ name: subject(k), v, key: k })),
          color: HUE.attack,
          val: num,
          pick: pick('k'),
        }),
        () => ({ head: [t('w_cat'), t('news')], rows: cat.map(([k, n]) => [subject(k), n]) }),
      ),
      figure(
        t('w_places'),
        '',
        bars({
          rows: cc.slice(0, 11).map(([c, v]) => ({ name: place(c), v, key: c })),
          color: HUE.incident,
          val: num,
          pick: pick('c'),
        }),
        () => ({ head: [t('f_country'), t('news')], rows: cc.map(([c, n]) => [place(c), n]) }),
      ),
    ),
  );
  stamp();
  draw();
  const cloud = () =>
    void headlines(
      items.filter((n) => !n.off),
      (k) => subject(k),
      show,
    );
  cloud();
  watch<{ at: string; items: News[] }>('news.json', (x) => {
    ({ at, items } = x);
    stamp();
    draw();
    cloud();
  });
}
