/** Command servers: what is listed today, what has left the lists, and where it was hosted. Hosting is not identity. */
import { path } from '../../i18n';
import { bars, columns, figure } from '../lib/charts';
import { load, watch, type Campaigns, type Exposed, type Knowledge, type Servers, type Server } from '../lib/data';
import { $, h, out } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { colon, ago, day, defang, HUE, lang, num, place, SOURCE, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';
import { words } from '../lib/words';

const w = words({
  k1: ['Listed now', 'Listés en ce moment'],
  k2: ['Seen first over 24 hours', 'Vus pour la première fois en 24 h'],
  k3: ['Left the lists', 'Sortis des listes'],
  k3s: ['since {d}', 'depuis le {d}'],
  k4: ['Countries hosting them', 'Pays qui les hébergent'],
  k5: ['Names, without an address', 'Noms, sans adresse'],
  tools: ['Tools they run', 'Outils qu’ils font tourner'],
  tools_s: [
    'Attack tools recognised on these servers. Some are also sold to testers: a listed server is suspect, not proven.',
    'Outils d’attaque reconnus sur ces serveurs. Certains sont aussi vendus à des testeurs : un serveur listé est suspect, pas prouvé.',
  ],
  lands: ['Where they are hosted', 'Où ils sont hébergés'],
  lands_s: [
    'Country of the address. It says where a machine was rented, never who rents it nor from where.',
    'Pays de l’adresse. Il dit où une machine a été louée, jamais par qui ni depuis où.',
  ],
  nets: ['Networks that host them', 'Réseaux qui les hébergent'],
  nets_s: [
    'A large host appears here because it has many customers, not because it is an accomplice.',
    'Un grand hébergeur apparaît ici parce qu’il a beaucoup de clients, pas parce qu’il est complice.',
  ],
  move: ['Listed, day after day', 'Listés, jour après jour'],
  move_s: [
    'This memory began on {d}. Each day adds a bar.',
    'Cette mémoire a commencé le {d}. Chaque jour ajoute une barre.',
  ],
  came: ['New', 'Nouveaux'],
  left: ['Left', 'Sortis'],
  back: ['Came back', 'Revenus'],
  find: ['Address, name, tool or network', 'Adresse, nom, outil ou réseau'],
  tool: ['Tool', 'Outil'],
  st: ['Status', 'Statut'],
  on: ['Listed', 'Listé'],
  off: ['Left the lists', 'Sorti des listes'],
  kind: ['Kind', 'Nature'],
  ip: ['Address', 'Adresse'],
  dom: ['Name', 'Nom'],
  net: ['Network', 'Réseau'],
  first: ['First seen', 'Vu la première fois'],
  last: ['Last listed', 'Listé la dernière fois'],
  before: ['before {d}', 'avant le {d}'],
  gone_s: [
    'It is no longer in the list. That can mean it was shut down, moved, or simply not seen for a month.',
    'Il n’est plus dans la liste. Il a pu être fermé, déplacé, ou simplement ne plus être vu depuis un mois.',
  ],
  users: ['Groups documented as using this tool', 'Groupes documentés comme utilisant cet outil'],
  users_s: [
    'Anyone can get this tool. Nothing here says that this server belongs to one of them.',
    'N’importe qui peut se procurer cet outil. Rien ne dit ici que ce serveur appartient à l’un d’eux.',
  ],
  camps: ['Campaigns where it was used', 'Campagnes où il a servi'],
  sheet: ['Sheet of the tool', 'Fiche de l’outil'],
  lab: ['Look it up in the IOC lab', 'Le chercher dans le laboratoire d’IOC'],
  seen: ['What these servers show to the Internet', 'Ce que ces serveurs montrent à Internet'],
  seen_s: [
    '{n} of the {m} listed addresses have been looked up so far, and {k} are known to Shodan. Each one is looked up again every week: this is not live. Nothing is sent to the servers themselves.',
    '{n} des {m} adresses listées ont été cherchées jusqu’ici, et Shodan en connaît {k}. Chacune est recherchée de nouveau chaque semaine : ce n’est pas du direct. Rien n’est envoyé aux serveurs eux-mêmes.',
  ],
  ports: ['Open ports', 'Ports ouverts'],
  ports_s: [
    'The most frequent. One server counts once for each port.',
    'Les plus fréquents. Un serveur compte une fois par port.',
  ],
  soft: ['Software recognised', 'Logiciels reconnus'],
  soft_s: [
    'Most of it is ordinary: using it is no sign of guilt.',
    'La plupart sont ordinaires : s’en servir ne prouve rien.',
  ],
  holes: ['Possible flaws', 'Failles possibles'],
  holes_s: [
    'Deduced from the version displayed, never tested: a corrected server can still appear here.',
    'Déduites de la version affichée, jamais testées : un serveur corrigé peut encore y figurer.',
  ],
  n_srv: ['Servers', 'Serveurs'],
  names: ['Machine names', 'Noms de la machine'],
  marks: ['Labels', 'Étiquettes'],
  marks_s: ['Given by Shodan, automatically.', 'Posées par Shodan, automatiquement.'],
  'tg_self-signed': ['Home-made certificate', 'Certificat fait maison'],
  'tg_eol-product': ['Software no longer maintained', 'Logiciel plus maintenu'],
  'tg_eol-os': ['System no longer maintained', 'Système plus maintenu'],
  tg_cloud: ['Rented in the cloud', 'Loué dans le cloud'],
  tg_cdn: ['Behind a relay network (CDN)', 'Derrière un réseau de relais (CDN)'],
  tg_c2: ['Command server', 'Serveur de commande'],
  'tg_open-dir': ['Folder open to all', 'Dossier ouvert à tous'],
  tg_pqc: ['Encryption ready for quantum computers', 'Chiffrement post-quantique'],
  tg_vpn: ['VPN', 'VPN'],
  tg_proxy: ['Relay (proxy)', 'Relais (proxy)'],
  tg_tor: ['Tor relay', 'Relais Tor'],
  tg_database: ['Database', 'Base de données'],
  tg_honeypot: ['Probable decoy (honeypot)', 'Leurre probable (honeypot)'],
  tg_starttls: ['Mail encryption', 'Chiffrement du courrier'],
  tg_ai: ['Artificial intelligence tool', 'Outil d’IA'],
  tg_compromised: ['Reported as hacked', 'Signalé comme piraté'],
  tg_malware: ['Malware', 'Malware'],
  tg_scanner: ['Scans the Internet', 'Explore Internet'],
  tg_iot: ['Connected object', 'Objet connecté'],
  tg_devops: ['Development tool', 'Outil de développement'],
  look: ['Looked up on', 'Recherché le'],
  credit: ['Data: Shodan InternetDB, © Shodan', 'Données : Shodan InternetDB, © Shodan'],
  list: ['The servers', 'Les serveurs'],
  more: ['Other infrastructure', 'Autres infrastructures'],
  m_ips: ['Addresses that attack, scan or phish', 'Adresses qui attaquent, explorent ou hameçonnent'],
  m_ph: ['Domains reported for phishing', 'Domaines signalés pour phishing'],
  m_rw: ['Ransomware groups and their claims', 'Groupes de ransomware et leurs revendications'],
  lim: ['What is missing', 'Ce qui manque'],
  lim_s: [
    'Open lists see almost only Cobalt Strike: other tools are under-represented. Certificates and sites that hand out malware are not shown, for want of a free source that allows it. Nothing here contacts these machines, and neither should you.',
    'Les listes ouvertes voient presque uniquement Cobalt Strike : les autres outils sont sous-représentés. Les certificats et les sites qui distribuent des malwares ne sont pas affichés, faute de source gratuite qui le permette. Rien ici ne contacte ces machines, et vous ne devriez pas non plus.',
  ],
});
/** The label in the reader's language, or as Shodan writes it. */
const label = (k: string) => (w.has(`tg_${k}`) ? w(`tg_${k}` as 'tg_c2') : k);
const NVD = 'https://nvd.nist.gov/vuln/detail/';
const time = (s: string | null) => (s ? s.replace(/^(.{13})Z$/, '$1:00:00Z') : null);
const count = <T>(l: Server[], f: (r: Server) => T | null | 0 | '') => {
  const m = new Map<T, number>();
  for (const r of l) {
    const k = f(r);
    if (k) m.set(k as T, (m.get(k as T) ?? 0) + 1);
  }
  return [...m].sort((a, b) => b[1] - a[1]);
};

export default async function (app: HTMLElement) {
  let D = await load<Servers>('servers.json');
  // The page stands without it, and says nothing about it when it is missing.
  let seen = await load<Exposed>('exposed.json').catch(() => null);
  const stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(D.at) })),
    from = () => day(D.since),
    net = (r: Server) => (r[5] ? (D.nets[r[5]] ?? '') : '');
  const credit = () => h('p', { class: 'note' }, out('https://internetdb.shodan.io/', w('credit')));
  /** What one server shows, for its sheet. */
  function shows(v: string): Node[] {
    const x = seen?.rows.find((r) => r[0] === v);
    if (!x) return [];
    const [, read, ports, soft, names, tags, flaws] = x;
    return [
      h('h3', null, w('seen')),
      facts([
        [w('ports'), ports.length ? h('code', null, ports.join(', ')) : null],
        [w('soft'), soft.length ? soft.join(', ') : null],
        [w('names'), names.length ? h('code', null, names.map(defang).join(', ')) : null],
        [w('marks'), tags.length ? tags.map(label).join(', ') : null],
        [w('look'), day(read)],
      ]),
      ...(flaws.length
        ? [
            h('h3', null, `${w('holes')} (${num(flaws.length)})`),
            h('p', { class: 'note' }, w('holes_s')),
            h(
              'p',
              { class: 'chips' },
              flaws.slice(0, 60).map((c) => out(NVD + c, c)),
            ),
          ]
        : []),
      credit(),
    ];
  }
  const open_ = h('div');
  function exposed() {
    const E = seen;
    if (!E?.known) return open_.replaceChildren();
    const chart = (title: string, note: string, head: string, l: [string | number, number][], flaw = false) =>
      l.length
        ? figure(
            title,
            note,
            bars({
              rows: l.slice(0, 10).map(([k, v]) => ({ name: flaw ? out(NVD + k, String(k)) : String(k), v })),
              color: HUE.c2,
              val: num,
            }),
            () => ({ head: [head, w('n_srv')], rows: l.map(([k, n]) => [String(k), n]) }),
          )
        : null;
    open_.replaceChildren(
      h('h2', { class: 'sec' }, w('seen')),
      h('p', { class: 'note' }, w('seen_s', { n: num(E.asked), m: num(E.all), k: num(E.known) })),
      h(
        'div',
        { class: 'grid2 sec wraps' },
        chart(w('ports'), w('ports_s'), w('ports'), E.ports),
        chart(w('soft'), w('soft_s'), w('soft'), E.soft),
        chart(
          w('marks'),
          w('marks_s'),
          w('marks'),
          (E.tags ?? []).map(([k, n]) => [label(k), n] as [string, number]),
        ),
        chart(w('holes'), w('holes_s'), w('holes'), E.flaws, true),
      ),
      credit(),
    );
  }
  async function open(r: Server) {
    const [v, name, tool, port, cc, as, first, last, gone, src, soft] = r;
    const draw = (more: (Node | null)[] = []) =>
      dialog(
        defang(v),
        h(
          'p',
          { class: 'tags' },
          h('span', { class: 'type c2' }, tool),
          h('span', { class: `st ${gone ? '' : 'observed'}` }, gone ? w('off') : w('on')),
        ),
        gone ? h('p', { class: 'note' }, w('gone_s')) : null,
        facts([
          [name ? w('dom') : w('ip'), h('code', null, defang(v), port ? `:${port}` : '')],
          [t('k_host'), name ? null : cc ? place(cc) : t('k_none')],
          [w('net'), as ? `${net(r)} (AS${as})` : null],
          [w('first'), first ? ago(time(first)!) : w('before', { d: from() })],
          [w('last'), last && ago(time(last)!)],
          [t('source'), SOURCE[src] ?? src],
        ]),
        h('p', { class: 'note' }, t('k_host_n')),
        ...shows(v),
        ...more,
        h('p', { class: 'go' }, h('a', { href: `${path(lang, 'ioc')}#${encodeURIComponent(v)}` }, w('lab'))),
      );
    draw();
    if (!soft) return;
    const [K, C] = await Promise.all([load<Knowledge>('actors.json'), load<Campaigns>('campaigns.json')]).catch(
        () => [null, null] as const,
      ),
      who = K?.actors.filter((a) => a.s.includes(soft)) ?? [],
      camps = C?.camps.filter((c) => c.s.includes(soft)) ?? [];
    if (!document.querySelector('dialog[open]')) return;
    const chips = (title: string, note: string | null, l: Node[]) =>
      l.length
        ? h(
            'div',
            null,
            h('h3', null, title),
            note ? h('p', { class: 'note' }, note) : null,
            h('p', { class: 'chips' }, l),
          )
        : null;
    draw([
      h('p', { class: 'go' }, h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(tool)}` }, w('sheet'))),
      chips(
        w('users'),
        w('users_s'),
        who.slice(0, 40).map((a) => h('a', { href: `${path(lang, 'actors')}#${a.id}` }, a.name)),
      ),
      chips(
        w('camps'),
        null,
        camps.map((c) => h('a', { href: `${path(lang, 'campaigns')}#${c.id}` }, c.name)),
      ),
    ]);
  }
  const list = grow<Server>(
    (r) =>
      h(
        'tr',
        { class: r[8] ? 'past' : '' },
        h(
          'td',
          { class: 'cut' },
          h(
            'button',
            { type: 'button', class: 'k mono', on: { click: () => void open(r) } },
            defang(r[0]),
            r[3] ? `:${r[3]}` : '',
          ),
        ),
        h('td', null, r[2]),
        h('td', null, r[1] ? '–' : r[4] ? place(r[4]) : t('k_none')),
        h('td', { class: 'cut' }, net(r) || '–'),
        h(
          'td',
          { class: 'r', 'data-h': `${w('first')}${colon}` },
          r[6] ? ago(time(r[6])!) : w('before', { d: from() }),
        ),
        h('td', { class: 'r' }, r[8] ? `${w('off')} ${ago(time(r[7])!)}` : w('on')),
      ),
    table([[w('ip')], [w('tool')], [t('f_country')], [w('net')], [w('first'), 'r'], [w('st'), 'r']]),
    40,
  );
  const names = (l: [string, number][]) => l.map(([k]) => [k, k] as [string, string]);
  const f = filters(
    [
      { id: 'q', label: w('find'), wide: true },
      { id: 'k', label: w('tool'), options: [['', t('all')], ...names(count(D.rows, (r) => r[2]))] },
      {
        id: 'c',
        label: t('f_country'),
        options: [
          ['', t('all')],
          ...count(D.rows, (r) => r[4])
            .map(([c]) => [c, place(c)] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      {
        id: 'n',
        label: w('kind'),
        options: [
          ['', t('allf')],
          ['0', w('ip')],
          ['1', w('dom')],
        ],
      },
      {
        id: 's',
        label: w('st'),
        options: [
          ['', t('all')],
          ['0', w('on')],
          ['1', w('off')],
        ],
      },
    ],
    draw,
  );
  let shown: Server[] = [];
  function draw(v = f.read()) {
    const q = fold(v.q).replace(/\[\.\]/g, '.');
    shown = D.rows.filter(
      (r) =>
        (!v.k || r[2] === v.k) &&
        (!v.c || r[4] === v.c) &&
        (!v.n || r[1] === Number(v.n)) &&
        (!v.s || r[8] === Number(v.s)) &&
        (!q || fold(`${r[0]} ${r[2]} ${net(r)} as${r[5]} ${r[4] ? place(r[4]) : ''}`).includes(q)),
    );
    f.count(shown.length, D.rows.length);
    list.show(shown);
  }
  const top = h('div');
  function figures() {
    const live = D.rows.filter((r) => !r[8]),
      since = new Date(Date.parse(D.at) - 864e5).toISOString(),
      lands = count(live, (r) => r[4]),
      nets = count(live, (r) => r[5]),
      tools = count(live, (r) => r[2]),
      set = (id: string) => (v: string) => {
        f.set(id, v);
        f.el.scrollIntoView();
      };
    top.replaceChildren(
      hero(
        ['c2', num(live.length), w('k1')],
        ['c2', num(live.filter((r) => r[6] && time(r[6])! > since).length), w('k2')],
        ['attack', num(D.rows.length - live.length), w('k3'), w('k3s', { d: from() })],
        ['apt', num(lands.length), w('k4')],
        ['phish', num(live.filter((r) => r[1]).length), w('k5')],
      ),
      h(
        'div',
        { class: 'grid2 sec' },
        figure(
          w('lands'),
          w('lands_s'),
          bars({
            rows: lands.slice(0, 10).map(([c, v]) => ({ name: place(c), v, key: c })),
            color: HUE.c2,
            val: num,
            pick: set('c'),
          }),
          () => ({ head: [t('f_country'), w('k1')], rows: lands.map(([c, n]) => [place(c), n]) }),
        ),
        figure(
          w('nets'),
          w('nets_s'),
          bars({
            rows: nets.slice(0, 10).map(([a, v]) => ({ name: D.nets[a] ?? `AS${a}`, v, key: D.nets[a] ?? `as${a}` })),
            color: HUE.c2,
            val: num,
            pick: set('q'),
          }),
          () => ({ head: [w('net'), 'AS', w('k1')], rows: nets.map(([a, n]) => [D.nets[a] ?? '', a, n]) }),
        ),
        figure(
          w('tools'),
          w('tools_s'),
          bars({
            rows: tools.slice(0, 10).map(([k, v]) => ({ name: k, v, key: k })),
            color: HUE.c2,
            val: num,
            pick: set('k'),
          }),
          () => ({ head: [w('tool'), w('k1')], rows: tools.map(([k, n]) => [k, n]) }),
        ),
        figure(
          w('move'),
          w('move_s', { d: from() }),
          columns({
            label: w('k1'),
            color: HUE.c2,
            x: D.days.map((d) => d[0]),
            y: D.days.map((d) => d[1]),
            name: (i) => `${day(D.days[i][0])} · ${w('came')} ${num(D.days[i][2])} · ${w('left')} ${num(D.days[i][3])}`,
            tick: (i) => (i % Math.ceil(D.days.length / 6) ? null : day(D.days[i][0])),
            val: num,
          }),
          () => ({
            head: [t('r_date'), w('k1'), w('came'), w('left'), w('back')],
            rows: D.days.toReversed().map((d) => [day(d[0]), d[1], d[2], d[3], d[4]]),
          }),
        ),
      ),
    );
  }
  app.replaceChildren(
    top,
    open_,
    h('h2', { class: 'sec' }, w('list')),
    f.el,
    saver('command-servers', () => ({
      head: 'value,kind,tool,port,country_of_the_host,as,network,first_seen,last_listed,status,source'.split(','),
      rows: shown.map((r) => [
        r[0],
        r[1] ? 'domain' : 'ip',
        r[2],
        r[3] || null,
        r[4],
        r[5] || null,
        net(r),
        r[6],
        r[7],
        r[8] ? 'left' : 'listed',
        SOURCE[r[9]] ?? r[9],
      ]),
    })),
    h('p', { class: 'note' }, t('i_block')),
    list.el,
    h('h2', { class: 'sec' }, w('more')),
    h(
      'p',
      { class: 'chips' },
      h('a', { href: path(lang, 'ips') }, w('m_ips')),
      h('a', { href: path(lang, 'phishing') }, w('m_ph')),
      h('a', { href: path(lang, 'ransomware') }, w('m_rw')),
    ),
    h('h2', { class: 'sec' }, w('lim')),
    h('p', { class: 'note' }, w('lim_s')),
  );
  stamp();
  figures();
  draw();
  exposed();
  watch<Exposed>('exposed.json', (x) => {
    seen = x;
    exposed();
  });
  watch<Servers>('servers.json', (x) => {
    D = x;
    stamp();
    figures();
    draw();
  });
}
