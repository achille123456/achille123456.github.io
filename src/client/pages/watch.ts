/** The reader's own room: what they follow, what is new, their files and notes, and things set side by side. */
import { sector } from '../../i18n';
import { indicator } from '../../../pipeline/indicator.mjs';
import { beats, found, lev, news, read, start, title, w as b, where } from '../bell';
import { spark } from '../lib/charts';
import { load, type Actor, type Group, type Knowledge, type Ransom, type Summary, type Vuln } from '../lib/data';
import { $, fill, h, type Child } from '../lib/dom';
import { groupName } from '../lib/events';
import { colon, ago, day, HUE, lang, num, pct, place, quiet as shut, t, when } from '../lib/fmt';
import { forget, likes, prefer } from '../lib/prefs';
import { clean, join, known, type Kind, type Level } from '../lib/rules';
import { save, saver, stamp } from '../lib/save';
import { addRule, dropRule, isKind, keepIn, onShelf, put, shelf } from '../lib/shelf';
import { fold, grow } from '../lib/table';
import { words } from '../lib/words';
import { COUNTRIES } from '../spots';

const w = words({
  follow: ['What I follow', 'Ce que je suis'],
  alerts: ['Alerts', 'Alertes'],
  files: ['Files and notes', 'Dossiers et notes'],
  compare: ['Compare', 'Comparer'],
  history: ['History', 'Historique'],
  data: ['My data', 'Mes données'],
  parts: ['Parts of my watch', 'Parties de ma veille'],
  add: ['Add', 'Ajouter'],
  kind: ['Kind', 'Type'],
  value: ['Name', 'Nom'],
  from: ['From level', 'À partir du niveau'],
  k_g: ['Ransomware group', 'Groupe de ransomware'],
  k_a: ['Threat group', 'Acteur de menace'],
  k_cc: ['Country', 'Pays'],
  k_sec: ['Sector', 'Secteur'],
  k_cve: ['Vulnerability', 'Vulnérabilité'],
  k_mal: ['Malware', 'Malware'],
  k_word: ['Word, organisation or technology', 'Mot, organisation ou technologie'],
  k_ioc: ['IP address', 'Adresse IP'],
  k_ty: ['Kind of event', 'Type d’événement'],
  ph: ['Type a name…', 'Saisissez un nom…'],
  bad: ['This is not a valid value for this kind.', 'Cette valeur ne convient pas à ce type.'],
  none: [
    'You follow nothing yet. Add a first name above, or start with one of these:',
    'Vous ne suivez encore rien. Ajoutez un premier nom ci-dessus, ou commencez par l’un de ces choix :',
  ],
  s_dz: ['Algeria and Maghreb', 'Algérie et Maghreb'],
  s_health: ['Health', 'Santé'],
  s_kev: ['Flaws just exploited', 'Failles tout juste exploitées'],
  s_ot: ['Industrial alerts', 'Alertes industrielles'],
  seven: ['{n} in 7 days', '{n} en 7 jours'],
  off: ['Pause', 'Suspendre'],
  on: ['Resume', 'Reprendre'],
  del: ['Stop following {n}', 'Ne plus suivre {n}'],
  since: ['followed since {d}', 'suivi depuis le {d}'],
  a_none: [
    'Nothing in the last seven days for what you follow.',
    'Rien ces sept derniers jours pour ce que vous suivez.',
  ],
  a_s: [
    'Everything your rules found in the last seven days. A dot marks what you have not read.',
    'Tout ce que vos règles ont trouvé ces sept derniers jours. Un point marque ce que vous n’avez pas lu.',
  ],
  all: ['Mark all as read', 'Tout marquer comme lu'],
  new: ['New', 'Nouveau'],
  newfile: ['New file', 'Nouveau dossier'],
  fname: ['Name of the file', 'Nom du dossier'],
  note: ['Notes', 'Notes'],
  note_ph: ['Your notes. They stay in this browser.', 'Vos notes. Elles restent dans ce navigateur.'],
  saved: ['Saved in this browser', 'Enregistré dans ce navigateur'],
  f_none: [
    'No file yet. Press “Keep” on the sheet of an event, a flaw, a group or a malware, or create a file.',
    'Aucun dossier pour l’instant. Appuyez sur « Garder » dans la fiche d’un événement, d’une faille, d’un groupe ou d’un malware, ou créez un dossier.',
  ],
  items: ['{n} item(s)', '{n} élément(s)'],
  noitem: ['Nothing kept here yet.', 'Rien n’est encore gardé ici.'],
  move: ['Move to', 'Déplacer vers'],
  out: ['Remove {n}', 'Retirer {n}'],
  dfile: ['Delete this file', 'Supprimer ce dossier'],
  sure: ['Press again to confirm', 'Appuyez encore pour confirmer'],
  text: ['Text file', 'Fichier texte'],
  c_s: [
    'Two to four names of the same kind, side by side. What they share is in bold.',
    'De deux à quatre noms du même type, côte à côte. Ce qu’ils ont en commun est en gras.',
  ],
  c_add: ['Add to the comparison', 'Ajouter à la comparaison'],
  c_few: ['Add at least two names.', 'Ajoutez au moins deux noms.'],
  h_none: ['No alert was marked as read yet.', 'Aucune alerte n’a encore été marquée comme lue.'],
  h_s: ['The last 300 alerts you marked as read.', 'Les 300 dernières alertes que vous avez marquées comme lues.'],
  acked: ['read {d}', 'lue le {d}'],
  d_s: [
    'There is no account. Your watch is stored in this browser only: export it to keep a copy or to move it to another device. “Erase everything” removes all that Tellurion keeps here: rules, files, history, questions to the Copilot, products of your own list and settings.',
    'Il n’y a pas de compte. Votre veille est stockée dans ce navigateur uniquement : exportez-la pour en garder une copie ou la porter sur un autre appareil. « Tout effacer » supprime tout ce que Tellurion garde ici : règles, dossiers, historique, questions au Copilot, produits de votre liste et réglages.',
  ],
  export: ['Export my watch', 'Exporter ma veille'],
  import: ['Import a file', 'Importer un fichier'],
  got: ['Imported: {r} rules and {f} files are now here.', 'Importé : {r} règles et {f} dossiers sont maintenant ici.'],
  wrong: [
    'This file is not a watch exported from Tellurion.',
    'Ce fichier n’est pas une veille exportée de Tellurion.',
  ],
  wipe: ['Erase everything', 'Tout effacer'],
  notify: [
    'System notifications while Tellurion is open in a tab',
    'Notifications du système tant que Tellurion est ouvert dans un onglet',
  ],
  n_no: [
    'This browser refused notifications. You can change this in its settings.',
    'Ce navigateur a refusé les notifications. Vous pouvez changer ce choix dans ses réglages.',
  ],
  mail: [
    'Alerts by e-mail, webhook or messaging need a server that Tellurion does not have yet: they are not available. The Atom and JSON feeds of the API page can be read by any feed reader today.',
    'Les alertes par courriel, webhook ou messagerie demandent un serveur que Tellurion n’a pas encore : elles ne sont pas disponibles. Les flux Atom et JSON de la page API sont lisibles dès aujourd’hui par tout lecteur de flux.',
  ],
  r_claims: ['Claims, 7 / 30 / 90 days', 'Revendications, 7 / 30 / 90 jours'],
  r_total: ['Claims, 12 months', 'Revendications, 12 mois'],
  r_prev: ['30 days before', '30 jours précédents'],
  r_first: ['First claim kept', 'Première revendication gardée'],
  r_last: ['Last claim', 'Dernière revendication'],
  r_year: ['Twelve months', 'Douze mois'],
  r_cc: ['Countries', 'Pays'],
  r_sec: ['Sectors', 'Secteurs'],
  r_press: ['Incidents in the press, 30 / 365 days', 'Incidents dans la presse, 30 / 365 jours'],
  r_claimc: ['Claims, 30 / 365 days', 'Revendications, 30 / 365 jours'],
  r_ip: ['Reported attacking addresses hosted', 'Adresses attaquantes signalées, hébergées'],
  r_c2: ['Command servers hosted', 'Serveurs de commande hébergés'],
  r_apt: ['Groups said to have targeted it', 'Groupes réputés l’avoir visé'],
  r_tech: ['Techniques', 'Techniques'],
  r_soft: ['Tools and malware', 'Outils et malwares'],
  r_from: ['Presumed origin', 'Origine présumée'],
  r_shared: ['{n} in common', '{n} en commun'],
  r_kev: ['On the list of exploited flaws', 'Sur la liste des failles exploitées'],
  r_epss: ['Chance of exploitation within 30 days', 'Probabilité d’exploitation sous 30 jours'],
  r_poc: ['Public exploit', 'Exploit public'],
  r_fix: ['Patch listed', 'Correctif signalé'],
  yes: ['yes', 'oui'],
  no: ['not known', 'non connu'],
});
type Row = [k: string, key: string, name: string, more: string | number];
const LETTER: Partial<Record<Kind, string>> = { g: 'g', a: 'a', mal: 'm', cve: 'v' };
const TYPES = ['kev', 'cve', 'advisory', 'ot', 'incident', 'report', 'apt', 'malware', 'c2'] as const;
let index: Promise<Row[]> | null = null;
const rowsOf = () => (index ??= load<{ rows: Row[] }>('find.json').then((x) => x.rows));

/** Names that fit what is typed, for one kind: [value, name]. */
async function names(k: Kind, q: string): Promise<[string, string][]> {
  const f = fold(q);
  let l: [string, string][] = [];
  if (k === 'cc') l = COUNTRIES.map(([c]) => [c, place(c)]);
  else if (k === 'ty') l = TYPES.map((x) => [x, t(`e_${x}`)]);
  else if (k === 'sec') l = (await load<Ransom>('ransomware.json')).sec365.map(([x]) => [x, sector(lang, x)]);
  else if (LETTER[k]) {
    const all = await rowsOf();
    l = all
      .filter((r) => r[0] === LETTER[k])
      .map((r) => [k === 'mal' ? r[2] || r[1] : r[1], k === 'g' ? groupName(r[1]) : r[2] || r[1]]);
  }
  const at = (s: string) => fold(s).indexOf(f);
  return l
    .filter(([v, n]) => at(n) >= 0 || at(v) >= 0)
    .sort((a, c) => at(a[1]) - at(c[1]) || a[1].length - c[1].length)
    .slice(0, 8);
}
/** A field that proposes names as one types; what is chosen goes to `then`. */
function picker(kinds: Kind[], then: (k: Kind, v: string, n: string) => void, button: string, extra?: Node) {
  const kind = h(
      'select',
      null,
      kinds.map((k) => h('option', { value: k }, w(`k_${k}`))),
    ),
    text = h('input', {
      type: 'search',
      placeholder: w('ph'),
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: 120,
    }),
    list = h('ul', { class: 'offers' }),
    said = h('p', { class: 'note', role: 'status' });
  let turn = 0;
  const done = (v: string, n: string) => {
    then(kind.value as Kind, v, n);
    text.value = '';
    list.replaceChildren();
    said.textContent = '';
  };
  const offer = async () => {
    const mine = ++turn,
      k = kind.value as Kind,
      q = text.value.trim(),
      l = k === 'word' || k === 'ioc' || (!q && k !== 'ty') ? [] : await names(k, q).catch(() => []);
    if (mine !== turn) return;
    fill(
      list,
      l.map(([v, n]) =>
        h(
          'li',
          null,
          h(
            'button',
            { type: 'button', on: { click: () => done(v, n) } },
            n,
            n !== v && k !== 'ty' && k !== 'sec' ? h('small', null, ` ${v}`) : null,
          ),
        ),
      ),
    );
  };
  text.addEventListener('input', () => void offer());
  kind.addEventListener('change', () => void offer());
  return h(
    'form',
    {
      class: 'filters adder',
      on: {
        submit: async (e: Event) => {
          e.preventDefault();
          const k = kind.value as Kind,
            q = text.value.trim();
          if (!q) return text.focus();
          if (k === 'word' && fold(q).length > 2) return done(q, q);
          if (k === 'ioc' && indicator(q)?.kind.startsWith('ip')) return done(q, q);
          if (k === 'cve' && /^CVE-\d{4}-\d{4,}$/i.test(q)) return done(q.toUpperCase(), q.toUpperCase());
          const l = await names(k, q).catch(() => []);
          if (l.length && k !== 'word' && k !== 'ioc') return done(...l[0]);
          said.textContent = w('bad');
        },
      },
    },
    h('label', null, w('kind'), kind),
    h('label', { class: 'wide' }, w('value'), text),
    extra ?? null,
    h('button', { class: 'mini' }, button),
    list,
    said,
  );
}
const twice = (label: string, go: () => void) => {
  let armed = 0;
  const el = h('button', { type: 'button', class: 'mini' }, label);
  el.addEventListener('click', () => {
    if (armed) return go();
    el.textContent = w('sure');
    armed = window.setTimeout(() => ((armed = 0), (el.textContent = label)), 4000);
  });
  return el;
};
type Tab = 'follow' | 'alerts' | 'files' | 'compare' | 'history' | 'data';
const TABS: Tab[] = ['follow', 'alerts', 'files', 'compare', 'history', 'data'];

export default async function (app: HTMLElement) {
  const P = await beats();
  await start();
  $('#stamp')!.textContent = t('updated', { t: ago(P.at) });
  const bar = h('div', { class: 'seg tabs6', role: 'group', 'aria-label': w('parts') }),
    room = h('div', { class: 'room' });
  /** The tab named by the address, taken from our own list and never from the address itself. */
  const asked = () => TABS.find((x) => x === location.hash.slice(1));
  let at: Tab = asked() ?? 'follow';
  const go = (x: Tab) => {
    at = x;
    history.replaceState(null, '', `#${x}`);
    draw();
  };
  const min = h(
      'select',
      null,
      ([0, 1, 2, 3] as const).map((l) => h('option', { value: l }, b(`l${l}`))),
    ),
    adder = picker(
      ['g', 'a', 'cc', 'sec', 'cve', 'mal', 'word', 'ty', 'ioc'],
      (k, v, n) => void addRule(k, v, n, Number(min.value) as Level),
      w('add'),
      h('label', null, w('from'), min),
    );

  const follow = () => {
    const rules = shelf().rules,
      m = found();
    if (!rules.length)
      return [
        adder,
        h('p', null, w('none')),
        h(
          'p',
          { class: 'acts' },
          (
            [
              ['s_dz', () => (['DZ', 'MA', 'TN', 'LY', 'MR'] as const).forEach((c) => addRule('cc', c, place(c)))],
              ['s_health', () => addRule('sec', 'Healthcare', sector(lang, 'Healthcare'))],
              ['s_kev', () => addRule('ty', 'kev', t('e_kev'))],
              ['s_ot', () => addRule('ty', 'ot', t('e_ot'))],
            ] as const
          ).map(([k, f]) => h('button', { type: 'button', class: 'mini', on: { click: () => f() } }, w(k))),
        ),
      ];
    return [
      adder,
      h(
        'ul',
        { class: 'rulers' },
        rules.map((r) => {
          const n = m.filter((x) => x.r.some((y) => y.id === r.id)).length,
            sel = h(
              'select',
              {
                'aria-label': `${w('from')}${colon} ${r.n}`,
                on: {
                  change: (e: Event) =>
                    void put(
                      (s) =>
                        (s.rules.find((x) => x.id === r.id)!.min = Number(
                          (e.target as HTMLSelectElement).value,
                        ) as Level),
                    ),
                },
              },
              ([0, 1, 2, 3] as const).map((l) => h('option', { value: l, selected: l === r.min }, b(`l${l}`))),
            );
          return h(
            'li',
            { class: r.on ? '' : 'off' },
            h('div', null, h('b', null, r.n), h('small', null, `${w(`k_${r.k}`)} · ${w('since', { d: day(r.at) })}`)),
            h('span', { class: 'n' }, w('seven', { n: num(n) })),
            sel,
            h(
              'button',
              {
                type: 'button',
                class: 'mini',
                'aria-pressed': String(!r.on),
                on: {
                  click: () =>
                    void put((s) => {
                      const x = s.rules.find((y) => y.id === r.id)!;
                      x.on = !x.on;
                      if (x.on) x.at = new Date().toISOString();
                    }),
                },
              },
              w(r.on ? 'off' : 'on'),
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'x',
                'aria-label': w('del', { n: r.n }),
                on: { click: () => dropRule(r.k, r.v) },
              },
              '×',
            ),
          );
        }),
      ),
    ];
  };
  const alerts = () => {
    const l = found(),
      fresh = news(),
      isNew = new Set(fresh.map((x) => x.b.id)),
      list = grow<(typeof l)[number]>(
        (x) =>
          h(
            'li',
            { class: isNew.has(x.b.id) ? 'new' : '' },
            lev(x.l),
            h('a', { href: where(x.b) }, title(x.b)),
            h(
              'small',
              null,
              [
                isNew.has(x.b.id) ? w('new') : '',
                x.r.map((r) => r.n).join(', '),
                t(`ss_${x.b.st as 'claimed'}`),
                ago(known(x.b)),
                x.b.was ? t('k_was_v', { s: t(`ss_${x.b.was[0] as 'claimed'}`), d: when(x.b.was[1]) }) : '',
              ]
                .filter(Boolean)
                .join(' · '),
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'mini',
                on: {
                  click: (e: Event) => {
                    keepIn('fav', { id: x.b.id, t: title(x.b), u: where(x.b) });
                    (e.target as HTMLElement).textContent = '✓';
                  },
                },
              },
              t('k_keep'),
            ),
          ),
        () => {
          const el = h('ul', { class: 'bells wide' });
          return { el, into: el };
        },
        40,
      );
    list.show(l);
    return [
      h('p', { class: 'note' }, w(l.length ? 'a_s' : 'a_none')),
      fresh.length
        ? h(
            'p',
            { class: 'acts' },
            h(
              'button',
              { type: 'button', class: 'mini', on: { click: () => read(fresh) } },
              `${w('all')} (${num(fresh.length)})`,
            ),
          )
        : null,
      l.length ? list.el : null,
      l.length
        ? saver('watch-alerts', () => ({
            head: 'level,title,rule,status,published,first_collected,country,sector,url'.split(','),
            rows: l.map((x) => [
              b(`l${x.l}`),
              title(x.b),
              x.r.map((r) => r.n).join('; '),
              x.b.st,
              x.b.at,
              x.b.n,
              x.b.cc,
              x.b.sec,
              x.b.u,
            ]),
          }))
        : null,
    ];
  };
  const files = () => {
    const S = shelf(),
      name = h('input', { type: 'text', maxlength: 80, autocomplete: 'off' });
    const make = h(
      'form',
      {
        class: 'filters adder',
        on: {
          submit: (e: Event) => {
            e.preventDefault();
            const n = name.value.trim();
            if (n)
              put((s) =>
                s.files.unshift({
                  id: `f${Date.now().toString(36)}`,
                  n,
                  note: '',
                  items: [],
                  at: new Date().toISOString(),
                }),
              );
          },
        },
      },
      h('label', { class: 'wide' }, w('fname'), name),
      h('button', { class: 'mini' }, w('newfile')),
    );
    return [
      make,
      S.files.length ? null : h('p', { class: 'note' }, w('f_none')),
      S.files.map((f) => {
        const said = h('small', { role: 'status' }),
          note = h('textarea', { rows: 5, maxlength: 20000, placeholder: w('note_ph') });
        note.value = f.note;
        let timer = 0;
        note.addEventListener('input', () => {
          clearTimeout(timer);
          said.textContent = '…';
          timer = window.setTimeout(() => {
            quiet = true;
            if (
              put((s) => {
                const x = s.files.find((y) => y.id === f.id);
                if (x) x.note = note.value;
              })
            )
              said.textContent = w('saved');
            quiet = false;
          }, 400);
        });
        return h(
          'section',
          { class: 'afile' },
          h('header', null, h('h2', null, f.n), h('span', null, w('items', { n: num(f.items.length) }))),
          f.items.length
            ? h(
                'ul',
                null,
                f.items.map((m) =>
                  h(
                    'li',
                    null,
                    h('a', { href: m.u }, m.t),
                    h('small', null, day(m.at)),
                    S.files.length > 1
                      ? h(
                          'select',
                          {
                            'aria-label': `${w('move')}${colon} ${m.t}`,
                            on: {
                              change: (e: Event) => {
                                const to = (e.target as HTMLSelectElement).value;
                                put((s) => {
                                  const a = s.files.find((x) => x.id === f.id)!,
                                    z = s.files.find((x) => x.id === to);
                                  if (!z) return;
                                  a.items = a.items.filter((x) => x.id !== m.id);
                                  if (!z.items.some((x) => x.id === m.id)) z.items.unshift(m);
                                });
                              },
                            },
                          },
                          h('option', { value: '' }, `${w('move')}…`),
                          S.files.filter((x) => x.id !== f.id).map((x) => h('option', { value: x.id }, x.n)),
                        )
                      : null,
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'x',
                        'aria-label': w('out', { n: m.t }),
                        on: {
                          click: () =>
                            void put((s) => {
                              const x = s.files.find((y) => y.id === f.id)!;
                              x.items = x.items.filter((y) => y.id !== m.id);
                            }),
                        },
                      },
                      '×',
                    ),
                  ),
                ),
              )
            : h('p', { class: 'note' }, w('noitem')),
          h('label', null, w('note'), note),
          h(
            'p',
            { class: 'acts' },
            h(
              'button',
              {
                type: 'button',
                class: 'mini',
                on: {
                  click: () =>
                    save(
                      `tellurion-${stamp()}.txt`,
                      'text/plain;charset=utf-8',
                      `${f.n}\n${'='.repeat(f.n.length)}\n\n${shelf().files.find((x) => x.id === f.id)?.note ?? ''}\n\n${f.items.map((m) => `- ${m.t}\n  ${new URL(m.u, location.origin).href}`).join('\n')}\n`,
                    ),
                },
              },
              w('text'),
            ),
            twice(w('dfile'), () => void put((s) => (s.files = s.files.filter((x) => x.id !== f.id)))),
            said,
          ),
        );
      }),
    ];
  };
  const history_ = () => {
    const l = shelf().done;
    return [
      h('p', { class: 'note' }, w(l.length ? 'h_s' : 'h_none')),
      h(
        'ul',
        { class: 'bells wide' },
        l.map((d) =>
          h(
            'li',
            null,
            lev(d.l),
            h('span', null, d.t),
            h('small', null, `${d.r} · ${day(d.at)} · ${w('acked', { d: when(d.ack) })}`),
          ),
        ),
      ),
    ];
  };
  const mine = () => {
    const said = h('p', { class: 'note', role: 'status' }),
      file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr' }),
      ask = h('input', { type: 'checkbox' });
    ask.checked = likes('notify') === '1' && 'Notification' in window && Notification.permission === 'granted';
    ask.addEventListener('change', async () => {
      if (ask.checked && (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')) {
        ask.checked = false;
        said.textContent = w('n_no');
      }
      prefer('notify', ask.checked ? '1' : '0');
    });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        if (f.size > 5e6) throw new Error('size');
        const x = JSON.parse(await f.text()) as { v?: number; rules?: unknown };
        if (x?.v !== 1 || !Array.isArray(x.rules)) throw new Error('shape');
        const all = join(shelf(), clean(x));
        put((s) => Object.assign(s, all));
        note = w('got', { r: num(all.rules.length), f: num(all.files.length) });
      } catch {
        note = w('wrong');
      }
      draw();
    });
    said.textContent = note;
    note = '';
    return [
      h('p', { class: 'say2' }, w('d_s')),
      h(
        'p',
        { class: 'acts' },
        h(
          'button',
          {
            type: 'button',
            class: 'mini',
            on: {
              click: () =>
                save(`tellurion-watch-${stamp()}.json`, 'application/json', JSON.stringify(shelf(), null, 1)),
            },
          },
          w('export'),
        ),
        h('label', { class: 'mini' }, w('import'), file),
        twice(w('wipe'), () => (forget(), location.reload())),
      ),
      said,
      h('label', { class: 'tick' }, ask, ` ${w('notify')}`),
      h('p', { class: 'note' }, w('mail')),
    ];
  };
  let note = '',
    quiet = false;
  // ── side by side ──
  const q = new URLSearchParams(location.search).get('vs')?.split('|') ?? [];
  let ck: Kind = isKind(q[0] ?? '') ? (q[0] as Kind) : 'g',
    cv: [string, string][] = q.slice(1, 5).map((x) => [x, x]);
  const table = h('div', { class: 'scroll' }),
    cadd = picker(
      ['g', 'a', 'cc', 'cve'],
      (k, v, n) => {
        if (k !== ck) cv = [];
        ck = k;
        if (cv.length < 4 && !cv.some((x) => x[0] === v)) cv.push([v, n]);
        history.replaceState(null, '', `?vs=${encodeURIComponent([ck, ...cv.map((x) => x[0])].join('|'))}#compare`);
        void side();
      },
      w('c_add'),
    );
  const common = (l: string[][], name: (x: string) => string) =>
    l.map((x, i) =>
      x.map((y, j) => [j ? ', ' : '', l.some((z, k) => k !== i && z.includes(y)) ? h('b', null, name(y)) : name(y)]),
    );
  async function side() {
    if (cv.length < 2)
      return fill(table, h('p', { class: 'note' }, cv.length ? `${cv[0][1]} · ${w('c_few')}` : w('c_few')));
    let rows: [string, (Node | string | unknown[])[]][] = [];
    if (ck === 'g') {
      const R = await load<Ransom>('ransomware.json'),
        l = cv.map(([v]) => R.groups.find((g) => g.g === v)).filter((x): x is Group => !!x);
      cv = l.map((g) => [g.g, groupName(g.g)]);
      rows = [
        [w('r_claims'), l.map((g) => `${num(g.n7)} / ${num(g.n30)} / ${num(g.n90)}`)],
        [w('r_prev'), l.map((g) => num(g.p30))],
        [w('r_total'), l.map((g) => num(g.n))],
        [w('r_year'), l.map((g) => spark(g.m, HUE.ransom, 110, 26))],
        [w('r_first'), l.map((g) => day(g.first))],
        [w('r_last'), l.map((g) => day(g.last))],
        [
          w('r_cc'),
          common(
            l.map((g) => g.cc.map((x) => x[0])),
            place,
          ),
        ],
        [
          w('r_sec'),
          common(
            l.map((g) => g.sec.map((x) => x[0])),
            (x) => sector(lang, x),
          ),
        ],
      ];
    } else if (ck === 'cc') {
      const S = await load<Summary>('summary.json'),
        l = cv.map(([v]) => S.countries[v] ?? {});
      cv = cv.map(([v]) => [v, place(v)]);
      rows = [
        [w('r_claimc'), l.map((c, i) => (shut(cv[i][0]) ? '–' : `${num(c.rw30 ?? 0)} / ${num(c.rw365 ?? 0)}`))],
        [w('r_press'), l.map((c, i) => (shut(cv[i][0]) ? '–' : `${num(c.inc30 ?? 0)} / ${num(c.inc365 ?? 0)}`))],
        [w('r_ip'), l.map((c) => num(c.a ?? 0))],
        [w('r_c2'), l.map((c) => num(c.c2 ?? 0))],
        [w('r_apt'), l.map((c) => num(c.apt ?? 0))],
      ];
    } else if (ck === 'a') {
      const K = await load<Knowledge>('actors.json'),
        l = cv.map(([v]) => K.actors.find((a) => a.id === v)).filter((x): x is Actor => !!x),
        tech = new Map(K.tech.map((x) => [x[0], x[1]])),
        soft = new Map(K.soft.map((x) => [x[0], x[1]])),
        cut = (m: string[][], name: (x: string) => string) => {
          const all = m[0].filter((x) => m.every((y) => y.includes(x)));
          return m.map((x) => [
            h('div', null, num(x.length)),
            all.length
              ? h(
                  'small',
                  null,
                  `${w('r_shared', { n: num(all.length) })}${colon} ${all.slice(0, 8).map(name).join(', ')}${all.length > 8 ? '…' : ''}`,
                )
              : null,
          ]);
        };
      cv = l.map((a) => [a.id, a.name]);
      rows = [
        [w('r_from'), l.map((a) => (a.from ? place(a.from) : w('no')))],
        [
          w('r_cc'),
          common(
            l.map((a) => a.to),
            place,
          ),
        ],
        [
          w('r_sec'),
          common(
            l.map((a) => a.sectors),
            (x) => x,
          ),
        ],
        [
          w('r_tech'),
          l.length
            ? cut(
                l.map((a) => a.t),
                (x) => `${x} ${tech.get(x) ?? ''}`,
              )
            : [],
        ],
        [
          w('r_soft'),
          l.length
            ? cut(
                l.map((a) => a.s),
                (x) => soft.get(x) ?? x,
              )
            : [],
        ],
      ];
    } else {
      const V = (await load<{ vulns: Vuln[] }>('vulns.json')).vulns,
        l = cv.map(([v]) => V.find((x) => x.c === v));
      rows = [
        [t('v_product'), l.map((x) => (x ? `${x.ve} ${x.p}` : w('no')))],
        ['CVSS', l.map((x) => (x?.s ? String(x.s) : w('no')))],
        [w('r_epss'), l.map((x) => (x?.e != null ? pct(x.e, 1) : w('no')))],
        [w('r_kev'), l.map((x) => (x?.a ? day(x.a) : w('no')))],
        [w('r_poc'), l.map((x) => (x?.x ? w('yes') : w('no')))],
        [w('r_fix'), l.map((x) => (x?.fx ? w('yes') : w('no')))],
        [t('f_pri'), l.map((x) => (x ? t(`pr_${x.pr}`) : w('no')))],
      ];
    }
    fill(
      table,
      h(
        'table',
        { class: 'tb sides' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('td', null),
            cv.map(([v, n]) =>
              h(
                'th',
                { scope: 'col' },
                n,
                ' ',
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'x',
                    'aria-label': w('out', { n }),
                    on: { click: () => ((cv = cv.filter((x) => x[0] !== v)), void side()) },
                  },
                  '×',
                ),
              ),
            ),
          ),
        ),
        h(
          'tbody',
          null,
          rows.map(([k, l]) =>
            h(
              'tr',
              null,
              h('th', { scope: 'row' }, k),
              l.map((x) => h('td', null, x as Node)),
            ),
          ),
        ),
      ),
    );
  }
  const compare = () => {
    void side();
    return [h('p', { class: 'note' }, w('c_s')), cadd, table];
  };
  const ROOMS = new Map<Tab, () => Child[]>([
    ['follow', follow],
    ['alerts', alerts],
    ['files', files],
    ['compare', compare],
    ['history', history_],
    ['data', mine],
  ]);
  function draw() {
    const n = news().length;
    fill(
      bar,
      TABS.map((x) =>
        h(
          'button',
          { type: 'button', 'aria-pressed': String(x === at), on: { click: () => go(x) } },
          w(x),
          x === 'alerts' && n ? h('i', { class: 'dot' }, num(n)) : null,
        ),
      ),
    );
    const inside = ROOMS.get(at);
    fill(room, h('h2', { class: 'sec' }, w(at)), typeof inside === 'function' ? inside() : []);
  }
  onShelf(() => {
    if (!quiet) draw();
  });
  addEventListener('hashchange', () => {
    const x = asked();
    if (x) {
      at = x;
      draw();
    }
  });
  app.replaceChildren(bar, room);
  draw();
}
