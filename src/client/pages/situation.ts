/** Where this week stands: an index made of five ranks, thirteen figures, one timeline by kind and nine regions. */
import { path, sector, type Module } from '../../i18n';
import { figure, showTip, hideTip, spark } from '../lib/charts';
import { load, watch, type Ev, moment } from '../lib/data';
import { $, enter, fill, h, onWidth, s } from '../lib/dom';
import { detail, groupName, row } from '../lib/events';
import { ago, dayShort, HUE, lang, month, num, place, t, when } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, grow } from '../lib/table';
import { words } from '../lib/words';

interface Region {
  v: number | null;
  w: number[];
  n30: number;
  p30: number;
  inc30: number;
  cc: [string, number][];
  g: [string, number][];
  sec: [string, number][];
}
export interface Situation {
  at: string;
  since: string;
  index: number | null;
  axes: { k: 'events' | 'exploit' | 'ransom' | 'groups' | 'vital'; v: number | null; w: number[] }[];
  trust: { by: Record<Ev['status'], number>; n: number; conf: number | null };
  figures: [string, number, number | null, number | null, number | null][];
  regions: Record<string, Region>;
  zones: Record<string, string[]>;
}
export const w = words({
  index: ['Global Cyber Situation Index', 'Indice de situation cyber mondiale'],
  index_s: [
    'Rank of this week among the last 52, average of the five axes. Our own reading, not a scientific measure.',
    'Rang de cette semaine parmi les 52 dernières, moyenne des cinq axes. Une lecture propre à Tellurion, pas une mesure scientifique.',
  ],
  l0: ['Quieter than usual', 'Plus calme que d’habitude'],
  l1: ['Usual level', 'Niveau habituel'],
  l2: ['Busier than usual', 'Plus agité que d’habitude'],
  l3: ['Among the busiest weeks', 'Parmi les semaines les plus agitées'],
  none: ['Not enough history', 'Historique insuffisant'],
  axes: ['Five axes, never added together', 'Cinq axes, mesurés séparément'],
  events: ['Intensity of events', 'Intensité des événements'],
  events_s: ['incidents told by the press', 'incidents rapportés par la presse'],
  exploit: ['Level of exploitation', 'Niveau d’exploitation'],
  exploit_s: ['flaws added to the list of those under attack', 'failles ajoutées à la liste des failles attaquées'],
  ransom: ['Ransomware activity', 'Activité des ransomwares'],
  ransom_s: ['claims published by gangs', 'revendications publiées par les gangs'],
  groups: ['Active groups', 'Groupes actifs'],
  groups_s: ['gangs that published at least one claim', 'gangs ayant publié au moins une revendication'],
  vital: ['Critical infrastructure', 'Infrastructures critiques'],
  vital_s: ['claims against essential sectors', 'revendications contre des secteurs essentiels'],
  week: ['this week', 'cette semaine'],
  less: [
    'Why {a} claims here and {b} in the figures? To compare weeks fairly, the axes about gangs only count the tracker read all year long.',
    'Pourquoi {a} revendications ici et {b} dans les chiffres ? Pour comparer des semaines comparables, les axes sur les gangs ne comptent que l’observatoire lu toute l’année.',
  ],
  trust: ['Confidence in the data', 'Confiance des données'],
  trust_s: [
    'How the {n} events of the last seven days are known. Mean confidence: {c}/100.',
    'Comment sont connus les {n} événements des sept derniers jours. Confiance moyenne : {c}/100.',
  ],
  figs: ['Thirteen figures', 'Treize indicateurs'],
  figs_s: [
    'Published in the last seven days, compared with the seven before. “New” counts what Tellurion collected for the first time in the last 24 hours, whatever its date.',
    'Publiés ces sept derniers jours, comparés aux sept précédents. « Nouveau » compte ce que Tellurion a collecté pour la première fois ces dernières 24 heures, quelle que soit sa date.',
  ],
  young: ['New items are counted since {d}.', 'Les nouveautés sont comptées depuis le {d}.'],
  f_incidents: ['Reported incidents', 'Incidents signalés'],
  f_campaigns: ['Threat studies published', 'Études de menaces publiées'],
  f_apt: ['Threat groups named in studies and press', 'Groupes de menace cités (études, presse)'],
  f_gangs: ['Active ransomware groups', 'Groupes de ransomware actifs'],
  f_leaks: ['Claimed data leaks', 'Fuites revendiquées'],
  f_critical: ['Critical vulnerabilities', 'Vulnérabilités critiques'],
  f_exploited: ['Vulnerabilities newly exploited', 'Vulnérabilités nouvellement exploitées'],
  f_phishing: ['Phishing articles and alerts', 'Articles et alertes sur le phishing'],
  f_c2: ['Command servers first seen', 'Serveurs de commande découverts'],
  f_supply: ['Malicious packages', 'Paquets malveillants'],
  f_alerts: ['Major early warnings', 'Alertes précoces majeures'],
  f_vital: ['Incidents in essential sectors', 'Incidents dans des secteurs essentiels'],
  f_news: ['Threat news', 'Actualités de menaces'],
  before: ['{n} the week before', '{n} la semaine précédente'],
  nobefore: ['no earlier figure yet', 'pas encore de chiffre antérieur'],
  in30: ['{n} in 30 days', '{n} sur 30 jours'],
  new24: ['{n} new', '{n} [nouveau|nouveaux]'],
  time: ['Threat activity timeline', 'Chronologie de l’activité des menaces'],
  time_s: [
    'One lane for each kind of event, each with its own scale: a claim, a flaw and an incident are not the same thing. Choose a column to read its events. Critical flaws go back two weeks and packages to the last three hundred; an event known by its day only is not shown by the hour.',
    'Une ligne par type d’événement, chacune avec sa propre échelle : une revendication, une faille et un incident ne se comparent pas. Choisissez une colonne pour lire ses événements. Les failles critiques remontent à deux semaines et les paquets aux trois cents derniers ; un événement connu au jour près n’apparaît pas à l’heure.',
  ],
  step: ['Step', 'Pas'],
  hour: ['Hour (2 days)', 'Heure (2 jours)'],
  day: ['Day (45 days)', 'Jour (45 jours)'],
  weekly: ['Week (6 weeks)', 'Semaine (6 semaines)'],
  monthly: ['Month (events kept 45 days)', 'Mois (événements gardés 45 jours)'],
  group: ['Group', 'Groupe'],
  pick: [
    'Choose a column of the timeline to list its events.',
    'Choisissez une colonne de la chronologie pour lister ses événements.',
  ],
  picked: ['{k}, {d}: {n} events', '{k}, {d} : {n} événements'],
  studies: ['Studies', 'Études'],
  regions: ['Regional trends', 'Tendances régionales'],
  regions_s: [
    'Claims by gangs over the last 30 days, compared with the 30 before, and rank of the week over a year. Asia and Asia-Pacific share countries; the Maghreb is part of North Africa.',
    'Revendications des gangs sur 30 jours, comparées aux 30 précédents, et rang de la semaine sur un an. L’Asie et l’Asie-Pacifique ont des pays en commun ; le Maghreb fait partie de l’Afrique du Nord.',
  ],
  namerica: ['North America', 'Amérique du Nord'],
  latin: ['Latin America and Caribbean', 'Amérique latine et Caraïbes'],
  europe: ['Europe', 'Europe'],
  africa: ['Africa', 'Afrique'],
  nafrica: ['North Africa', 'Afrique du Nord'],
  maghreb: ['Maghreb', 'Maghreb'],
  mideast: ['Middle East', 'Moyen-Orient'],
  asia: ['Asia', 'Asie'],
  apac: ['Asia-Pacific', 'Asie-Pacifique'],
  region: ['Region', 'Région'],
  claims: ['Claims, 30 days', 'Revendications, 30 jours'],
  press: ['Incidents, 30 days', 'Incidents, 30 jours'],
  rank: ['Rank of the week', 'Rang de la semaine'],
  year: ['Twelve months', 'Douze mois'],
  most: ['Most named', 'Les plus cités'],
  method: ['Method', 'Méthode'],
  m1: [
    'For each axis, the last 52 weeks are counted in the same way. Its value is the share of the earlier weeks that were quieter than this one: 100 means the busiest week of the year, 50 a week like any other. Ties count for half.',
    'Pour chaque axe, les 52 dernières semaines sont comptées de la même façon. Sa valeur est la part des semaines passées plus calmes que celle-ci : 100 désigne la semaine la plus agitée de l’année, 50 une semaine ordinaire. Les égalités comptent pour moitié.',
  ],
  m1b: [
    'The three axes about gangs only count the tracker read all year long, so that weeks can be compared: their figures are lower than the total of the claims above.',
    'Les trois axes sur les gangs ne comptent que l’observatoire lu toute l’année, pour que les semaines soient comparables : leurs chiffres sont plus bas que le total des revendications ci-dessus.',
  ],
  m2: [
    'The index is the plain average of the axes that can be worked out, and is not shown under four axes. No weight is applied and nothing is adjusted by hand.',
    'L’indice est la moyenne simple des axes calculables, et n’est pas affiché en dessous de quatre axes. Aucun coefficient n’est appliqué et rien n’est corrigé à la main.',
  ],
  m3: [
    'Limits: open sources do not see everything. A better coverage raises a count without any more attacks, a claim is not a confirmed attack, and an incident is often told weeks later: the current week is always incomplete.',
    'Limites : les sources ouvertes ne voient pas tout. Une meilleure couverture fait monter un compte sans qu’il y ait plus d’attaques, une revendication n’est pas une attaque confirmée, et un incident est souvent rapporté des semaines plus tard : la semaine en cours est toujours incomplète.',
  ],
  m4: [
    'This index is a reading of Tellurion. It is not a universal scientific measure and must not be the only ground for a decision.',
    'Cet indice est une lecture de Tellurion. Ce n’est pas une mesure scientifique universelle et il ne doit pas fonder seul une décision.',
  ],
});
const TO: Record<string, [Module, string]> = {
  incidents: ['incidents', '?type=incident'],
  campaigns: ['campaigns', ''],
  apt: ['actors', ''],
  gangs: ['ransomware', ''],
  leaks: ['leaks', '?p=7'],
  critical: ['vulns', '?sev=critical'],
  exploited: ['incidents', '?type=kev'],
  phishing: ['news', '?k=phishing'],
  c2: ['incidents', '?type=c2'],
  supply: ['supply', ''],
  alerts: ['warning', ''],
  vital: ['sectors', ''],
  news: ['news', ''],
};
const LEVEL = (v: number) => (v < 35 ? 0 : v < 65 ? 1 : v < 85 ? 2 : 3),
  TONE = ['var(--ok)', '#5b9dff', 'var(--warn)', 'var(--crit)'];
const word = (v: number | null) => (v === null ? w('none') : w(`l${LEVEL(v) as 0 | 1 | 2 | 3}`));

/** A half circle with its needle: the value and what it means are also written under it. */
function dial(v: number | null) {
  const p = (x: number, r = 92) => {
      const a = Math.PI * (1 - x / 100);
      return `${(110 + r * Math.cos(a)).toFixed(1)} ${(108 - r * Math.sin(a)).toFixed(1)}`;
    },
    arc = (a: number, b: number, c: string) =>
      s('path', { d: `M${p(a)}A92 92 0 0 1 ${p(b)}`, fill: 'none', stroke: c, 'stroke-width': 13 });
  return s(
    'svg',
    { class: 'dial', viewBox: '0 0 220 124', 'aria-hidden': 'true' },
    arc(0.4, 34.3, TONE[0]),
    arc(35.7, 64.3, TONE[1]),
    arc(65.7, 84.3, TONE[2]),
    arc(85.7, 99.6, TONE[3]),
    v === null
      ? null
      : s(
          'g',
          { class: 'needle', style: { '--a': `${(v / 100) * 180}deg` } },
          s('path', { d: 'M110 104 34 108l76 4z', fill: 'var(--ink)' }),
          s('circle', { cx: 110, cy: 108, r: 7, fill: 'var(--ink)' }),
        ),
  );
}
const LANES: [string, string, Ev['type'][]][] = [
  ['ransom', HUE.ransom, ['ransom']],
  ['incident', HUE.incident, ['incident']],
  ['kev', HUE.kev, ['kev']],
  ['cve', '#5b9dff', ['cve']],
  ['advisory', '#35c4dc', ['advisory']],
  ['ot', HUE.ot, ['ot']],
  ['pkg', '#e08bd0', ['pkg']],
  ['studies', HUE.c2, ['report', 'apt', 'malware']],
  ['c2', HUE.attack, ['c2']],
];
const lane = (k: string) => (k === 'studies' ? w('studies') : t(`e_${k as Ev['type']}`));

function chronicle(first: Ev[], D: Situation) {
  let E = first,
    now = moment();
  const have = <T>(f: (e: Ev) => T | null | undefined) => [
      ...new Set(E.map(f).filter((x): x is NonNullable<T> => !!x)),
    ],
    az = (l: [string, string][]) => l.sort((a, b) => a[1].localeCompare(b[1], lang));
  const chart = h('div', { class: 'strata' }),
    said = h('p', { class: 'note', role: 'status' }, w('pick')),
    list = grow<Ev>(
      (e) => row(e, detail),
      () => {
        const el = h('ul', { class: 'evs' });
        return { el, into: el };
      },
      20,
    );
  const f = filters(
    [
      {
        id: 'u',
        label: w('step'),
        value: 'd',
        options: [
          ['h', w('hour')],
          ['d', w('day')],
          ['w', w('weekly')],
          ['m', w('monthly')],
        ],
      },
      {
        id: 'z',
        label: w('region'),
        options: [['', t('all')], ...Object.keys(D.zones).map((k) => [k, w(k as 'asia')] as [string, string])],
      },
      { id: 'c', label: t('f_country'), options: [['', t('all')], ...az(have((e) => e.cc).map((c) => [c, place(c)]))] },
      {
        id: 's',
        label: t('k_sector'),
        options: [['', t('all')], ...az(have((e) => e.sector).map((x) => [x, sector(lang, x)]))],
      },
      { id: 'g', label: w('group'), options: [['', t('all')], ...az(have((e) => e.g).map((g) => [g, groupName(g)]))] },
      {
        id: 'sev',
        label: t('f_sev'),
        options: [
          ['', t('allf')],
          ...(['critical', 'high', 'medium', 'low'] as const).map((x) => [x, t(`s_${x}`)] as [string, string]),
        ],
      },
    ],
    () => draw(),
  );
  let width = 0,
    shown: Ev[] = [];
  function draw() {
    const v = f.read(),
      zone = v.z ? new Set(D.zones[v.z]) : null;
    shown = E.filter(
      (e) =>
        (!zone || zone.has(e.cc ?? '')) &&
        (!v.c || e.cc === v.c) &&
        (!v.s || e.sector === v.s) &&
        (!v.g || e.g === v.g) &&
        (!v.sev || e.sev === v.sev),
    );
    // The edges of the columns, oldest first; the last one ends now.
    const edge: number[] = [],
      mid = new Date(now).setUTCHours(24, 0, 0, 0);
    if (v.u === 'h') for (let i = 48; i >= 0; i--) edge.push((Math.floor(now / 36e5) + 1 - i) * 36e5);
    else if (v.u === 'm') {
      const d = new Date(now);
      for (let i = 1; i >= -1; i--) edge.push(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    } else for (let i = v.u === 'w' ? 42 : 45; i >= 0; i -= v.u === 'w' ? 7 : 1) edge.push(mid - i * 864e5);
    const n = edge.length - 1,
      find = (x: string) => {
        const m = Date.parse(x);
        for (let i = n - 1; i >= 0; i--) if (m >= edge[i]) return m < edge[i + 1] ? i : -1;
        return -1;
      },
      bins = LANES.map(([, , types]) => {
        const l: Ev[][] = Array.from({ length: n }, () => []);
        for (const e of shown)
          if (types.includes(e.type)) {
            // A source that gives a day and no hour cannot be placed on a scale of hours.
            const i = v.u === 'h' && e.day ? -1 : find(e.pub);
            if (i >= 0) l[i].push(e);
          }
        return l;
      });
    const label = (i: number) =>
      v.u === 'h'
        ? when(new Date(edge[i] + 6e4).toISOString()).replace(/:\d\d UTC/, ':00 UTC')
        : v.u === 'm'
          ? month(new Date(edge[i]).toISOString().slice(0, 7), true)
          : v.u === 'w'
            ? `${dayShort(edge[i])} – ${dayShort(edge[i + 1] - 1)}`
            : dayShort(edge[i]);
    f.count(
      bins.flat().reduce((a, l) => a + l.length, 0),
      E.length,
    );
    const W = width,
      left = W < 620 ? 96 : 236,
      H = 38,
      st = (W - left - 4) / n;
    if (!W) return;
    const choose = (k: number, i: number) => {
      const l = bins[k][i];
      said.textContent = w('picked', { k: lane(LANES[k][0]), d: label(i), n: num(l.length) });
      list.show(l);
    };
    let at = -1;
    const cur = s('rect', {
      class: 'cur',
      y: 0,
      height: LANES.length * H,
      width: Math.max(2, st),
      visibility: 'hidden',
    });
    const svg = s(
      'svg',
      { width: W, height: LANES.length * H + 22, role: 'group', 'aria-label': w('time') },
      cur,
      LANES.map(([k, c], y) => {
        const top = Math.max(...bins[y].map((l) => l.length), 1),
          sum = bins[y].reduce((a, l) => a + l.length, 0);
        return s(
          'g',
          { transform: `translate(0 ${y * H})` },
          s('text', { x: 0, y: 24, class: 'name' }, W < 620 ? lane(k).slice(0, 13) : lane(k)),
          s('text', { x: left - 10, y: 24, 'text-anchor': 'end' }, W < 620 ? '' : num(sum)),
          s('line', { x1: left, x2: W, y1: H - 4, y2: H - 4 }),
          bins[y].map((l, i) =>
            l.length
              ? s('rect', {
                  x: left + i * st + (st > 4 ? 1 : 0),
                  y: H - 4 - Math.max(2, (l.length / top) * (H - 10)),
                  width: Math.max(1.5, st - (st > 4 ? 2 : 0.5)),
                  height: Math.max(2, (l.length / top) * (H - 10)),
                  rx: st > 8 ? 2 : 0,
                  fill: c,
                })
              : null,
          ),
        );
      }),
      [0, Math.floor(n / 2), n - 1]
        .filter((i, j, l) => l.indexOf(i) === j)
        .map((i) =>
          s(
            'text',
            {
              x: i === 0 ? left : i === n - 1 ? W - 4 : left + i * st,
              y: LANES.length * H + 16,
              'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle',
            },
            v.u === 'h'
              ? label(i)
                  .replace(/ \d{4}/, '')
                  .replace(' UTC', '')
              : label(i),
          ),
        ),
    );
    const where = (e: PointerEvent | MouseEvent) => {
      const b = svg.getBoundingClientRect();
      return [Math.floor((e.clientX - b.left - left) / st), Math.floor((e.clientY - b.top) / H)];
    };
    svg.addEventListener('pointermove', (e) => {
      const [i] = where(e);
      if (i < 0 || i >= n) return;
      if (i !== at) cur.setAttribute('x', String(left + (at = i) * st));
      cur.setAttribute('visibility', 'visible');
      const b = svg.getBoundingClientRect();
      showTip(
        b.left + left + i * st + st / 2,
        Math.max(b.top, 90),
        label(i),
        ...LANES.map(([k, c], y) => [lane(k), num(bins[y][i].length), c] as [string, string, string]).filter(
          (_, y) => bins[y][i].length,
        ),
      );
    });
    svg.addEventListener('pointerleave', () => (hideTip(), cur.setAttribute('visibility', 'hidden')));
    svg.addEventListener('click', (e) => {
      const [i, y] = where(e);
      if (bins[y]?.[i]) choose(y, i);
    });
    // The same choice without a mouse: a kind of event, then a column.
    const kind = h(
        'select',
        { 'aria-label': t('f_type') },
        LANES.map(([k], y) => h('option', { value: y }, lane(k))),
      ),
      col = h(
        'select',
        { 'aria-label': t('f_period') },
        Array.from({ length: n }, (_, j) => h('option', { value: n - 1 - j }, label(n - 1 - j))),
      );
    fill(
      chart,
      svg,
      h(
        'p',
        { class: 'pickers' },
        kind,
        col,
        h(
          'button',
          { type: 'button', class: 'mini', on: { click: () => choose(Number(kind.value), Number(col.value)) } },
          t('wr_zone'),
        ),
      ),
    );
  }
  onWidth(chart, (x) => {
    width = x;
    draw();
  });
  return {
    el: h(
      'section',
      { class: 'chron' },
      h('h2', null, w('time')),
      h('p', { class: 'note' }, w('time_s')),
      f.el,
      chart,
      saver('timeline', () => ({
        head: 'id,type,status,severity,published,first_collected,country,sector,group,title,url'.split(','),
        rows: shown.map((e) => [
          e.id,
          e.type,
          e.status,
          e.sev,
          e.pub,
          e.first,
          e.cc,
          e.sector,
          e.g,
          e.title ?? e.who,
          e.url,
        ]),
      })),
      said,
      list.el,
    ),
    set: (l: Ev[]) => ((E = l), (now = moment()), draw()),
  };
}
export default async function (app: HTMLElement) {
  let D = await load<Situation>('situation.json');
  const top = h('div', { class: 'state' }),
    figs = h('ul', { class: 'thirteen' }),
    lands = h('div'),
    young = h('p', { class: 'note' });
  /** Two counts of claims stand on this page: the reason is given where they meet, not only in the method. */
  const less = (d: typeof D) => {
    const a = d.axes.find((x) => x.k === 'ransom')?.w.at(-1),
      b = d.figures.find((x) => x[0] === 'leaks')?.[1];
    return a !== undefined && b !== undefined && a !== b
      ? h('p', { class: 'note' }, w('less', { a: num(a), b: num(b) }))
      : null;
  };
  const draw = () => {
    $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
    const v = D.index;
    fill(
      top,
      h(
        'section',
        { class: 'gauge', style: { '--c': v === null ? 'var(--dim)' : TONE[LEVEL(v)] } },
        h('h2', null, w('index')),
        dial(v),
        h('p', { class: 'val' }, h('b', null, v === null ? '–' : num(v)), h('span', null, '/100')),
        h('p', { class: 'said' }, word(v)),
        h('p', { class: 'note' }, w('index_s')),
      ),
      h(
        'section',
        { class: 'axes' },
        h('h2', null, w('axes')),
        h(
          'ul',
          null,
          D.axes.map((a) =>
            h(
              'li',
              { style: { '--c': a.v === null ? 'var(--dim)' : TONE[LEVEL(a.v)], '--v': `${a.v ?? 0}%` } },
              h('b', null, w(a.k)),
              h('span', { class: 'n' }, a.v === null ? '–' : num(a.v)),
              h('span', { class: 'tr' }, h('i')),
              h('small', null, `${num(a.w.at(-1)!)} ${w(`${a.k}_s`)}, ${w('week')}`),
              spark(a.w, 'var(--c)', 118, 26),
            ),
          ),
        ),
        less(D),
      ),
      h(
        'section',
        { class: 'trust' },
        h('h2', null, w('trust')),
        h('p', { class: 'note' }, w('trust_s', { n: num(D.trust.n), c: D.trust.conf ?? '–' })),
        h(
          'ul',
          null,
          (Object.entries(D.trust.by) as [Ev['status'], number][]).map(([k, n]) =>
            h(
              'li',
              { style: { '--v': `${(100 * n) / Math.max(1, D.trust.n)}%` } },
              h('span', { class: `st ${k}` }, t(`ss_${k}`)),
              h('b', null, num(n)),
              h('i'),
            ),
          ),
        ),
      ),
    );
    fill(
      figs,
      D.figures.map(([k, n, p, m, f]) =>
        h(
          'li',
          null,
          h(
            'a',
            { href: `${path(lang, TO[k][0])}${TO[k][1]}` },
            h('b', null, num(n)),
            h('span', { class: 'nm' }, w(`f_${k}` as 'f_c2')),
            h(
              'small',
              { class: p === null ? '' : n > p ? 'up' : n < p ? 'down' : '' },
              p === null ? w('nobefore') : `${n > p ? '▲' : n < p ? '▼' : '='} ${w('before', { n: num(p) })}`,
            ),
            h(
              'small',
              null,
              [m === null ? '' : w('in30', { n: num(m) }), f ? w('new24', { n: num(f) }) : '']
                .filter(Boolean)
                .join(' · '),
            ),
          ),
        ),
      ),
    );
    fill(young, w('young', { d: when(D.since) }));
    const R = Object.entries(D.regions) as [keyof typeof D.regions & 'asia', Region][];
    fill(
      lands,
      figure(
        w('regions'),
        w('regions_s'),
        h(
          'div',
          { class: 'scroll' },
          h(
            'table',
            { class: 'tb stack regs' },
            h(
              'thead',
              null,
              h(
                'tr',
                null,
                [w('region'), w('claims'), w('press'), w('rank'), w('year'), w('most')].map((x) =>
                  h('th', { scope: 'col' }, x),
                ),
              ),
            ),
            h(
              'tbody',
              null,
              R.map(([k, r]) =>
                h(
                  'tr',
                  null,
                  h('td', { 'data-h': '' }, h('strong', null, w(k))),
                  h(
                    'td',
                    { 'data-h': w('claims') },
                    num(r.n30),
                    ' ',
                    h(
                      'small',
                      { class: r.n30 > r.p30 ? 'up' : r.n30 < r.p30 ? 'down' : '' },
                      `${r.n30 > r.p30 ? '▲' : r.n30 < r.p30 ? '▼' : '='} ${num(r.p30)}`,
                    ),
                  ),
                  h('td', { 'data-h': w('press') }, num(r.inc30)),
                  h(
                    'td',
                    { 'data-h': w('rank') },
                    r.v === null
                      ? w('none')
                      : h('span', { class: 'pillv', style: { '--c': TONE[LEVEL(r.v)] } }, `${num(r.v)}/100`),
                  ),
                  h('td', { 'data-h': w('year') }, spark(r.w, HUE.ransom, 118, 26)),
                  h(
                    'td',
                    { 'data-h': w('most') },
                    h(
                      'small',
                      null,
                      [
                        r.cc
                          .slice(0, 3)
                          .map((x) => place(x[0]))
                          .join(', '),
                        r.g
                          .slice(0, 2)
                          .map((x) => groupName(x[0]))
                          .join(', '),
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        () => ({
          head: [w('region'), w('claims'), w('press'), w('rank')],
          rows: R.map(([k, r]) => [w(k), r.n30, r.inc30, r.v ?? '–']),
        }),
      ),
    );
  };
  draw();
  const slot = h('div', { class: 'slot' }, h('p', { class: 'note' }, t('loading')));
  app.replaceChildren(
    top,
    enter(h('section', null, h('h2', null, w('figs')), h('p', { class: 'note' }, w('figs_s')), figs, young)),
    slot,
    lands,
    saver('situation', () => ({
      head: ['indicator', 'last_7_days', 'previous_7_days', 'last_30_days', 'first_collected_24h'],
      rows: D.figures,
      json: [D],
    })),
    h(
      'details',
      { class: 'method', open: true },
      h('summary', null, w('method')),
      (['m1', 'm1b', 'm2', 'm3', 'm4'] as const).map((k) => h('p', null, w(k))),
    ),
  );
  const E = await load<{ events: Ev[] }>('events.json'),
    C = chronicle(E.events, D);
  slot.replaceChildren(C.el);
  watch<Situation>('situation.json', (x) => ((D = x), draw()));
  watch<{ at: string; events: Ev[] }>('events.json', (x) => C.set(x.events));
}
