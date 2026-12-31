/**
 * How fresh the data of a page are, kind by kind: when each was last read, how often it is read, and whether the last
 * readings worked. Worked out on opening, so that a collection that stops is seen even if nothing says so.
 */
import { stateOf } from '../../../pipeline/state.mjs';
import type { Summary } from './data';
import { h } from './dom';
import { dialog } from './events';
import { ago, when } from './fmt';
import { words } from './words';

const w = words({
  on: ['Up to date', 'À jour'],
  link: ['Updated recently, last attempt failed', 'Mise à jour récente, dernier essai en échec'],
  part: ['Collection degraded', 'Collecte dégradée'],
  old: ['Old data', 'Données anciennes'],
  down: ['Unavailable', 'Indisponible'],
  title: ['How fresh the data of this page are', 'Fraîcheur des données de cette page'],
  what: ['Data', 'Donnée'],
  last: ['Last collected', 'Dernière collecte'],
  state: ['State', 'État'],
  min: ['read every {n} min', 'relue toutes les {n} min'],
  hour: ['read every {n} h', 'relue toutes les {n} h'],
  part_n: ['{n} of {m} readings late', '{n} lectures sur {m} en retard'],
  note: [
    'Data are read again at intervals: nothing here is in real time. The date of collection is not the date of the event, nor that of its publication: each line of the site gives those apart. When a reading fails, the last valid data stay, with their date.',
    'Les données sont relues par intervalles : rien ici n’est en temps réel. La date de collecte n’est ni celle de l’événement, ni celle de sa publication : chaque ligne du site les donne à part. Quand une lecture échoue, les dernières données valides restent, avec leur date.',
  ],
  claims: ['Claims by ransomware groups', 'Revendications de ransomwares'],
  leaked: ['Verified breaches', 'Fuites vérifiées'],
  press: ['Attacks told by the press', 'Attaques relatées par la presse'],
  gangs: ['Sheets of ransomware groups', 'Fiches des groupes de ransomware'],
  kev: ['Exploited flaws', 'Failles exploitées'],
  flaws: ['Flaws and their scores', 'Failles et leurs scores'],
  epss: ['Likelihood of exploitation (EPSS)', 'Probabilité d’exploitation (EPSS)'],
  poc: ['Public exploits', 'Exploits publics'],
  notices: ['Official notices', 'Avis officiels'],
  ics: ['Industrial notices', 'Avis industriels'],
  mitre: ['Techniques, groups and tools', 'Techniques, groupes et outils'],
  origin: ['Presumed origin of groups', 'Origine présumée des groupes'],
  ips: ['Attacking and scanning addresses', 'Adresses attaquantes et de scan'],
  c2: ['Command servers', 'Serveurs de commande'],
  seen: ['What command servers expose', 'Ce que les serveurs de commande exposent'],
  lures: ['Phishing', 'Phishing'],
  studies: ['Published investigations', 'Enquêtes publiées'],
  families: ['Malware families', 'Familles de malwares'],
  packs: ['Malicious packages', 'Paquets malveillants'],
  news: ['Security news', 'Actualités de sécurité'],
});
type Kind = keyof typeof KINDS;
const KINDS = {
  claims: ['rlive', 'rlook'],
  press: ['rpress'],
  leaked: ['hibp'],
  gangs: ['rgroups'],
  kev: ['kev'],
  flaws: ['nvd', 'nvdkev', 'ssvc', 'euvd'],
  epss: ['epss'],
  poc: ['msf', 'edb'],
  notices: ['certfr', 'cisa', 'iscdiary'],
  ics: ['csaf'],
  mitre: ['attack', 'attackics', 'attackmobile'],
  origin: ['misp'],
  ips: ['blocklist', 'dshield', 'ipsum', 'tweetfeed'],
  c2: ['c2intel', 'feodo'],
  seen: ['shodan'],
  lures: ['phishdb', 'phishdom'],
  studies: ['talos', 'unit42', 'eset'],
  families: ['families'],
  packs: ['osv'],
  news: [],
} satisfies Record<string, string[]>;
const FLAWS: Kind[] = ['kev', 'flaws', 'epss', 'poc'];
/** What each page is made of. */
const PAGE: Record<string, Kind[]> = {
  incidents: ['claims', 'press', 'kev', 'notices', 'studies', 'c2', 'packs'],
  sectors: ['claims', 'press', 'kev', 'ics', 'mitre', 'news'],
  warning: ['claims', 'kev', 'flaws', 'notices', 'packs', 'news'],
  ransomware: ['claims', 'press', 'gangs'],
  leaks: ['claims', 'press'],
  breaches: ['leaked'],
  vulns: FLAWS,
  zeroday: [...FLAWS, 'notices', 'news'],
  actors: ['mitre', 'origin', 'studies'],
  ioc: ['ips', 'c2', 'lures', 'studies'],
  ips: ['ips', 'c2', 'lures'],
  servers: ['c2', 'seen'],
  analytics: ['claims', 'press', 'kev', 'ips', 'news'],
  news: ['news'],
  data: [],
  reports: ['claims', 'press', 'kev', 'ips'],
  region: ['claims', 'press', 'news'],
  algeria: ['claims', 'ips', 'c2', 'news'],
  country: ['claims', 'press', 'ips', 'c2', 'lures', 'origin'],
  ot: ['ics', 'claims', 'press', 'kev', 'mitre'],
  supply: ['packs', 'kev', 'mitre', 'news'],
  sbom: ['packs', 'kev'],
  graph: ['mitre', 'claims', 'studies', 'kev', 'c2', 'ics'],
  campaigns: ['mitre', 'studies'],
  matrix: ['mitre'],
  malware: ['families', 'mitre', 'c2', 'studies'],
  evolution: ['claims', 'families'],
  situation: ['claims', 'press', 'kev', 'flaws', 'c2', 'packs', 'studies', 'news'],
  copilot: ['claims', 'press', 'kev', 'mitre', 'c2', 'ips'],
  watch: ['claims', 'press', 'kev', 'notices'],
  phishing: ['lures', 'news'],
  exposure: ['kev', 'flaws', 'ips'],
  cloud: ['kev', 'flaws', 'news'],
  mobile: ['kev', 'flaws', 'families', 'news'],
};
const KNOWN = new Set<string>(Object.values(KINDS).flat());
/** Sources of data that are neither an indicator nor a reference: the papers, whose list changes. */
const OTHER = new Set(['rpast', 'warn', 'radar', 'threatfox', 'urlhaus', 'bazaar', 'otx', 'abuseipdb']);

export interface Fresh {
  k: Kind;
  s: 'on' | 'link' | 'part' | 'old' | 'down';
  at: string | null;
  every: number;
  bad: number;
  n: number;
}
export function freshness(srcs: Summary['srcs'], page: string): Fresh[] {
  return (PAGE[page] ?? []).flatMap((k) => {
    const mine = (srcs ?? []).filter(([id]) =>
      k === 'news' ? !KNOWN.has(id) && !OTHER.has(id) : (KINDS[k] as string[]).includes(id),
    );
    if (!mine.length) return [];
    const st = mine.map(([, every, ok, err, runs]) => stateOf({ every, ok, err: err ? 'x' : '', runs })),
      is = (...l: string[]) => st.filter((x) => l.includes(x)).length,
      bad = is('late', 'stale', 'down');
    return [
      {
        k,
        s:
          bad === st.length
            ? is('down') === st.length
              ? 'down'
              : 'old'
            : bad
              ? 'part'
              : is('link') === st.length
                ? 'link'
                : 'on',
        at:
          mine
            .map((x) => x[2] ?? '')
            .sort()
            .at(-1) || null,
        every: Math.min(...mine.map((x) => x[1])),
        bad,
        n: st.length,
      },
    ];
  });
}
const RANK = ['on', 'link', 'part', 'old', 'down'] as const;
const pace = (n: number) => (n < 120 ? w('min', { n }) : w('hour', { n: Math.round(n / 60) }));

/** The button next to the date of a page: one word for the whole, the detail on demand. */
export function freshTag(srcs: Summary['srcs'], page: string) {
  const l = freshness(srcs, page);
  if (!l.length) return null;
  const worst = RANK[Math.max(...l.map((x) => RANK.indexOf(x.s)))],
    // One late reading out of several does not make the whole page old.
    s = (worst === 'old' || worst === 'down') && l.some((x) => x.s === 'on' || x.s === 'link') ? 'part' : worst;
  return h(
    'button',
    {
      type: 'button',
      class: 'asof',
      'data-s': s,
      'aria-haspopup': 'dialog',
      on: {
        click: () =>
          dialog(
            w('title'),
            h(
              'div',
              { class: 'tb' },
              h(
                'table',
                { class: 'freshes' },
                h(
                  'thead',
                  null,
                  h('tr', null, ...(['what', 'last', 'state'] as const).map((k) => h('th', { scope: 'col' }, w(k)))),
                ),
                h(
                  'tbody',
                  null,
                  l.map((x) =>
                    h(
                      'tr',
                      null,
                      h('th', { scope: 'row' }, w(x.k)),
                      h(
                        'td',
                        { title: x.at ? when(x.at) : undefined },
                        x.at ? ago(x.at) : '–',
                        h('small', null, pace(x.every)),
                      ),
                      h(
                        'td',
                        null,
                        h('span', { class: 'asof', 'data-s': x.s }, w(x.s)),
                        x.s === 'part' ? h('small', null, w('part_n', { n: x.bad, m: x.n })) : null,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            h('p', { class: 'note' }, w('note')),
          ),
      },
    },
    w(s),
  );
}
