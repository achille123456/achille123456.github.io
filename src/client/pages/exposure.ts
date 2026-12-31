/** Attack surface: what is attacked today, and a reader's own list compared here with what is known. Nobody is ever scanned. */
import { path } from '../../i18n';
import { product } from '../desk';
import { asset, concerns, inNet, under, type Asset } from '../lib/assets';
import { bars, figure } from '../lib/charts';
import { load, type Claim, type Infra, type Ip, type Ransom, type Vuln, moment } from '../lib/data';
import { $, fill, h, out, type Child } from '../lib/dom';
import { groupName, priTag } from '../lib/events';
import { ago, day, defang, HUE, lang, num, t } from '../lib/fmt';
import { saver, type Cell } from '../lib/save';
import { grow, hero, table } from '../lib/table';
import { words } from '../lib/words';

const w = words({
  k1: ['Flaws reachable from a network, exploited', 'Failles exploitées, atteignables par le réseau'],
  k1s: ['all years', 'toutes années'],
  k2: ['Added over 90 days', 'Ajoutées en 90 jours'],
  k3: ['Used by ransomware', 'Utilisées par des rançongiciels'],
  k3s: ['according to CISA', 'selon la CISA'],
  k4: ['Without a patch listed', 'Sans correctif référencé'],
  k4s: ['over 90 days', 'sur 90 jours'],
  mine: ['Compare your own list', 'Comparez votre propre liste'],
  mine_s: [
    'Enter only what belongs to you or what you are in charge of. The comparison is made in this browser: nothing typed here is sent, and no machine is contacted.',
    'N’entrez que ce qui vous appartient ou dont vous avez la charge. La comparaison se fait dans ce navigateur : rien de ce que vous tapez n’est envoyé, et aucune machine n’est contactée.',
  ],
  addr: [
    'Addresses, ranges, network numbers and domains, one per line',
    'Adresses, plages, numéros de réseau et domaines, un par ligne',
  ],
  prod: [
    'Products, one per line, with the version if you know it',
    'Produits, un par ligne, avec la version si vous la connaissez',
  ],
  heavy: [
    'With a domain, the list of reported phishing is fetched too (about 4 MB).',
    'Avec un domaine, la liste du phishing signalé est aussi téléchargée (environ 4 Mo).',
  ],
  go: ['Compare', 'Comparer'],
  wait: ['Comparing…', 'Comparaison en cours…'],
  fail: [
    'Part of the data could not be read. Try again in a moment.',
    'Une partie des données n’a pas pu être lue. Réessayez dans un instant.',
  ],
  void: ['Enter at least one line.', 'Entrez au moins une ligne.'],
  cap: ['Only the first {n} lines are compared.', 'Seules les {n} premières lignes sont comparées.'],
  s_net: ['Addresses reported', 'Adresses signalées'],
  s_flaw: ['Flaws to look at', 'Failles à regarder'],
  s_ver: ['{n} of them affect your version', 'dont {n} touchent votre version'],
  s_none: ['Lines with nothing known', 'Lignes sans rien de connu'],
  r_ip: ['{n} [address|addresses] reported for attacks', '{n} [adresse signalée|adresses signalées] pour des attaques'],
  r_ip_s: [
    'A machine of yours that attacks others is most often infected. Look at its outgoing connections. An address can also have changed hands since.',
    'Une de vos machines qui en attaque d’autres est le plus souvent infectée. Regardez ses connexions sortantes. Une adresse peut aussi avoir changé de mains depuis.',
  ],
  r_ph: ['Reported as phishing', 'Signalé comme phishing'],
  r_ph_s: [
    'Your site may have been hijacked: look for pages you did not write.',
    'Votre site a peut-être été détourné : cherchez des pages que vous n’avez pas écrites.',
  ],
  r_c2: ['Listed as a command server', 'Listé comme serveur de commande'],
  r_cl: ['Claimed by a ransomware group', 'Revendiqué par un groupe de rançongiciels'],
  r_cl_s: ['Written by criminals, unverified.', 'Écrit par des criminels, non vérifié.'],
  r_fl: ['{n} exploited [flaw|flaws]', '{n} [faille exploitée|failles exploitées]'],
  r_in: ['Version affected', 'Version touchée'],
  r_ck: ['To check', 'À vérifier'],
  r_no: ['Nothing known here', 'Rien de connu ici'],
  r_bad: [
    'Not understood: an address, a range from /16 to /32, AS and its number, or a domain',
    'Non compris : une adresse, une plage de /16 à /32, AS suivi de son numéro, ou un domaine',
  ],
  no_s: [
    'Nothing known is not proof that all is well: the lists used here see only a part of what happens.',
    'Rien de connu ne prouve pas que tout va bien : les listes utilisées ici ne voient qu’une partie de ce qui se passe.',
  ],
  pub: ['Public records', 'Registres publics'],
  ct: ['Certificates and subdomains', 'Certificats et sous-domaines'],
  rd: ['Registration (RDAP)', 'Enregistrement (RDAP)'],
  imit: ['Look-alikes', 'Imitations'],
  hot: ['Products most often attacked from the network', 'Produits les plus attaqués par le réseau'],
  hot_s: ['Exploited flaws added over the last 12 months', 'Failles exploitées ajoutées ces 12 derniers mois'],
  edge: ['Doors most often forced', 'Portes les plus souvent forcées'],
  edge_s: [
    'Exploited flaws of the equipment that faces the internet, added over the last 12 months. Families recognised by the name of the product.',
    'Failles exploitées des équipements tournés vers internet, ajoutées ces 12 derniers mois. Familles reconnues au nom du produit.',
  ],
  serv: ['Services attacked right now', 'Services attaqués en ce moment'],
  serv_s: ['Addresses reported for attacking each service', 'Adresses signalées pour avoir attaqué chaque service'],
  last: ['Latest flaws reachable from the network', 'Dernières failles atteignables par le réseau'],
  last_s: ['Exploited, and usable without being on the machine', 'Exploitées, et utilisables sans être sur la machine'],
  f_vpn: ['Firewalls and VPN', 'Pare-feu et VPN'],
  f_mail: ['Mail servers', 'Serveurs de messagerie'],
  f_web: ['Sites and web servers', 'Sites et serveurs web'],
  f_remote: ['Remote access and IT management', 'Accès à distance et gestion du parc'],
  f_file: ['File transfer and sharing', 'Transfert et partage de fichiers'],
  f_box: ['Routers and cameras', 'Routeurs et caméras'],
  f_virt: ['Virtualisation', 'Virtualisation'],
  v_ssh: ['SSH (remote command line)', 'SSH (ligne de commande à distance)'],
  v_mail: ['Mail (SMTP)', 'Messagerie (SMTP)'],
  v_imap: ['Mailboxes (IMAP, POP3)', 'Boîtes aux lettres (IMAP, POP3)'],
  v_apache: ['Web servers', 'Serveurs web'],
  v_ftp: ['File transfer (FTP)', 'Transfert de fichiers (FTP)'],
  num: ['Count', 'Nombre'],
  flaw: ['Flaw', 'Faille'],
  prd: ['Product', 'Produit'],
  add: ['Listed', 'Déclarée'],
  pri: ['Priority', 'Priorité'],
  you: ['Your line', 'Votre ligne'],
  res: ['Result', 'Résultat'],
  lim: ['What this page does not do', 'Ce que cette page ne fait pas'],
  l1: [
    'It scans nothing: no port, no site, no address is contacted, yours or anyone’s. Everything here comes from public lists: these are observations, never the results of a test.',
    'Elle ne scanne rien : aucun port, aucun site, aucune adresse n’est contacté, ni les vôtres ni ceux des autres. Tout vient de listes publiques : ce sont des observations, jamais les résultats d’un test.',
  ],
  l2: [
    'It does not know which services your machines expose, nor how that changes. The free inventories that hold it need an account: see Shodan Monitor, Censys, or the free daily reports of the Shadowserver Foundation for the owners of a network.',
    'Elle ne sait pas quels services vos machines exposent, ni comment cela évolue. Les inventaires qui le savent demandent un compte : voyez Shodan Monitor, Censys, ou les rapports quotidiens gratuits de la fondation Shadowserver pour les propriétaires d’un réseau.',
  ],
  l3: [
    'The buttons “Public records” open another site, which then sees the domain you ask about.',
    'Les boutons « Registres publics » ouvrent un autre site, qui voit alors le domaine demandé.',
  ],
});
/** Recognised by the name of the product: no source gives these families. */
const FAMILY: [Parameters<typeof w>[0], RegExp][] = [
  [
    'f_vpn',
    /fortios|fortiproxy|fortigate|fortiweb|fortimanager|pan-os|globalprotect|connect secure|policy secure|netscaler|big-ip|sonicos|sma ?1?0?0|firebox|fireware|adaptive security|\bASA\b|firepower|secure firewall|security gateway|quantum|vpn|firewall|sslvpn/i,
  ],
  ['f_mail', /exchange|zimbra|roundcube|smartermail|exim|mdaemon|email gateway|secure email|webmail|horde/i],
  ['f_virt', /vcenter|esxi|vsphere|hyper-v|proxmox|xenserver|aria operations|workspace one/i],
  [
    'f_file',
    /moveit|goanywhere|cleo|harmony|vltrader|crushftp|serv-u|wing ftp|sharepoint|sharefile|filezilla|nextcloud|owncloud|accellion|gladinet|triofox/i,
  ],
  [
    'f_remote',
    /screenconnect|connectwise|teamviewer|anydesk|simplehelp|beyondtrust|remote support|endpoint manager|epmm|kaseya|n-central|manageengine|servicedesk|web help desk|papercut|veeam|wsus|remote desktop|configuration manager/i,
  ],
  [
    'f_box',
    /router|camera|\bdvr\b|\bnvr\b|\bdir-|archer|vigor|ios xe|\bios\b.*cisco|cisco.*\bios\b|routeros|firmware|gateway.*(wi-?fi|dsl)|dsl|access point|nas\b|qts/i,
  ],
  [
    'f_web',
    /wordpress|drupal|joomla|craft|laravel|livewire|php|next\.js|react server|struts|tomcat|http server|nginx|\biis\b|magento|commerce|coldfusion|sitecore|liferay|confluence|jira|gitlab|jenkins|langflow|spring|weblogic|plugin/i,
  ],
];
const SERVICE = ['ssh', 'mail', 'imap', 'apache', 'ftp'] as const,
  MAX = 200,
  DAY = 864e5;
const tally = (l: (string | null | undefined)[]) => {
  const m = new Map<string, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};
interface Row {
  line: string;
  res: string;
  cls: 'pr1' | 'pr2' | 'pr3' | '';
  more: Child[];
  ref: string[];
}
export default async function (app: HTMLElement) {
  const [{ vulns }, P] = await Promise.all([
    load<{ vulns: Vuln[] }>('vulns.json'),
    load<{ at: string; rows: Ip[] }>('ips.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(P.at) });
  const now = moment(),
    kev = vulns.filter((v) => v.k),
    net = kev.filter((v) => v.av === 'NETWORK').sort((a, b) => ((a.a ?? '') < (b.a ?? '') ? 1 : -1)),
    since = (d: number) => net.filter((v) => v.a && now - Date.parse(v.a) < d * DAY),
    q90 = since(90),
    year = since(365),
    family = FAMILY.map(
      ([k, re], i) =>
        [
          w(k),
          // Each flaw is counted once, in the first family that knows it.
          year.filter((v) => FAMILY.findIndex(([, r]) => r.test(`${v.ve} ${v.p}`)) === i && re.test(`${v.ve} ${v.p}`))
            .length,
        ] as [string, number],
    )
      .filter((x) => x[1])
      .sort((a, b) => b[1] - a[1]),
    top = tally(year.map((v) => product(v))),
    serv = SERVICE.map(
      (s) => [w(`v_${s}`), P.rows.filter((r) => r[3]?.split(',').includes(s)).length] as [string, number],
    )
      .filter((x) => x[1])
      .sort((a, b) => b[1] - a[1]);

  const claims = async () => {
      const { months } = await load<Ransom>('ransomware.json');
      return (await Promise.all(months.map((m) => load<{ rows: Claim[] }>(`victims/${m}.json`)))).flatMap(
        (f) => f.rows,
      );
    },
    links = (d: string) =>
      h(
        'span',
        { class: 'lookups' },
        out(`https://crt.sh/?q=${encodeURIComponent(d)}`, w('ct')),
        ' · ',
        out(`https://rdap.org/domain/${encodeURIComponent(d)}`, w('rd')),
        ' · ',
        h(
          'a',
          {
            href: `${path(lang, 'phishing')}?${lang === 'fr' ? 'marque' : 'brand'}=${encodeURIComponent(d.split('.').at(-2) ?? d)}`,
          },
          w('imit'),
        ),
      );
  const nets = (a: Extract<Asset, { kind: 'net' | 'asn' }>): Row => {
    const l = P.rows.filter((r) => (a.kind === 'asn' ? r[7] === a.asn : inNet(r[0], a)));
    return {
      line: a.text,
      res: l.length ? w('r_ip', { n: num(l.length) }) : w('r_no'),
      cls: l.length ? 'pr1' : '',
      more: l.length
        ? [
            h(
              'p',
              { class: 'chips' },
              l
                .toSorted((x, y) => y[6] - x[6])
                .slice(0, 12)
                .map((r) => h('a', { class: 'k mono', href: `${path(lang, 'ioc')}#${r[0]}` }, defang(r[0]))),
              l.length > 12 ? ` +${num(l.length - 12)}` : null,
            ),
            h('small', null, w('r_ip_s')),
          ]
        : [],
      ref: l.map((r) => r[0]),
    };
  };
  const compareAll = async (left: string[], right: string[]): Promise<Row[]> => {
    const own = left.map(asset),
      dom = own.some((a) => a.kind === 'domain'),
      [C, I, F] = dom
        ? await Promise.all([
            claims(),
            load<Infra>('infra.json'),
            load<{ list: string }>('phish.json', { max: 25e6, ms: 60e3 }).then((d) => d.list.split('\n')),
          ])
        : [[] as Claim[], null, [] as string[]];
    const rows = own.map((a, i): Row => {
      if (a.kind === 'bad') return { line: left[i], res: w('r_bad'), cls: 'pr3', more: [], ref: [] };
      if (a.kind !== 'domain') return nets(a);
      const d = a.text.replace(/^www\./, ''),
        ph = F.filter((x) => under(x, d)),
        c2 = I!.c2.filter((c) => under(c.v, d)),
        cl = C.filter((c) => under(c[5], d) || under(c[4], d)),
        found = [
          c2.length ? w('r_c2') : null,
          ph.length ? `${w('r_ph')} (${num(ph.length)})` : null,
          cl.length ? w('r_cl') : null,
        ].filter((x) => !!x) as string[];
      return {
        line: a.text,
        res: found.join(' · ') || w('r_no'),
        cls: found.length ? 'pr1' : '',
        more: [
          ph.length ? h('small', null, `${ph.slice(0, 5).map(defang).join(', ')}. ${w('r_ph_s')}`) : null,
          cl.map((c) =>
            h(
              'p',
              null,
              h(
                'a',
                { href: `${path(lang, 'ransomware')}#${encodeURIComponent(c[0])}` },
                `${groupName(c[3])}, ${day(c[1])}`,
              ),
              h('small', null, ` ${w('r_cl_s')}`),
            ),
          ),
          links(d),
        ],
        ref: [...c2.map((c) => c.v), ...ph.slice(0, 50), ...cl.map((c) => `${groupName(c[3])} ${c[1].slice(0, 10)}`)],
      };
    });
    for (const line of right) {
      const { hits } = concerns(line, kev),
        sure = hits.filter((x) => x.inside),
        l = hits.toSorted(
          (x, y) =>
            Number(y.inside) - Number(x.inside) ||
            x.flaw.pr - y.flaw.pr ||
            ((x.flaw.a ?? '') < (y.flaw.a ?? '') ? 1 : -1),
        );
      rows.push({
        line,
        res: hits.length ? w('r_fl', { n: num(hits.length) }) : w('r_no'),
        cls: sure.length ? 'pr1' : hits.length ? 'pr2' : '',
        more: l.length
          ? [
              h(
                'ul',
                { class: 'hits' },
                l
                  .slice(0, 8)
                  .map((x) =>
                    h(
                      'li',
                      null,
                      h('a', { href: `${path(lang, 'vulns')}#${x.flaw.c}` }, x.flaw.c),
                      h('span', { class: `vd ${x.inside ? 'pr1' : 'pr3'}` }, w(x.inside ? 'r_in' : 'r_ck')),
                      h('small', null, [product(x.flaw), x.flaw.ver?.join(' ; ')].filter(Boolean).join(' · ')),
                    ),
                  ),
              ),
              l.length > 8 ? h('small', null, `+${num(l.length - 8)}`) : null,
            ]
          : [],
        ref: l.map((x) => `${x.flaw.c}${x.inside ? '!' : ''}`),
      });
    }
    return rows;
  };
  const area = () =>
      h('textarea', { rows: 5, maxlength: 20000, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' }),
    a = area(),
    b = area(),
    found = h('div', { class: 'answer', role: 'status' }),
    btn = h('button', { type: 'submit', class: 'cta' }, w('go')),
    lines = (x: HTMLTextAreaElement) => [
      ...new Set(
        x.value
          .split(/[\n;]/)
          .map((l) => l.trim())
          .filter(Boolean),
      ),
    ];
  a.placeholder = '41.96.0.0/24\nAS36947\nexemple.dz';
  b.placeholder = 'Cisco ASA 9.16.2\nPaperCut NG';
  const form = h(
    'form',
    {
      class: 'ask',
      on: {
        submit: async (e: Event) => {
          e.preventDefault();
          const x = lines(a),
            y = lines(b),
            many = x.length + y.length > MAX;
          if (!x.length && !y.length) return fill(found, h('p', { class: 'verdict warn' }, w('void')));
          btn.disabled = true;
          fill(found, h('p', { class: 'wait' }, w('wait')));
          try {
            const left = x.slice(0, MAX),
              rows = await compareAll(left, y.slice(0, MAX - left.length)),
              view = grow<Row>(
                (r) =>
                  h(
                    'tr',
                    null,
                    h('td', { class: 'mono cut' }, r.line),
                    h('td', null, h('span', { class: `vd ${r.cls}` }, r.res), r.more),
                  ),
                table([[w('you')], [w('res')]]),
                50,
              ),
              flaws = new Set(rows.flatMap((r) => r.ref.filter((z) => z.startsWith('CVE-')))),
              clean = (z: string) => z.replace('!', '');
            view.show(rows.toSorted((p, q) => (p.cls || 'z').localeCompare(q.cls || 'z')));
            fill(
              found,
              hero(
                ['attack', num(new Set(rows.flatMap((r) => r.ref.filter((z) => /^[\d.]+$/.test(z)))).size), w('s_net')],
                [
                  'kev',
                  num(new Set([...flaws].map(clean)).size),
                  w('s_flaw'),
                  w('s_ver', { n: num([...flaws].filter((z) => z.endsWith('!')).length) }),
                ],
                ['apt', num(rows.filter((r) => !r.cls).length), w('s_none')],
              ),
              many ? h('p', { class: 'verdict warn' }, w('cap', { n: MAX })) : null,
              saver('my-exposure', () => ({
                head: ['line', 'result', 'references'],
                rows: rows.map((r): Cell[] => [r.line, r.res, r.ref.map(clean).join(' ')]),
              })),
              view.el,
              h('p', { class: 'note' }, w('no_s')),
            );
          } catch {
            fill(found, h('p', { class: 'verdict warn' }, w('fail')));
          }
          btn.disabled = false;
        },
      },
    },
    h('div', { class: 'grid2' }, h('label', null, w('addr'), a), h('label', null, w('prod'), b)),
    h('p', { class: 'note' }, w('heavy')),
    btn,
  );
  const barsOf = (title: string, sub: string, l: [string, number][], color: string) =>
    figure(title, sub, bars({ rows: l.slice(0, 12).map(([name, v]) => ({ name, v })), color, val: num }), () => ({
      head: [title, w('num')],
      rows: l,
    }));
  const latest = grow<Vuln>(
    (v) =>
      h(
        'tr',
        null,
        h('td', null, h('a', { href: `${path(lang, 'vulns')}#${v.c}` }, v.c)),
        h('td', { class: 'cut' }, product(v)),
        h('td', { 'data-h': w('pri') }, priTag(v.pr)),
        h('td', { class: 'r', 'data-h': w('add') }, v.a ? day(v.a) : '–'),
      ),
    table([[w('flaw')], [w('prd')], [w('pri')], [w('add'), 'r']]),
    15,
  );
  latest.show(q90);
  app.replaceChildren(
    hero(
      ['kev', num(net.length), w('k1'), w('k1s')],
      ['kev', num(q90.length), w('k2')],
      ['ransom', num(net.filter((v) => v.r).length), w('k3'), w('k3s')],
      ['incident', num(q90.filter((v) => !v.fx).length), w('k4'), w('k4s')],
    ),
    h(
      'section',
      { class: 'fig sec asks lone' },
      h('h2', null, w('mine')),
      h('p', { class: 'note' }, w('mine_s')),
      form,
      found,
    ),
    h(
      'div',
      { class: 'grid2 sec' },
      barsOf(w('edge'), w('edge_s'), family, HUE.incident),
      barsOf(w('hot'), w('hot_s'), top, HUE.kev),
      barsOf(w('serv'), w('serv_s'), serv, HUE.attack),
    ),
    h('h2', { class: 'sec' }, w('last')),
    h('p', { class: 'note' }, w('last_s')),
    latest.el,
    h(
      'section',
      { class: 'fig sec' },
      h('h2', null, w('lim')),
      h('p', null, w('l1')),
      h('p', null, w('l2')),
      h('p', { class: 'note' }, w('l3')),
    ),
  );
}
