import { path } from '../../i18n';
import { load, type Campaigns, type Knowledge, type Matrix } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { ago, lang, num, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, hero } from '../lib/table';

/** Order of an attack, which the file does not follow for industrial systems. */
const ENT =
    'reconnaissance,resource-development,initial-access,execution,persistence,privilege-escalation,stealth,defense-impairment,defense-evasion,credential-access,discovery,lateral-movement,collection,command-and-control,exfiltration,impact'.split(
      ',',
    ),
  ICS =
    'initial-access,execution,persistence,privilege-escalation,evasion,discovery,lateral-movement,collection,command-and-control,inhibit-response-function,impair-process-control,impact'.split(
      ',',
    );
type Tech = Matrix['ent']['tech'][number];
export default async function (app: HTMLElement) {
  const [A, K, C] = await Promise.all([
    load<Matrix>('attack.json'),
    load<Knowledge>('actors.json'),
    load<Campaigns>('campaigns.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(A.at) });
  const all = new Map([...A.ent.tech, ...A.ics.tech].map((x) => [x[0], x])),
    kids = new Map<string, Tech[]>();
  for (const x of all.values()) {
    const [p, sub] = x[0].split('.');
    if (sub) (kids.get(p) ?? kids.set(p, []).get(p)!).push(x);
  }
  const uses = (x: Tech, at: 4 | 5 | 6) => x[at],
    gics = new Map(A.gics.map((g) => [g[0], g[2]]));
  const open = (x: Tech) => {
    history.replaceState(null, '', `#${x[0]}`);
    const ics = x[0].startsWith('T0'),
      set = ics ? A.ics : A.ent,
      up = x[0].includes('.') ? all.get(x[0].split('.')[0]) : null,
      sub = kids.get(x[0]) ?? [],
      near = (l: string[]) => l.includes(x[0]),
      who = K.actors.filter((a) => near(a.t) || near(gics.get(a.id) ?? [])),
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
          chips(who.slice(0, 60).map((a) => h('a', { href: `${path(lang, 'actors')}#${a.id}` }, a.name))),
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
        id: 'g',
        label: t('mx_of'),
        options: [
          ['', t('allf')],
          ...K.actors
            .filter((a) => a.t.length || gics.get(a.id)?.length)
            .map((a) => [a.id, a.name] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
    ],
    draw,
  );
  let shown: Tech[] = [];
  function draw(v = f.read()) {
    const set = v.m === 'ics' ? A.ics : A.ent,
      order = v.m === 'ics' ? ICS : ENT,
      by = Number(v.by) as 4 | 5 | 6,
      q = fold(v.q),
      g = v.g && K.actors.find((a) => a.id === v.g),
      own = g ? new Set([...g.t, ...(gics.get(g.id) ?? [])]) : null;
    const val = (x: Tech) => Math.max(uses(x, by), ...(kids.get(x[0]) ?? []).map((y) => uses(y, by))),
      fits = (x: Tech) =>
        (!own || own.has(x[0]) || (kids.get(x[0]) ?? []).some((y) => own.has(y[0]))) &&
        (!q || [x, ...(kids.get(x[0]) ?? [])].some((y) => fold(`${y[0]} ${y[1]}`).includes(q)));
    const heads = set.tech.filter((x) => !x[0].includes('.')),
      top = Math.max(1, ...heads.map(val)),
      cols = [...set.tactics].sort((a, b) => ((order.indexOf(a[0]) + 99) % 99) - ((order.indexOf(b[0]) + 99) % 99));
    shown = heads.filter(fits);
    f.count(shown.length, heads.length);
    grid.replaceChildren(
      ...cols.map(([k, name, id]) => {
        const l = heads.filter((x) => x[2].includes(k)).sort((a, b) => val(b) - val(a));
        return h(
          'section',
          null,
          h('h2', null, name, h('small', null, `${id} · ${num(l.length)}`)),
          l.map((x) =>
            h(
              'button',
              {
                type: 'button',
                class: fits(x) ? '' : 'dim',
                style: { '--a': (0.06 + 0.6 * Math.sqrt(val(x) / top)).toFixed(3) },
                on: { click: () => open(x) },
              },
              h('span', null, x[1]),
              h(
                'small',
                null,
                h('span', { class: 'mono' }, x[0]),
                kids.has(x[0]) ? ` · +${kids.get(x[0])!.length}` : '',
                h('b', null, num(val(x))),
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
      ['ot', num(A.ics.tech.length), t('mx_k1'), t('mx_ics')],
      ['apt', num(K.actors.filter((a) => a.t.length).length), t('mx_k3')],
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
