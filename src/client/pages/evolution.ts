/** How malware changes: the life of each ransomware gang since 2013, and which family comes from which. */
import { path } from '../../i18n';
import { bars, columns, figure, heat, lines } from '../lib/charts';
import { load, type CC } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { dialog, groupName } from '../lib/events';
import { ago, cap, day, HUE, lang, num, place, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';
import { words } from '../lib/words';

type Rel = 'after' | 'from' | 'variant' | 'alike';
type Kin = [child: string, parent: string, rel: Rel, said: string, unsure: 0 | 1, att: string | 0];
type Gang = [g: string, n: number, first: string, last: string, by: number[], cc: [CC, number][], state: 0 | 1 | 2];
interface Evolution {
  at: string;
  kin: Kin[];
  gangs: { years: number[]; rows: Gang[] };
  dated: [name: string, kind: string, year: number][];
}
const w = words({
  k1: ['Ransomware gangs known', 'Gangs de rançongiciel connus'],
  k1s: ['since {y}', 'depuis {y}'],
  k2: ['Appeared over 90 days', 'Apparus en 90 jours'],
  k3: ['Silent for 90 days', 'Silencieux depuis 90 jours'],
  k4: ['Ties between families', 'Liens entre familles'],
  k4s: ['written by researchers', 'écrits par des chercheurs'],
  k5: ['Families most copied', 'Familles les plus copiées'],
  life: ['The life of the gangs, year by year', 'La vie des gangs, année par année'],
  life_s: [
    'Claims published each year by the {n} most active. A gang that fades often comes back under another name.',
    'Revendications publiées chaque année par les {n} plus actifs. Un gang qui s’éteint revient souvent sous un autre nom.',
  ],
  gang: ['Gang', 'Gang'],
  total: ['Total', 'Total'],
  cmp: ['Compare gangs', 'Comparer des gangs'],
  cmp_s: ['Tick up to four gangs in the list below.', 'Cochez jusqu’à quatre gangs dans la liste ci-dessous.'],
  tick: ['Compare {g}', 'Comparer {g}'],
  gangs: ['All the gangs', 'Tous les gangs'],
  find: ['Name of a gang', 'Nom d’un gang'],
  st: ['State', 'État'],
  st0: ['Active', 'Actif'],
  st1: ['New', 'Nouveau'],
  st2: ['Silent', 'Silencieux'],
  st_s: [
    'New: first claim less than 90 days ago. Silent: none for 90 days. Silent does not mean arrested.',
    'Nouveau : première revendication il y a moins de 90 jours. Silencieux : aucune depuis 90 jours. Silencieux ne veut pas dire arrêté.',
  ],
  first: ['First claim', 'Première revendication'],
  last: ['Last claim', 'Dernière revendication'],
  lands: ['Countries most named', 'Pays les plus cités'],
  kin: ['Who comes from whom', 'Qui vient de qui'],
  kin_s: [
    'A tie is drawn only when a published description writes it. Two names that look alike are never tied. Choose a family to see what was made from it.',
    'Un lien n’est tracé que si une description publiée l’écrit. Deux noms qui se ressemblent ne sont jamais reliés. Choisissez une famille pour voir ce qui en a été tiré.',
  ],
  stem: ['Family', 'Famille'],
  copied: ['Families made from it, directly or not', 'Familles qui en sont tirées, directement ou non'],
  after: ['succeeds', 'succède à'],
  from: ['is built from', 'est tirée de'],
  variant: ['is a variant of', 'est une variante de'],
  alike: ['shares code or traits with', 'partage du code ou des traits avec'],
  unsure: ['assumed', 'supposé'],
  unsure_s: ['The text itself presents this as a belief.', 'Le texte lui-même présente cela comme une supposition.'],
  ties: ['All the ties', 'Tous les liens'],
  tfind: ['Name of a family', 'Nom d’une famille'],
  rel: ['Kind of tie', 'Nature du lien'],
  fam: ['Family', 'Famille'],
  tie: ['Tie', 'Lien'],
  said: ['What is written', 'Ce qui est écrit'],
  source: ['Description in MITRE ATT&CK', 'Description dans MITRE ATT&CK'],
  source2: [
    'Description in the open MISP and Malpedia catalogues',
    'Description des catalogues ouverts MISP et Malpedia',
  ],
  sheet: ['Sheet of {x}', 'Fiche de {x}'],
  dated: ['Families by year of first description', 'Familles par année de première description'],
  dated_s: [
    'Only {n} families of the catalogue give a year. A tall bar often means that somebody filled the catalogue that year.',
    'Seules {n} familles du catalogue donnent une année. Une barre haute veut souvent dire que quelqu’un a rempli le catalogue cette année-là.',
  ],
  kind: ['Kind', 'Nature'],
  n_fam: ['Families', 'Familles'],
});
const RGB = '255 77 94',
  TONES = [HUE.ransom, HUE.attack, HUE.c2, HUE.incident];
const label = (n: string) => (n === n.toLowerCase() ? cap(n) : n);
const sheetOf = (n: string) => `${path(lang, 'malware')}#${encodeURIComponent(n)}`;

export default async function (app: HTMLElement) {
  const D = await load<Evolution>('evolution.json'),
    { years, rows } = D.gangs;
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  // ── gangs ──
  const picked: string[] = rows.slice(0, 3).map((r) => r[0]),
    box = h('div'),
    stamp = (s: string) => day(`${s}T00:00:00Z`);
  function compare() {
    const l = picked.map((g) => rows.find((r) => r[0] === g)).filter((r) => r !== undefined);
    fill(
      box,
      figure(
        w('cmp'),
        w('cmp_s'),
        lines({
          label: w('cmp'),
          x: years.map(String),
          series: l.map((r, i) => ({ name: groupName(r[0]), color: TONES[i], y: r[4] })),
          name: (i) => String(years[i]),
          tick: (i) => String(years[i]),
          val: num,
          height: 240,
        }),
        () => ({
          head: [t('r_date'), ...l.map((r) => groupName(r[0]))],
          rows: years.map((y, i) => [String(y), ...l.map((r) => r[4][i])]).reverse(),
        }),
      ),
      h(
        'p',
        { class: 'names' },
        l.map((r, i) => h('span', null, h('i', { style: { background: TONES[i] } }), groupName(r[0]))),
      ),
    );
  }
  const list = grow<Gang>(
    (r) =>
      h(
        'tr',
        null,
        h(
          'td',
          null,
          h('input', {
            type: 'checkbox',
            checked: picked.includes(r[0]),
            'aria-label': w('tick', { g: groupName(r[0]) }),
            on: {
              change: (e: Event) => {
                const el = e.target as HTMLInputElement,
                  i = picked.indexOf(r[0]);
                if (el.checked && i < 0) picked.push(r[0]);
                if (!el.checked && i >= 0) picked.splice(i, 1);
                // The fifth takes the place of the first.
                if (picked.length > 4) {
                  picked.shift();
                  draw();
                }
                compare();
              },
            },
          }),
        ),
        h(
          'td',
          { class: 'whole' },
          h('a', { class: 'k', href: `${path(lang, 'ransomware')}#${encodeURIComponent(r[0])}` }, groupName(r[0])),
        ),
        h('td', null, w(`st${r[6]}`)),
        h('td', { class: 'r', 'data-h': `${t('n_ransom')}:` }, num(r[1])),
        h('td', { class: 'r', 'data-h': `${w('first')}:` }, stamp(r[2])),
        h('td', { class: 'r', 'data-h': `${w('last')}:` }, stamp(r[3])),
        h('td', { class: 'cut' }, r[5].map(([c]) => place(c)).join(', ') || '–'),
      ),
    table([['+'], [w('gang')], [w('st')], [t('n_ransom'), 'r'], [w('first'), 'r'], [w('last'), 'r'], [w('lands')]]),
    20,
  );
  const f = filters(
    [
      { id: 'q', label: w('find'), wide: true },
      {
        id: 's',
        label: w('st'),
        options: [
          ['', t('all')],
          ['1', w('st1')],
          ['0', w('st0')],
          ['2', w('st2')],
        ],
      },
      {
        id: 'y',
        label: t('f_period'),
        options: [['', t('allf')], ...years.toReversed().map((y) => [String(y), String(y)] as [string, string])],
      },
    ],
    draw,
  );
  let shown: Gang[] = [];
  function draw(v = f.read()) {
    const q = fold(v.q),
      i = v.y ? years.indexOf(Number(v.y)) : -1;
    shown = rows.filter((r) => (!v.s || r[6] === Number(v.s)) && (i < 0 || r[4][i]) && (!q || fold(r[0]).includes(q)));
    if (v.s === '1') shown.sort((a, b) => (a[2] < b[2] ? 1 : -1));
    f.count(shown.length, rows.length);
    list.show(shown);
  }
  // ── kinship ──
  const below = new Map<string, Kin[]>();
  for (const k of D.kin) if (k[2] !== 'alike') (below.get(k[1]) ?? below.set(k[1], []).get(k[1])!).push(k);
  const under = (n: string, seen = new Set<string>()): Set<string> => {
    for (const [c] of below.get(n) ?? [])
      if (c !== n && !seen.has(c)) {
        seen.add(c);
        under(c, seen);
      }
    return seen;
  };
  const stems = [...below.keys()]
    .map((n) => [n, under(n).size] as [string, number])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const proof = (k: Kin) =>
    dialog(
      `${label(k[0])} ${w(k[2])} ${label(k[1])}`,
      k[4] ? h('p', { class: 'verdict claimed' }, `${w('unsure')}. ${w('unsure_s')}`) : null,
      h('h3', null, w('said')),
      h('blockquote', { lang: 'en' }, k[3]),
      h('p', { class: 'note' }, k[5] ? w('source') : w('source2')),
      h(
        'p',
        { class: 'go' },
        h('a', { href: sheetOf(k[0]) }, w('sheet', { x: label(k[0]) })),
        h('a', { href: sheetOf(k[1]) }, w('sheet', { x: label(k[1]) })),
        k[5] ? out(`https://attack.mitre.org/software/${k[5]}/`, 'MITRE ATT&CK') : null,
      ),
    );
  const tree = h('div', { class: 'tree' });
  function branch(n: string, seen: Set<string>): Node | null {
    const l = (below.get(n) ?? []).filter((k) => !seen.has(k[0]));
    for (const k of l) seen.add(k[0]);
    return l.length
      ? h(
          'ul',
          null,
          l
            .toSorted((a, b) => under(b[0]).size - under(a[0]).size || a[0].localeCompare(b[0]))
            .map((k) =>
              h(
                'li',
                null,
                h(
                  'button',
                  { type: 'button', class: k[2], on: { click: () => proof(k) } },
                  h('b', null, label(k[0])),
                  h('small', null, w(k[2]), ' ', label(n), k[4] ? ` (${w('unsure')})` : ''),
                ),
                branch(k[0], seen),
              ),
            ),
        )
      : null;
  }
  const stem = h(
    'select',
    { name: 'stem', on: { change: () => grew(stem.value) } },
    stems.map(([n, k]) => h('option', { value: n }, `${label(n)} (${num(k)})`)),
  );
  function grew(n: string) {
    stem.value = n;
    fill(tree, h('p', { class: 'root' }, h('a', { href: sheetOf(n) }, label(n))), branch(n, new Set([n])));
  }
  const ties = grow<Kin>(
    (k) =>
      h(
        'tr',
        null,
        h(
          'td',
          { class: 'cut' },
          h('button', { type: 'button', class: 'k', on: { click: () => proof(k) } }, label(k[0])),
        ),
        h('td', null, w(k[2]), k[4] ? h('div', { class: 'note' }, w('unsure')) : null),
        h('td', { class: 'cut' }, h('a', { href: sheetOf(k[1]) }, label(k[1]))),
        h('td', { class: 'cut', lang: 'en' }, k[3].length > 130 ? `${k[3].slice(0, 130)}…` : k[3]),
      ),
    table([[w('fam')], [w('tie')], [w('fam')], [w('said')]]),
    15,
  );
  const find = h('input', { type: 'search', name: 'tq', autocomplete: 'off' }),
    sort = h(
      'select',
      { name: 'rel' },
      h('option', { value: '' }, t('all')),
      (['variant', 'from', 'after', 'alike'] as const).map((r) => h('option', { value: r }, w(r))),
    ),
    got = h('span', { class: 'count', role: 'status' });
  let tied: Kin[] = [];
  function seek() {
    const q = fold(find.value);
    tied = D.kin.filter((k) => (!sort.value || k[2] === sort.value) && (!q || fold(`${k[0]} ${k[1]}`).includes(q)));
    got.textContent = `${num(tied.length)} / ${num(D.kin.length)}`;
    ties.show(tied);
  }
  find.addEventListener('input', seek);
  sort.addEventListener('input', seek);
  // ── years of the catalogue ──
  const kinds = [...new Set(D.dated.map((d) => d[1]).filter(Boolean))],
    first = Math.min(...D.dated.map((d) => d[2])),
    span = Array.from({ length: new Date(D.at).getUTCFullYear() - first + 1 }, (_, i) => first + i),
    chart = h('div'),
    what = h(
      'select',
      { name: 'kind', on: { change: () => dated() } },
      h('option', { value: '' }, t('allf')),
      kinds.map((k) => h('option', { value: k }, t(`mk_${k}` as 'mk_none'))),
    );
  function dated() {
    const l = D.dated.filter((d) => !what.value || d[1] === what.value),
      y = span.map((x) => l.filter((d) => d[2] === x).length);
    fill(
      chart,
      figure(
        w('dated'),
        w('dated_s', { n: num(D.dated.length) }),
        columns({
          label: w('dated'),
          color: HUE.c2,
          x: span.map(String),
          y,
          name: (i) => String(span[i]),
          tick: (i) => (span[i] % 5 ? null : String(span[i])),
          val: num,
        }),
        () => ({ head: [t('r_date'), w('n_fam')], rows: span.map((s, i) => [String(s), y[i]]).reverse() }),
      ),
    );
  }
  const big = rows.slice(0, 18),
    // Years in which none of them existed say nothing: the table behind the button keeps them all.
    start = years.findIndex((_, i) => big.some((r) => r[4][i])),
    shownYears = years.slice(start);
  app.replaceChildren(
    hero(
      ['ransom', num(rows.length), w('k1'), w('k1s', { y: years[0] })],
      ['incident', num(rows.filter((r) => r[6] === 1).length), w('k2')],
      ['attack', num(rows.filter((r) => r[6] === 2).length), w('k3')],
      ['c2', num(D.kin.length), w('k4'), w('k4s')],
    ),
    h(
      'div',
      { class: 'sec' },
      figure(
        w('life'),
        w('life_s', { n: big.length }),
        heat({
          rows: big.map((r) => ({ name: groupName(r[0]), v: r[4].slice(start) })),
          cols: shownYears.map((y) => `’${String(y).slice(2)}`),
          colName: (i) => String(shownYears[i]),
          rgb: RGB,
          label: w('life'),
          val: num,
        }),
        () => ({
          head: [w('gang'), ...years.map(String), w('total')],
          rows: rows.slice(0, 100).map((r) => [groupName(r[0]), ...r[4], r[1]]),
        }),
      ),
    ),
    h('div', { class: 'sec' }, box),
    h('h2', { class: 'sec' }, w('gangs')),
    h('p', { class: 'note' }, w('st_s')),
    f.el,
    saver('ransomware-gangs', () => ({
      head: ['gang', 'state', 'claims', 'first', 'last', ...years.map(String)],
      rows: shown.map((r) => [r[0], ['active', 'new', 'silent'][r[6]], r[1], r[2], r[3], ...r[4]]),
    })),
    list.el,
    h('h2', { class: 'sec' }, w('kin')),
    h('p', { class: 'note' }, w('kin_s')),
    h(
      'div',
      { class: 'grid2' },
      figure(
        w('k5'),
        w('copied'),
        bars({
          rows: stems.slice(0, 12).map(([n, v]) => ({ name: label(n), v, key: n })),
          color: HUE.c2,
          val: num,
          pick: (n) => {
            grew(n);
            tree.scrollIntoView({ block: 'nearest' });
          },
        }),
        () => ({ head: [w('fam'), w('copied')], rows: stems.map(([n, v]) => [label(n), v]) }),
      ),
      h('div', { class: 'panel grown' }, h('label', { class: 'choose' }, h('span', null, w('stem')), stem), tree),
    ),
    h('h3', { class: 'sec' }, w('ties')),
    h(
      'form',
      { class: 'filters', on: { submit: (e: Event) => e.preventDefault() } },
      h('label', { class: 'wide' }, h('span', null, w('tfind')), find),
      h('label', null, h('span', null, w('rel')), sort),
      got,
    ),
    saver('malware-ties', () => ({
      head: ['family', 'tie', 'other_family', 'assumed', 'written', 'source'],
      rows: tied.map((k) => [k[0], k[2], k[1], k[4] ? 'yes' : 'no', k[3], k[5] ? `ATT&CK ${k[5]}` : 'MISP, Malpedia']),
    })),
    ties.el,
    h('div', { class: 'sec' }, h('label', { class: 'choose' }, h('span', null, w('kind')), what), chart),
  );
  compare();
  draw();
  if (stems.length) grew(stems[0][0]);
  seek();
  dated();
}
