import { path } from '../../i18n';
import { load, type Campaigns, type Defend, type Knowledge, type Matrix } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { ago, lang, num, t } from '../lib/fmt';
import { save, saver } from '../lib/save';
import { filters, fold, hero } from '../lib/table';
import { words } from '../lib/words';

/** Order of an attack, which the file does not follow for industrial systems. */
const ENT =
    'reconnaissance,resource-development,initial-access,execution,persistence,privilege-escalation,stealth,defense-impairment,defense-evasion,credential-access,discovery,lateral-movement,collection,command-and-control,exfiltration,impact'.split(
      ',',
    ),
  ICS =
    'initial-access,execution,persistence,privilege-escalation,evasion,discovery,lateral-movement,collection,command-and-control,inhibit-response-function,impair-process-control,impact'.split(
      ',',
    );
const MOB =
    'initial-access,execution,persistence,privilege-escalation,defense-evasion,credential-access,discovery,lateral-movement,collection,command-and-control,exfiltration,impact'.split(
      ',',
    ),
  /** Sectors as each study words them, brought together. */
  FIELD: [key: Field, say: RegExp][] = [
    ['gov', /government/i],
    ['mil', /militar|defen[sc]e/i],
    ['health', /health|pharma/i],
    ['finance', /financ|crypto|bank/i],
    ['energy', /energy|petrol/i],
    ['telecom', /telecom/i],
    ['edu', /educat/i],
    ['ind', /manufactur|automotive|high-tech/i],
    ['civil', /civil|human rights|media/i],
    ['private', /private sector|business/i],
  ];
type Field = 'gov' | 'mil' | 'health' | 'finance' | 'energy' | 'telecom' | 'edu' | 'ind' | 'civil' | 'private';
type Tech = Matrix['ent']['tech'][number];
type Side = { name: string; uses: Map<string, number>; people: number };
const w = words({
  gov: ['Government', 'Gouvernement'],
  mil: ['Military and defence', 'Armée et défense'],
  health: ['Health and pharmaceuticals', 'Santé et pharmacie'],
  finance: ['Finance', 'Finance'],
  energy: ['Energy', 'Énergie'],
  telecom: ['Telecoms', 'Télécoms'],
  edu: ['Education', 'Enseignement'],
  ind: ['Industry', 'Industrie'],
  civil: ['Civil society', 'Société civile'],
  private: ['Private sector, not detailed', 'Secteur privé, sans détail'],
  mob: ['Mobile', 'Mobile'],
  os: ['Platform', 'Plateforme'],
  own: ['Matrix of', 'Matrice de'],
  vs: ['Compared with', 'Comparée à'],
  none: ['Nobody', 'Personne'],
  grp: ['Group', 'Groupe'],
  camp: ['Campaign', 'Campagne'],
  sec: ['Sector', 'Secteur'],
  onlyA: ['Only {n}', '{n} seulement'],
  both: ['Both', 'Les deux'],
  few: [
    'Drawn from the {n} groups whose studies name this sector. The brighter, the more of them use the technique.',
    'Établie à partir des {n} groupes dont les études citent ce secteur. Plus c’est clair, plus ils sont nombreux à utiliser la technique.',
  ],
  empty: [
    'Nothing is documented for this choice in this matrix.',
    'Rien n’est documenté pour ce choix dans cette matrice.',
  ],
  layer: ['ATT&CK Navigator layer', 'Couche ATT&CK Navigator'],
  cure: ['How to limit it', 'Comment la limiter'],
  sign: ['How to detect it', 'Comment la détecter'],
  data: ['Data to collect: {d}', 'Données à collecter : {d}'],
  nocure: ['MITRE lists no mitigation for this technique.', 'MITRE ne liste aucune atténuation pour cette technique.'],
  nosign: ['MITRE lists no detection strategy.', 'MITRE ne liste aucune stratégie de détection.'],
  wait: ['Reading…', 'Lecture…'],
  fail: ['Mitigations and detections could not be read.', 'Les atténuations et détections n’ont pas pu être lues.'],
  prep: ['Preparation, outside your network', 'Préparation, hors de votre réseau'],
});
let shield: Promise<Defend> | null = null;
export default async function (app: HTMLElement) {
  const [A, K, C] = await Promise.all([
    load<Matrix>('attack.json'),
    load<Knowledge>('actors.json'),
    load<Campaigns>('campaigns.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(A.at) });
  const all = new Map([...A.ent.tech, ...A.ics.tech, ...A.mob.tech].map((x) => [x[0], x])),
    mobile = new Set(A.mob.tech.map((x) => x[0])),
    kids = new Map<string, Tech[]>();
  for (const x of all.values()) {
    const [p, sub] = x[0].split('.');
    if (sub) (kids.get(p) ?? kids.set(p, []).get(p)!).push(x);
  }
  const uses = (x: Tech, at: 4 | 5 | 6) => x[at],
    gics = new Map(A.gics.map((g) => [g[0], g[2]])),
    gmob = new Map(A.gmob.map((g) => [g[0], g[2]])),
    known = new Map(K.actors.map((a) => [a.id, a])),
    // Every group that has techniques, in one matrix or another.
    people = [
      ...K.actors.map((a) => ({
        id: a.id,
        name: a.name,
        t: [...new Set([...a.t, ...(gics.get(a.id) ?? []), ...(gmob.get(a.id) ?? [])])],
      })),
      ...[...new Map([...A.gics, ...A.gmob].map((g) => [g[0], g[1]]))]
        .filter(([id]) => !known.has(id))
        .map(([id, name]) => ({ id, name, t: [...new Set([...(gics.get(id) ?? []), ...(gmob.get(id) ?? [])])] })),
    ].filter((a) => a.t.length);
  /** What one choice of the lists stands for: a group, a campaign, or the groups that target a sector. */
  const side = (v: string): Side | null => {
    const [kind, id] = [v.slice(0, 2), v.slice(2)],
      once = (l: string[]) => new Map([...new Set(l)].map((x) => [x, 1]));
    if (kind === 'g:') {
      const a = people.find((x) => x.id === id);
      return a ? { name: a.name, uses: once(a.t), people: 1 } : null;
    }
    if (kind === 'c:') {
      const c = C.camps.find((x) => x.id === id);
      return c ? { name: c.name, uses: once(c.t), people: 1 } : null;
    }
    const f = kind === 's:' && FIELD.find((x) => x[0] === id);
    if (!f) return null;
    const l = people.filter((a) => A.sec[a.id]?.some((x) => f[1].test(x))),
      uses = new Map<string, number>();
    for (const a of l) for (const x of a.t) uses.set(x, (uses.get(x) ?? 0) + 1);
    return { name: w(f[0]), uses, people: l.length };
  };
  const sides: [string, string][] = [
    ...FIELD.filter((f) => side(`s:${f[0]}`)!.people > 1).map(
      (f) => [`s:${f[0]}`, `${w('sec')} · ${w(f[0])}`] as [string, string],
    ),
    ...people
      .map((a) => [`g:${a.id}`, `${w('grp')} · ${a.name}`] as [string, string])
      .sort((a, b) => a[1].localeCompare(b[1])),
    ...C.camps
      .filter((c) => c.t.length)
      .map((c) => [`c:${c.id}`, `${w('camp')} · ${c.name}`] as [string, string])
      .sort((a, b) => a[1].localeCompare(b[1])),
  ];
  /** Mitigations and detections: a file of its own, read when the first sheet opens. */
  const defence = (id: string) => {
    const box = h('div', { class: 'shield', role: 'status' }, h('p', { class: 'note' }, w('wait')));
    (shield ??= load<Defend>('defend.json')).then(
      (D) => {
        const x = D.by[id] ?? { m: [], d: [] },
          cure = new Map(D.cure.map((c) => [c[0], c]));
        fill(
          box,
          h('h3', null, `${w('cure')} (${num(x.m.length)})`),
          x.m.length
            ? h(
                'ul',
                { class: 'cures' },
                x.m.map(([m, how]) =>
                  h(
                    'li',
                    null,
                    h('b', null, cure.get(m)?.[1] ?? m, h('span', { class: 'mono' }, ` ${m}`)),
                    h('p', { lang: 'en' }, how || (cure.get(m)?.[2] ?? '')),
                  ),
                ),
              )
            : h('p', { class: 'note' }, w('nocure')),
          h('h3', null, `${w('sign')} (${num(x.d.length)})`),
          x.d.length
            ? h(
                'ul',
                { class: 'cures' },
                x.d.map(([d, name, on, need]) =>
                  h(
                    'li',
                    null,
                    h('b', { lang: 'en' }, name, h('span', { class: 'mono' }, ` ${d}`)),
                    h('p', null, on.join(' · ')),
                    need.length > 0 && h('p', { class: 'note' }, w('data', { d: need.join(', ') })),
                  ),
                ),
              )
            : h('p', { class: 'note' }, w('nosign')),
        );
      },
      () => {
        shield = null;
        fill(box, h('p', { class: 'note' }, w('fail')));
      },
    );
    return box;
  };
  const open = (x: Tech) => {
    history.replaceState(null, '', `#${x[0]}`);
    const ics = x[0].startsWith('T0'),
      set = ics ? A.ics : mobile.has(x[0]) ? A.mob : A.ent,
      up = x[0].includes('.') ? all.get(x[0].split('.')[0]) : null,
      sub = kids.get(x[0]) ?? [],
      near = (l: string[]) => l.includes(x[0]),
      who = people.filter((a) => near(a.t)),
      camps = C.camps.filter((c) => near(c.t)),
      soft = A.soft.filter((s) => near(s[3]));
    const chips = (l: Node[]) => l.length > 0 && h('p', { class: 'chips' }, l);
    dialog(
      x[1],
      h(
        'p',
        { class: 'tags' },
        h('span', { class: 'mono' }, x[0]),
        x[2].map((k) => h('span', null, set.tactics.find((y) => y[0] === k)?.[1] ?? k)),
      ),
      h('p', { lang: 'en' }, x[3]),
      facts([
        [w('os'), x[7].map((o) => (o === 'PRE' ? w('prep') : o)).join(' · ') || null],
        [
          t('mx_up'),
          up && h('button', { type: 'button', class: 'k', on: { click: () => open(up) } }, `${up[0]} ${up[1]}`),
        ],
        [
          t('mx_sub'),
          chips(
            sub.map((y) =>
              h(
                'button',
                { type: 'button', on: { click: () => open(y) } },
                h('span', { class: 'mono' }, y[0]),
                ` ${y[1]}`,
              ),
            ),
          ),
        ],
        [
          `${t('mx_g')} (${num(who.length)})`,
          chips(
            who
              .slice(0, 60)
              .map((a) =>
                known.has(a.id)
                  ? h('a', { href: `${path(lang, 'actors')}#${a.id}` }, a.name)
                  : out(`https://attack.mitre.org/groups/${a.id}/`, a.name),
              ),
          ),
        ],
        [
          `${t('campaigns')} (${num(camps.length)})`,
          chips(camps.map((c) => h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, c.name))),
        ],
        [
          `${t('mx_s')} (${num(soft.length)})`,
          chips(
            soft
              .slice(0, 60)
              .map((s) => h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(s[1])}` }, s[1])),
          ),
        ],
      ]),
      who.length + camps.length + soft.length ? null : h('p', { class: 'note' }, t('mx_none')),
      defence(x[0]),
      h('p', { class: 'go' }, out(`https://attack.mitre.org/techniques/${x[0].replace('.', '/')}/`, 'MITRE ATT&CK')),
    );
  };
  const grid = h('div', { class: 'mx', role: 'region', tabindex: 0, 'aria-label': 'MITRE ATT&CK' });
  const f = filters(
    [
      { id: 'q', label: t('mx_find'), wide: true },
      {
        id: 'm',
        label: t('mx_which'),
        value: 'ent',
        options: [
          ['ent', t('mx_ent')],
          ['mob', w('mob')],
          ['ics', t('mx_ics')],
        ],
      },
      {
        id: 'by',
        label: t('mx_by'),
        value: '4',
        options: [
          ['4', t('mx_g')],
          ['5', t('campaigns')],
          ['6', t('mx_s')],
        ],
      },
      {
        id: 'os',
        label: w('os'),
        options: [
          ['', t('allf')],
          ...[...new Set([...all.values()].flatMap((x) => x[7]))]
            .map((o) => [o, o === 'PRE' ? w('prep') : o] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      { id: 'g', label: w('own'), options: [['', t('allf')], ...sides] },
      { id: 'vs', label: w('vs'), options: [['', w('none')], ...sides] },
    ],
    draw,
  );
  let shown: Tech[] = [],
    layer: () => void = () => {};
  const key = h('p', { class: 'mxkey', role: 'status' });
  function draw(v = f.read()) {
    // Addresses shared before the lists held campaigns and sectors named a group alone.
    const pick = (x: string) => side(/^[gcs]:/.test(x) ? x : `g:${x}`),
      set = v.m === 'ics' ? A.ics : v.m === 'mob' ? A.mob : A.ent,
      order = v.m === 'ics' ? ICS : v.m === 'mob' ? MOB : ENT,
      by = Number(v.by) as 4 | 5 | 6,
      q = fold(v.q),
      a = v.g ? pick(v.g) : null,
      b = v.vs ? pick(v.vs) : null,
      family = (x: Tech) => [x, ...(kids.get(x[0]) ?? [])],
      most = (x: Tech, s: Side) => Math.max(...family(x).map((y) => s.uses.get(y[0]) ?? 0));
    const val = (x: Tech) => (a && a.people > 1 && !b ? most(x, a) : Math.max(...family(x).map((y) => uses(y, by)))),
      mark = (x: Tech) => (a && most(x, a) ? 1 : 0) + (b && most(x, b) ? 2 : 0),
      fits = (x: Tech) =>
        (!(a || b) || mark(x) > 0) &&
        (!v.os || family(x).some((y) => y[7].includes(v.os))) &&
        (!q || family(x).some((y) => fold(`${y[0]} ${y[1]}`).includes(q)));
    const heads = set.tech.filter((x) => !x[0].includes('.')),
      top = Math.max(1, ...heads.map(val)),
      cols = [...set.tactics].sort((a, b) => ((order.indexOf(a[0]) + 99) % 99) - ((order.indexOf(b[0]) + 99) % 99)),
      tag = ['', 'A', 'B', 'A+B'],
      n = [0, 0, 0, 0];
    shown = heads.filter(fits);
    for (const x of shown) n[mark(x)]++;
    f.count(shown.length, heads.length);
    fill(
      key,
      a && b
        ? [
            h('span', { class: 'a' }, h('b', null, 'A'), ` ${w('onlyA', { n: a.name })} : ${num(n[1])}`),
            h('span', { class: 'ab' }, h('b', null, 'A+B'), ` ${w('both')} : ${num(n[3])}`),
            h('span', { class: 'b' }, h('b', null, 'B'), ` ${w('onlyA', { n: b.name })} : ${num(n[2])}`),
          ]
        : a && a.people > 1
          ? w('few', { n: a.people })
          : '',
      (a || b) && !shown.length ? w('empty') : '',
    );
    layer = () =>
      save(
        `attack-${v.m}-layer.json`,
        'application/json',
        JSON.stringify(
          {
            name: [a?.name, b?.name].filter(Boolean).join(' / ') || 'Tellurion',
            versions: { layer: '4.5', navigator: '5.1.0' },
            domain: { ent: 'enterprise-attack', mob: 'mobile-attack', ics: 'ics-attack' }[v.m] ?? 'enterprise-attack',
            description: `Tellurion, ${A.at.slice(0, 10)}`,
            techniques: shown.flatMap((x) =>
              family(x)
                .filter((y) => !(a || b) || a?.uses.has(y[0]) || b?.uses.has(y[0]))
                .map((y) => {
                  const m = (a?.uses.has(y[0]) ? 1 : 0) + (b?.uses.has(y[0]) ? 2 : 0);
                  return a && b
                    ? { techniqueID: y[0], color: ['', '#4aa8ff', '#f3d250', '#2ee08f'][m], comment: tag[m] }
                    : { techniqueID: y[0], score: a && a.people > 1 ? (a.uses.get(y[0]) ?? 0) : uses(y, by) };
                }),
            ),
            gradient: { colors: ['#ffffff', '#1f79b0'], minValue: 0, maxValue: top },
          },
          null,
          1,
        ),
      );
    grid.replaceChildren(
      ...cols.map(([k, name, id]) => {
        const l = heads.filter((x) => x[2].includes(k)).sort((a, b) => +fits(b) - +fits(a) || val(b) - val(a));
        return h(
          'section',
          null,
          h('h2', null, name, h('small', null, `${id} · ${num(l.length)}`)),
          l.map((x) =>
            h(
              'button',
              {
                type: 'button',
                class: `${fits(x) ? '' : 'dim'}${a && b && fits(x) ? ` m${mark(x)}` : ''}`,
                style: { '--a': (0.06 + 0.6 * Math.sqrt(val(x) / top)).toFixed(3) },
                on: { click: () => open(x) },
              },
              h('span', null, x[1]),
              h(
                'small',
                null,
                h('span', { class: 'mono' }, x[0]),
                kids.has(x[0]) ? ` · +${kids.get(x[0])!.length}` : '',
                h('b', null, a && b && fits(x) ? tag[mark(x)] : num(val(x))),
              ),
            ),
          ),
        );
      }),
    );
  }
  app.replaceChildren(
    hero(
      ['attack', num(A.ent.tech.filter((x) => !x[0].includes('.')).length), t('mx_k1'), t('mx_ent')],
      ['attack', num(A.ent.tech.filter((x) => x[0].includes('.')).length), t('mx_k2'), t('mx_ent')],
      ['c2', num(A.mob.tech.length), t('mx_k1'), w('mob')],
      ['ot', num(A.ics.tech.length), t('mx_k1'), t('mx_ics')],
      ['apt', num(people.length), t('mx_k3')],
      ['c2', num(A.soft.length), t('mx_k4')],
    ),
    f.el,
    saver('attack-techniques', () => ({
      head: ['id', 'name', 'tactics', 'groups', 'campaigns', 'software', 'url'],
      rows: shown.map((x) => [
        x[0],
        x[1],
        x[2].join(' '),
        x[4],
        x[5],
        x[6],
        `https://attack.mitre.org/techniques/${x[0].replace('.', '/')}/`,
      ]),
    })),
    h('p', null, h('button', { type: 'button', class: 'mini', on: { click: () => layer() } }, w('layer'))),
    key,
    grid,
    h('h2', { class: 'sec' }, t('mx_assets')),
    h('p', { class: 'note' }, t('mx_assets_s')),
    h(
      'ul',
      { class: 'cards' },
      A.ics.assets.map((a) =>
        h(
          'li',
          null,
          h('h2', null, a.name),
          h('p', { lang: 'en' }, a.what),
          h('p', { class: 'go' }, out(`https://attack.mitre.org/assets/${a.id}/`, a.id)),
        ),
      ),
    ),
    h('p', { class: 'note sec' }, t('mx_note')),
  );
  draw();
  const from = () => {
    const x = all.get(location.hash.slice(1));
    if (x) open(x);
  };
  from();
  addEventListener('hashchange', from);
}
