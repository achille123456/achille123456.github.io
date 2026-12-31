/** SBOM Intelligence Center: a list of components, compared in the browser with what the site knows. The file is never sent. */
import { path } from '../../i18n';
import { product, why } from '../desk';
import { bars, figure } from '../lib/charts';
import { load, type Supply, type Vuln } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { facts, priTag } from '../lib/events';
import { ago, day, HUE, lang, num, pct, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { exploited, malicious, read, shares, LIMIT, type Bom, type Fault, type Part } from '../lib/sbom';
import { grow, hero, table } from '../lib/table';
import { words } from '../lib/words';

const w = words({
  open: ['Open a list of components', 'Ouvrir une liste de composants'],
  open_s: [
    'CycloneDX or SPDX in JSON, package-lock.json or requirements.txt. The file is read here, in your browser: it is never sent, nor kept.',
    'CycloneDX ou SPDX en JSON, package-lock.json ou requirements.txt. Le fichier est lu ici, dans votre navigateur : il n’est ni envoyé, ni conservé.',
  ],
  drop: ['Drop the file here, or', 'Déposez le fichier ici, ou'],
  pick: ['Choose a file', 'Choisir un fichier'],
  demo: ['Try with an example', 'Essayer avec un exemple'],
  demo_n: [
    'Example written for this page: the application does not exist, the malicious package and the flaws are real.',
    'Exemple écrit pour cette page : l’application n’existe pas, le paquet malveillant et les failles sont réels.',
  ],
  f_big: ['This file is too large (30 MB at most).', 'Ce fichier est trop lourd (30 Mo au plus).'],
  f_text: ['This file is not valid JSON.', 'Ce fichier n’est pas un JSON valide.'],
  f_kind: [
    'Format not recognised. XML, YAML and tag-value are not read: export the list in JSON.',
    'Format non reconnu. Le XML, le YAML et le format « tag-value » ne sont pas lus : exportez la liste en JSON.',
  ],
  f_empty: ['This file lists no component.', 'Ce fichier ne contient aucun composant.'],
  parts: ['Components', 'Composants'],
  bad: ['Malicious packages', 'Paquets malveillants'],
  bad_s: ['the very version reported', 'la version signalée elle-même'],
  hot: ['Flaws exploited', 'Failles exploitées'],
  hot_s: ['version inside a range published by NVD', 'version comprise dans une plage publiée par le NVD'],
  nov: ['Without a version', 'Sans version'],
  nov_s: ['nothing can be checked for them', 'rien ne peut être vérifié pour eux'],
  v_bad: [
    '{n} [component is|components are] reported as malicious. Treat every machine that installed it as compromised: isolate it and change its keys from another machine.',
    '{n} [composant est signalé|composants sont signalés] comme malveillant. Considérez comme compromise toute machine qui l’a installé : isolez-la et changez ses clés depuis une autre machine.',
  ],
  v_hot: [
    '{n} exploited [flaw affects|flaws affect] a version in this list. Update before anything else.',
    '{n} [faille exploitée touche|failles exploitées touchent] une version de cette liste. Mettez à jour avant toute autre chose.',
  ],
  v_ok: [
    'No component of this list is in what the site knows. That is not a clean bill: see below what is not covered.',
    'Aucun composant de cette liste ne figure dans ce que le site connaît. Ce n’est pas un certificat de bonne santé : voyez plus bas ce qui n’est pas couvert.',
  ],
  t_bad: ['Malicious packages in the list', 'Paquets malveillants dans la liste'],
  t_hot: ['Products under attack in the list', 'Produits attaqués dans la liste'],
  t_hot_s: [
    'Matched by name with the flaws known to be exploited. “To check” means that the published ranges do not settle it.',
    'Rapprochés par leur nom des failles dont l’exploitation est connue. « À vérifier » : les plages publiées ne permettent pas de trancher.',
  ],
  t_own: ['Flaws declared by the file itself', 'Failles déclarées par le fichier lui-même'],
  t_own_s: [
    '{n} declared, {k} of them known to be exploited. Those come first.',
    '{n} déclarées, dont {k} à l’exploitation connue. Celles-ci passent d’abord.',
  ],
  mal: ['Malicious', 'Malveillant'],
  same: ['Same version', 'Même version'],
  name: ['Same name, another version', 'Même nom, autre version'],
  inside: ['Version affected', 'Version touchée'],
  check: ['To check', 'À vérifier'],
  comp: ['Component', 'Composant'],
  ver: ['Version', 'Version'],
  eco: ['Ecosystem', 'Écosystème'],
  lic: ['Licence', 'Licence'],
  sup: ['Supplier', 'Fournisseur'],
  res: ['Result', 'Résultat'],
  rep: ['Report', 'Signalement'],
  flaw: ['Flaw', 'Faille'],
  prd: ['Product', 'Produit'],
  why: ['Why', 'Pourquoi'],
  aff: ['Ranges affected', 'Plages touchées'],
  pri: ['Priority', 'Priorité'],
  id: ['The file', 'Le fichier'],
  fmt: ['Format', 'Format'],
  sub: ['Program described', 'Logiciel décrit'],
  tool: ['Written by', 'Établi par'],
  made: ['Written on', 'Établi le'],
  qual: ['Is this list complete enough?', 'Cette liste est-elle assez complète ?'],
  qual_s: [
    'The minimum elements asked by the NTIA in 2021. A list with gaps hides risks rather than showing them.',
    'Les éléments minimaux demandés par la NTIA en 2021. Une liste à trous cache des risques au lieu de les montrer.',
  ],
  q_ver: ['Version given', 'Version indiquée'],
  q_id: ['Unique identifier (purl or CPE)', 'Identifiant unique (purl ou CPE)'],
  q_sup: ['Supplier named', 'Fournisseur nommé'],
  q_lic: ['Licence given (not asked by the NTIA)', 'Licence indiquée (non demandée par la NTIA)'],
  q_dep: ['Dependencies described', 'Dépendances décrites'],
  q_who: ['Author of the list', 'Auteur de la liste'],
  q_at: ['Date of the list', 'Date de la liste'],
  yes: ['yes', 'oui'],
  no: ['no', 'non'],
  lics: ['Licences', 'Licences'],
  lics_s: ['{n} [component|components] without a licence', '{n} [composant|composants] sans licence'],
  share: [
    '{n} [component has|components have] a licence that can ask you to share your source code (GPL, AGPL, SSPL…). Have it read by someone competent: this is not legal advice.',
    '{n} [composant porte|composants portent] une licence qui peut vous obliger à partager votre code source (GPL, AGPL, SSPL…). Faites-la lire par une personne compétente : ceci n’est pas un avis juridique.',
  ],
  ecos: ['By ecosystem', 'Par écosystème'],
  dup: ['Present in several versions', 'Présents en plusieurs versions'],
  dup_s: ['Each version is one more thing to update', 'Chaque version est une mise à jour de plus à suivre'],
  all: ['All the components', 'Tous les composants'],
  left: [
    '{n} components past the first {m} were not read.',
    '{n} composants au-delà des {m} premiers n’ont pas été lus.',
  ],
  find: ['Name of a component', 'Nom d’un composant'],
  lim: ['What this page checks, and what it does not', 'Ce que cette page vérifie, et ce qu’elle ne vérifie pas'],
  l1: [
    'Checked: {n} malicious packages reported over the last sixty days, and {k} flaws known to be exploited.',
    'Vérifié : {n} paquets malveillants signalés ces soixante derniers jours, et {k} failles dont l’exploitation est connue.',
  ],
  l2: [
    'Not checked: the ordinary flaws of each library, by far the most numerous. For those, run the free tool of the OSV project on your own machine:',
    'Non vérifié : les failles ordinaires de chaque bibliothèque, de loin les plus nombreuses. Pour celles-ci, lancez sur votre machine l’outil gratuit du projet OSV :',
  ],
  l3: [
    'That tool sends the names and versions of your components to the OSV service; it has an offline mode.',
    'Cet outil envoie les noms et versions de vos composants au service OSV ; il possède un mode hors ligne.',
  ],
  l4: [
    'A product is recognised by its name: two different programs can share one, and one program can bear several.',
    'Un produit est reconnu à son nom : deux logiciels différents peuvent partager le même, et un même logiciel en porter plusieurs.',
  ],
  see: ['Malicious packages of the day', 'Paquets malveillants du jour'],
});
const FAULT: Record<Fault, Parameters<typeof w>[0]> = {
  big: 'f_big',
  text: 'f_text',
  kind: 'f_kind',
  empty: 'f_empty',
};
const tally = (l: (string | null)[]) => {
  const m = new Map<string, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};
export default async function (app: HTMLElement) {
  const [D, { vulns }] = await Promise.all([load<Supply>('supply.json'), load<{ vulns: Vuln[] }>('vulns.json')]),
    kev = vulns.filter((v) => v.k),
    known = new Map(vulns.map((v) => [v.c, v]));
  $('#stamp')!.textContent = t('updated', { t: ago(D.at) });
  const room = h('div', { class: 'sec', role: 'region', 'aria-live': 'polite', 'aria-label': w('res') }),
    flawLink = (v: Vuln) => h('a', { href: `${path(lang, 'vulns')}#${v.c}` }, v.c);

  const show = (b: Bom, note?: string) => {
    const bad = malicious(b.parts, D.pk),
      sure = bad.filter((x) => x.exact),
      hits = exploited(b.parts, kev).sort(
        (x, y) => Number(y.inside) - Number(x.inside) || x.flaw.pr - y.flaw.pr || (x.flaw.c < y.flaw.c ? 1 : -1),
      ),
      hit = new Set(hits.filter((x) => x.inside).map((x) => x.flaw.c)),
      own = b.cves
        .map((c) => ({ c, v: known.get(c) }))
        .sort((x, y) => Number(!!y.v?.k) - Number(!!x.v?.k) || (x.c < y.c ? 1 : -1)),
      n = b.parts.length,
      have = (f: (p: Part) => unknown) => b.parts.filter(f).length,
      noVer = n - have((p) => p.version),
      lic = tally(b.parts.flatMap((p) => p.licence)),
      share = b.parts.filter((p) => p.licence.some(shares)),
      eco = tally(b.parts.map((p) => p.eco)),
      many = new Map<string, Set<string>>();
    for (const p of b.parts) {
      const k = `${p.eco ?? ''}|${p.name}`;
      if (p.version) many.set(k, (many.get(k) ?? new Set()).add(p.version));
    }
    const twice = [...many].filter((x) => x[1].size > 1).sort((x, y) => y[1].size - x[1].size),
      mark = new Map<Part, string>();
    for (const x of hits) mark.set(x.part, x.inside ? w('inside') : (mark.get(x.part) ?? w('check')));
    for (const x of bad) mark.set(x.part, w(x.exact ? 'mal' : 'name'));
    const tag = (cls: string, x: string) => h('span', { class: `vd ${cls}` }, x),
      gauge = (k: Parameters<typeof w>[0], x: number | boolean) =>
        [w(k), typeof x === 'number' ? `${pct(x / n)} (${num(x)} / ${num(n)})` : w(x ? 'yes' : 'no')] as [
          string,
          string,
        ];

    const badTable = grow<(typeof bad)[number]>(
        (x) =>
          h(
            'tr',
            null,
            h('td', { class: 'cut mono' }, x.part.name),
            h('td', { 'data-h': w('ver') }, x.part.version ?? '–'),
            h('td', { 'data-h': w('eco') }, x.part.eco),
            h('td', null, tag(x.exact ? 'pr1' : 'pr3', w(x.exact ? 'same' : 'name'))),
            h(
              'td',
              { 'data-h': w('rep') },
              out(`https://osv.dev/vulnerability/${encodeURIComponent(x.pack[0])}`, x.pack[0]),
              ` · ${day(x.pack[3])}`,
            ),
          ),
        table([[w('comp')], [w('ver')], [w('eco')], [w('res')], [w('rep')]]),
        25,
      ),
      hotTable = grow<(typeof hits)[number]>(
        (x) =>
          h(
            'tr',
            null,
            h('td', { class: 'cut mono' }, `${x.part.name} ${x.part.version ?? ''}`),
            h('td', null, tag(x.inside ? 'pr1' : 'pr3', w(x.inside ? 'inside' : 'check'))),
            h('td', null, flawLink(x.flaw), h('small', null, ` ${product(x.flaw)}`)),
            h('td', { class: 'cut', 'data-h': w('aff') }, x.flaw.ver?.join(' ; ') ?? '–'),
            h('td', { 'data-h': w('pri') }, priTag(x.flaw.pr)),
          ),
        table([[w('comp')], [w('res')], [w('flaw')], [w('aff')], [w('pri')]]),
        25,
      ),
      ownTable = grow<(typeof own)[number]>(
        ({ c, v }) =>
          h(
            'tr',
            null,
            h('td', null, v ? flawLink(v) : out(`https://nvd.nist.gov/vuln/detail/${c}`, c)),
            h('td', { class: 'cut' }, v ? product(v) : '–'),
            h('td', null, v ? priTag(v.pr) : '–'),
            h('td', { class: 'cut' }, v ? why(v) : '–'),
          ),
        table([[w('flaw')], [w('prd')], [w('pri')], [w('why')]]),
        25,
      ),
      list = grow<Part>(
        (p) =>
          h(
            'tr',
            null,
            h('td', { class: 'cut mono' }, p.name),
            h('td', { 'data-h': w('ver') }, p.version ?? '–'),
            h('td', { 'data-h': w('eco') }, p.eco ?? '–'),
            h('td', { class: 'cut', 'data-h': w('lic') }, p.licence.join(', ') || '–'),
            h('td', { class: 'cut', 'data-h': w('sup') }, p.supplier ?? '–'),
            h('td', { 'data-h': w('res') }, mark.get(p) ?? '–'),
          ),
        table([[w('comp')], [w('ver')], [w('eco')], [w('lic')], [w('sup')], [w('res')]]),
        50,
      ),
      q = h('input', { type: 'search', 'aria-label': w('find'), placeholder: w('find'), maxlength: 100 });
    badTable.show(bad);
    hotTable.show(hits);
    ownTable.show(own);
    list.show(b.parts);
    q.addEventListener('input', () => {
      const x = q.value.trim().toLowerCase();
      list.show(b.parts.filter((p) => p.name.toLowerCase().includes(x)));
    });
    fill(
      room,
      note ? h('p', { class: 'note' }, note) : null,
      sure.length
        ? h('p', { class: 'verdict bad' }, w('v_bad', { n: num(sure.length) }))
        : hit.size
          ? h('p', { class: 'verdict bad' }, w('v_hot', { n: num(hit.size) }))
          : !bad.length && !hits.length
            ? h('p', { class: 'verdict ok' }, w('v_ok'))
            : null,
      sure.length && hit.size ? h('p', { class: 'verdict bad' }, w('v_hot', { n: num(hit.size) })) : null,
      h('div', { class: 'sec' }),
      hero(
        ['attack', num(n), w('parts'), [b.kind, b.spec].filter(Boolean).join(' ')],
        ['ransom', num(sure.length), w('bad'), w('bad_s')],
        ['kev', num(hit.size), w('hot'), w('hot_s')],
        ['incident', num(noVer), w('nov'), w('nov_s')],
      ),
      saver('sbom-check', () => ({
        head: ['component', 'version', 'ecosystem', 'licence', 'supplier', 'result', 'reference'],
        rows: b.parts.map((p) => [
          p.name,
          p.version,
          p.eco,
          p.licence.join(' '),
          p.supplier,
          mark.get(p) ?? null,
          [
            ...bad.filter((x) => x.part === p).map((x) => x.pack[0]),
            ...hits.filter((x) => x.part === p).map((x) => x.flaw.c),
          ].join(' ') || null,
        ]),
      })),
      bad.length ? [h('h2', { class: 'sec' }, w('t_bad')), badTable.el] : null,
      hits.length
        ? [h('h2', { class: 'sec' }, w('t_hot')), h('p', { class: 'note' }, w('t_hot_s')), hotTable.el]
        : null,
      own.length
        ? [
            h('h2', { class: 'sec' }, w('t_own')),
            h('p', { class: 'note' }, w('t_own_s', { n: num(own.length), k: num(own.filter((x) => x.v?.k).length) })),
            ownTable.el,
          ]
        : null,
      h(
        'div',
        { class: 'grid2 sec' },
        h(
          'section',
          { class: 'fig' },
          h('h2', null, w('id')),
          facts([
            [w('fmt'), [b.kind, b.spec].filter(Boolean).join(' ')],
            [w('sub'), b.subject],
            [w('tool'), b.author],
            [w('made'), b.at && !Number.isNaN(Date.parse(b.at)) ? day(b.at) : null],
          ]),
          b.left ? h('p', { class: 'verdict warn' }, w('left', { n: num(b.left), m: num(LIMIT.parts) })) : null,
        ),
        h(
          'section',
          { class: 'fig' },
          h('h2', null, w('qual')),
          h('p', { class: 'note' }, w('qual_s')),
          facts([
            gauge('q_ver', n - noVer),
            gauge(
              'q_id',
              have((p) => p.purl || p.cpe),
            ),
            gauge(
              'q_sup',
              have((p) => p.supplier),
            ),
            gauge('q_dep', b.links > 0),
            gauge('q_who', !!b.author),
            gauge('q_at', !!b.at),
            gauge(
              'q_lic',
              have((p) => p.licence.length),
            ),
          ]),
        ),
        lic.length
          ? figure(
              w('lics'),
              w('lics_s', { n: num(n - have((p) => p.licence.length)) }),
              bars({ rows: lic.slice(0, 12).map(([name, v]) => ({ name, v })), color: HUE.attack, val: num }),
              () => ({ head: [w('lics'), w('parts')], rows: lic }),
            )
          : null,
        eco.length > 1
          ? figure(
              w('ecos'),
              w('parts'),
              bars({ rows: eco.slice(0, 12).map(([name, v]) => ({ name, v })), color: HUE.phish, val: num }),
              () => ({ head: [w('ecos'), w('parts')], rows: eco }),
            )
          : null,
        twice.length
          ? figure(
              w('dup'),
              w('dup_s'),
              bars({
                rows: twice.slice(0, 12).map(([k, v]) => ({ name: k.slice(k.indexOf('|') + 1), v: v.size })),
                color: HUE.kev,
                val: num,
              }),
              () => ({
                head: [w('comp'), w('ver')],
                rows: twice.map(([k, v]) => [k.slice(k.indexOf('|') + 1), [...v].join(', ')]),
              }),
            )
          : null,
      ),
      share.length ? h('p', { class: 'note' }, w('share', { n: num(share.length) })) : null,
      h('h2', { class: 'sec' }, w('all')),
      h('div', { class: 'filters' }, q),
      list.el,
    );
  };
  const take = (text: string, name: string, note?: string) => {
      const b = read(text, name);
      if (typeof b === 'string') fill(room, h('p', { class: 'verdict warn' }, w(FAULT[b])));
      else show(b, note);
      room.scrollIntoView({ block: 'start' });
    },
    open = async (f: File | null | undefined) => {
      if (!f) return;
      if (f.size > LIMIT.bytes) return fill(room, h('p', { class: 'verdict warn' }, w('f_big')));
      take(await f.text(), f.name);
    },
    input = h('input', {
      type: 'file',
      class: 'sr',
      id: 'bom',
      accept: '.json,.txt,application/json,text/plain',
      on: {
        change: (e: Event) => {
          const i = e.currentTarget as HTMLInputElement;
          void open(i.files?.[0]).then(() => (i.value = ''));
        },
      },
    });
  /** A real malicious package and real flaws, in an application that does not exist. */
  const sample = () => {
    const p = D.pk.find((x) => x[2] === 'npm' && x[6].length) ?? D.pk[0];
    return JSON.stringify({
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      metadata: {
        timestamp: D.at,
        component: { name: lang === 'fr' ? 'boutique-exemple' : 'example-shop', version: '1.0' },
      },
      components: [
        {
          name: p[1],
          version: p[6][0],
          purl: `pkg:npm/${p[1].split('/').map(encodeURIComponent).join('/')}@${p[6][0]}`,
        },
        {
          name: 'log4j-core',
          group: 'org.apache.logging.log4j',
          version: '2.14.1',
          purl: 'pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1',
          licenses: [{ license: { id: 'Apache-2.0' } }],
          supplier: { name: 'Apache Software Foundation' },
        },
        {
          name: 'spring-beans',
          version: '5.3.17',
          purl: 'pkg:maven/org.springframework/spring-beans@5.3.17',
          licenses: [{ license: { id: 'Apache-2.0' } }],
        },
        {
          name: 'openssl',
          version: '3.5.0',
          cpe: 'cpe:2.3:a:openssl:openssl:3.5.0:*:*:*:*:*:*:*',
          licenses: [{ license: { id: 'Apache-2.0' } }],
        },
        { name: 'lodash', version: '4.17.21', purl: 'pkg:npm/lodash@4.17.21', licenses: [{ license: { id: 'MIT' } }] },
        { name: 'lodash', version: '4.17.15', purl: 'pkg:npm/lodash@4.17.15', licenses: [{ license: { id: 'MIT' } }] },
        { name: 'readline', version: '8.2', licenses: [{ license: { id: 'GPL-3.0-or-later' } }] },
        { name: 'internal-tool' },
      ],
      dependencies: [],
      vulnerabilities: [{ id: 'CVE-2021-44228' }, { id: 'CVE-2021-23337' }],
    });
  };
  const zone = h(
    'section',
    { class: 'fig dropzone' },
    h('h2', null, w('open')),
    h('p', { class: 'note' }, w('open_s')),
    h(
      'p',
      { class: 'dropin' },
      h('span', null, w('drop')),
      input,
      h('label', { for: 'bom', class: 'cta' }, w('pick')),
      h(
        'button',
        { type: 'button', class: 'mini', on: { click: () => take(sample(), 'x.json', w('demo_n')) } },
        w('demo'),
      ),
    ),
  );
  for (const k of ['dragenter', 'dragover', 'dragleave', 'drop'])
    zone.addEventListener(k, (e) => {
      e.preventDefault();
      zone.toggleAttribute('data-over', k === 'dragenter' || k === 'dragover');
      if (k === 'drop') void open((e as DragEvent).dataTransfer?.files[0]);
    });
  app.replaceChildren(
    zone,
    room,
    h(
      'section',
      { class: 'fig sec' },
      h('h2', null, w('lim')),
      h('p', null, w('l1', { n: num(D.pk.length), k: num(kev.length) })),
      h('p', null, w('l2')),
      h('pre', { class: 'console', tabindex: '0' }, 'osv-scanner scan source -L bom.json'),
      h('p', { class: 'note' }, w('l3')),
      h('p', { class: 'note' }, w('l4')),
      h(
        'p',
        { class: 'go' },
        h('a', { href: path(lang, 'supply') }, w('see')),
        ' · ',
        out('https://google.github.io/osv-scanner/', 'OSV-Scanner'),
      ),
    ),
  );
}
