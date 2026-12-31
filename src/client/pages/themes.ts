/** Cloud and identity, or mobile, objects and AI: one tab per platform, the same questions for each. */
import { path } from '../../i18n';
import { why } from '../desk';
import { bars, columns, figure } from '../lib/charts';
import { load, type Defend, type Knowledge, type Matrix, type News, type Vuln } from '../lib/data';
import { $, fill, h } from '../lib/dom';
import { priTag } from '../lib/events';
import { ago, day, HUE, lang, month, num, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { grow, hero, table } from '../lib/table';
import { flawsOf, label, newsOf, techOf, THEMES } from '../lib/themes';
import { words } from '../lib/words';
import { article, show } from './news';

const w = words({
  pick: ['Platform', 'Plateforme'],
  m365: ['Microsoft 365 and Office', 'Microsoft 365 et Office'],
  identity: ['Identity: Active Directory, Entra ID', 'Identité : Active Directory, Entra ID'],
  aws: ['Amazon Web Services', 'Amazon Web Services'],
  azure: ['Microsoft Azure', 'Microsoft Azure'],
  gcp: ['Google Cloud', 'Google Cloud'],
  k8s: ['Containers and Kubernetes', 'Conteneurs et Kubernetes'],
  saas: ['Online software (SaaS)', 'Logiciels en ligne (SaaS)'],
  oauth: ['OAuth and access tokens', 'OAuth et jetons d’accès'],
  android: ['Android', 'Android'],
  ios: ['iPhone and iPad', 'iPhone et iPad'],
  edge: ['Routers, VPN and firewalls', 'Routeurs, VPN et pare-feu'],
  camera: ['Cameras and connected objects', 'Caméras et objets connectés'],
  firmware: ['Firmware and chips', 'Micrologiciels et puces'],
  ai: ['Artificial intelligence', 'Intelligence artificielle'],
  k1: ['Flaws followed', 'Failles suivies'],
  k1s: ['by the name of the product', 'd’après le nom du produit'],
  k2: ['Known as exploited', 'Connues comme exploitées'],
  k2s: ['{n} added in a year', '{n} ajoutées en un an'],
  k3: ['Attack techniques', 'Techniques d’attaque'],
  k3s: ['MITRE ATT&CK', 'MITRE ATT&CK'],
  k4: ['Groups documented', 'Groupes documentés'],
  k4s: ['using three or more', 'en utilisant au moins trois'],
  k5: ['Recent articles', 'Articles récents'],
  flaws: ['Flaws, latest first', 'Failles, les plus récentes d’abord'],
  what: ['Product', 'Produit'],
  on: ['Exploited, listed on', 'Exploitée, ajoutée le'],
  no: [
    'No exploited flaw of this platform is in the lists read.',
    'Aucune faille exploitée de cette plateforme ne figure dans les listes lues.',
  ],
  prov: [
    'This provider corrects its own services: customers have nothing to install, so they rarely appear in these lists. Attacks go through accounts, keys and settings: see the techniques.',
    'Ce fournisseur corrige lui-même ses services : le client n’a rien à installer, et ils apparaissent rarement dans ces listes. Les attaques passent par les comptes, les clés et les réglages : voyez les techniques.',
  ],
  mon: ['Added to the exploited flaws, month by month', 'Ajoutées aux failles exploitées, mois par mois'],
  mon_s: ['CISA list, 24 months', 'Liste de la CISA, 24 mois'],
  cure: ['What limits these attacks', 'Ce qui limite ces attaques'],
  cure_s: [
    'MITRE mitigations, by number of techniques covered here',
    'Atténuations MITRE, par nombre de techniques couvertes ici',
  ],
  cov: ['Techniques covered', 'Techniques couvertes'],
  tech: ['How it is attacked', 'Comment on l’attaque'],
  tech_s: [
    'Most used first, by documented groups and software. {n} techniques in all.',
    'Les plus utilisées d’abord, d’après les groupes et logiciels documentés. {n} techniques en tout.',
  ],
  iaas: [
    'MITRE describes these techniques for all cloud providers together, not for this one alone.',
    'MITRE décrit ces techniques pour tous les fournisseurs de cloud réunis, pas pour celui-ci seul.',
  ],
  open: ['See them in the matrix', 'Les voir dans la matrice'],
  who: ['Groups documented with these techniques', 'Groupes documentés avec ces techniques'],
  who_s: [
    'Number of techniques of this page each one uses. It is what studies describe, not an attack in progress.',
    'Nombre de techniques de cette page que chacun utilise. C’est ce que décrivent les études, pas une attaque en cours.',
  ],
  mal: ['Mobile malware described by MITRE', 'Malwares mobiles décrits par MITRE'],
  mal_s: ['Android and iOS together; {n} in all.', 'Android et iOS confondus ; {n} en tout.'],
  news: ['In the news', 'Dans l’actualité'],
  none: ['No recent article names it in its title.', 'Aucun article récent ne le cite dans son titre.'],
});
export default async function (app: HTMLElement) {
  const mine = THEMES.filter((T) => T.page === app.dataset.page),
    [V, A, K, N, D] = await Promise.all([
      load<{ at: string; vulns: Vuln[] }>('vulns.json'),
      load<Matrix>('attack.json'),
      load<Knowledge>('actors.json'),
      load<{ items: News[] }>('news.json'),
      load<Defend>('defend.json').catch(() => null),
    ]);
  $('#stamp')!.textContent = t('updated', { t: ago(V.at) });
  const mobile = new Map(A.gmob.map((g) => [g[0], g[2]])),
    plants = new Map(A.gics.map((g) => [g[0], g[2]])),
    cures = new Map(D?.cure.map((c) => [c[0], c[1]])),
    months: string[] = [],
    d = new Date(`${V.at.slice(0, 7)}-15T00:00:00Z`),
    year = new Date(Date.parse(V.at) - 365 * 864e5).toISOString().slice(0, 10);
  for (let i = 0; i < 24; i++, d.setUTCMonth(d.getUTCMonth() - 1)) months.unshift(d.toISOString().slice(0, 7));
  let at = mine.find((T) => T.id === location.hash.slice(1)) ?? mine[0],
    shown: Vuln[] = [];
  const tabs = h('div', { class: 'fields', role: 'group', 'aria-label': w('pick') }),
    body = h('div', { class: 'dossier' }),
    list = grow<Vuln>(
      (v) =>
        h(
          'tr',
          null,
          h('td', null, h('a', { class: 'k mono', href: `${path(lang, 'vulns')}#${v.c}` }, v.c)),
          h('td', { class: 'cut' }, h('strong', null, label(v)), h('div', { class: 'note' }, why(v))),
          h('td', { 'data-h': w('on') }, v.a ? day(v.a) : '–'),
          h('td', { 'data-h': t('f_pri') }, priTag(v.pr)),
        ),
      table([['CVE'], [w('what')], [w('on')], [t('f_pri')]]),
      12,
    ),
    save = saver(`flaws-${app.dataset.page}`, () => ({
      head: ['cve', 'product', 'published', 'listed_as_exploited', 'cvss', 'epss', 'priority'],
      rows: shown.map((v) => [v.c, label(v), v.pub, v.a, v.s, v.e, v.pr]),
    }));
  const name = (id: string) => w(id as 'aws');
  function draw() {
    fill(
      tabs,
      mine.map((T) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(T === at),
            on: {
              click: () => {
                at = T;
                history.replaceState(null, '', `#${T.id}`);
                draw();
                (tabs.children[mine.indexOf(T)] as HTMLElement).focus();
              },
            },
          },
          name(T.id),
        ),
      ),
    );
    shown = flawsOf(at, V.vulns).sort((a, b) =>
      (a.a ?? '') < (b.a ?? '') ? 1 : (a.a ?? '') > (b.a ?? '') ? -1 : a.pr - b.pr,
    );
    list.show(shown);
    const tech = techOf(at, A[at.matrix].tech).sort((a, b) => b[4] + b[6] - (a[4] + a[6])),
      ids = new Set(tech.map((x) => x[0])),
      who = K.actors
        .map((a) => {
          const own =
            at.matrix === 'mob' ? (mobile.get(a.id) ?? []) : at.matrix === 'ics' ? (plants.get(a.id) ?? []) : a.t;
          return { a, n: own.filter((x) => ids.has(x)).length };
        })
        .filter((x) => x.n > 2)
        .sort((a, b) => b.n - a.n || (a.a.name < b.a.name ? -1 : 1)),
      soft = at.matrix === 'mob' ? A.soft.filter((s) => s[3].some((x) => ids.has(x))) : [],
      kev = shown.filter((v) => v.k),
      per = months.map((m) => kev.filter((v) => v.a?.startsWith(m)).length),
      news = newsOf(at, N.items),
      cover = new Map<string, number>();
    for (const x of tech)
      for (const m of new Set(D?.by[x[0]]?.m.map((y) => y[0]))) cover.set(m, (cover.get(m) ?? 0) + 1);
    const cure = [...cover].sort((a, b) => b[1] - a[1]).slice(0, 10),
      on = at.on.find((o) => tech.some((x) => x[7].includes(o)));
    fill(
      body,
      h('h2', null, name(at.id)),
      hero(
        ['kev', num(shown.length), w('k1'), w('k1s')],
        ['ransom', num(kev.length), w('k2'), w('k2s', { n: num(kev.filter((v) => v.a! >= year).length) })],
        ['attack', num(tech.length), w('k3'), w('k3s')],
        ['apt', num(who.length), w('k4'), w('k4s')],
        ['inc', num(news.length), w('k5')],
      ),
      h('h3', { class: 'sec' }, w('flaws')),
      ...(shown.length
        ? [save, list.el]
        : [
            h('p', { class: 'empty' }, w('no')),
            ['aws', 'gcp', 'oauth'].includes(at.id) && h('p', { class: 'note' }, w('prov')),
          ]),
      h(
        'div',
        { class: 'grid2 sec' },
        kev.length > 2 &&
          figure(
            w('mon'),
            w('mon_s'),
            columns({
              label: w('k2'),
              color: HUE.kev,
              x: months,
              y: per,
              name: (i) => month(months[i], true),
              tick: (i) => (i % 4 === 3 ? month(months[i]) : null),
              val: num,
            }),
            () => ({
              head: [t('r_date'), 'CVE'],
              rows: months.map((m, i) => [month(m, true), per[i]] as [string, number]).reverse(),
            }),
          ),
        cure.length > 0 &&
          figure(
            w('cure'),
            w('cure_s'),
            bars({
              rows: cure.map(([m, v]) => ({ name: h('span', { lang: 'en' }, cures.get(m) ?? m), v })),
              color: '#2fc489',
              val: num,
            }),
            () => ({
              head: [w('cure'), w('cov')],
              rows: cure.map(([m, v]) => [`${m} ${cures.get(m) ?? ''}`, v] as [string, number]),
            }),
          ),
      ),
      h('h3', { class: 'sec' }, w('tech')),
      h(
        'p',
        { class: 'note' },
        w('tech_s', { n: num(tech.length) }),
        ['aws', 'azure', 'gcp'].includes(at.id) ? ` ${w('iaas')}` : '',
      ),
      h(
        'p',
        { class: 'chips' },
        tech
          .slice(0, 24)
          .map((x) =>
            h('a', { href: `${path(lang, 'matrix')}#${x[0]}` }, h('span', { class: 'mono' }, x[0]), ` ${x[1]}`),
          ),
      ),
      on &&
        h(
          'p',
          { class: 'go' },
          h(
            'a',
            {
              href: `${path(lang, 'matrix')}?${at.matrix === 'ent' ? '' : `m=${at.matrix}&`}os=${encodeURIComponent(on)}`,
            },
            w('open'),
          ),
        ),
      ...(who.length
        ? [
            h('h3', { class: 'sec' }, w('who')),
            h('p', { class: 'note' }, w('who_s')),
            h(
              'p',
              { class: 'chips' },
              who
                .slice(0, 30)
                .map((x) => h('a', { href: `${path(lang, 'actors')}#${x.a.id}` }, `${x.a.name} · ${num(x.n)}`)),
            ),
          ]
        : []),
      ...(soft.length
        ? [
            h('h3', { class: 'sec' }, w('mal')),
            h('p', { class: 'note' }, w('mal_s', { n: num(soft.length) })),
            h(
              'p',
              { class: 'chips' },
              soft
                .slice(0, 60)
                .map((s) => h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(s[1])}` }, s[1])),
            ),
          ]
        : []),
      h('h3', { class: 'sec' }, w('news')),
      news.length
        ? h(
            'ul',
            { class: 'arts' },
            news.slice(0, 12).map((n) => article(n, show)),
          )
        : h('p', { class: 'empty' }, w('none')),
    );
  }
  app.replaceChildren(tabs, body);
  draw();
  addEventListener('hashchange', () => {
    const T = mine.find((x) => x.id === location.hash.slice(1));
    if (T && T !== at) ((at = T), draw());
  });
}
