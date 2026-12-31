/** Reports with one subject: a quarter, ransomware, leaks, zero-days, Algeria, drug makers, the software supply chain. */
import { LEVELS, NATURE, STATE } from '../../lib/leaks';
import { path, sector, type Key } from '../../i18n';
import { product, why } from '../desk';
import {
  load,
  type Africa,
  type Campaigns,
  type Claim,
  type Dz,
  type Knowledge,
  type Leaks,
  type News,
  type Ransom,
  type Series,
  type Summary,
  type Supply,
  type Vuln,
  moment,
} from '../lib/data';
import { groupName } from '../lib/events';
import { day, HUE, lang, month, num, pct, place, SOURCE, t } from '../lib/fmt';
import { pharma } from '../lib/pharma';
import type { Slide } from '../lib/pptx';
import { bundle, flaw, report } from '../lib/stix';
import { words } from '../lib/words';
import { sheet, type Sheet } from './brief';

const w = words({
  y3: ['Last 90 days', '90 derniers jours'],
  y1: ['Last 12 months', '12 derniers mois'],
  quarter: ['Quarterly threat report', 'Rapport trimestriel'],
  quarter_s: ['Ninety days, compared with the ninety before.', 'Quatre-vingt-dix jours, comparés aux précédents.'],
  ransom: ['Ransomware intelligence', 'Analyse des ransomwares'],
  ransom_s: ['Who claims most, who rises, who is new.', 'Qui revendique le plus, qui monte, qui arrive.'],
  leak: ['Dark Web leak report', 'Rapport sur les fuites du Dark Web'],
  leak_s: [
    'Claims, what backs them, what they say was taken.',
    'Les revendications, ce qui les étaye, ce qui serait volé.',
  ],
  zero: ['Zero-day report', 'Rapport sur les zero-days'],
  zero_s: ['Exploited on publication day, or before.', 'Exploitées dès leur publication, ou avant.'],
  africa: ['Africa report', 'Rapport Afrique'],
  africa_s: ['Thirty days on the continent.', 'Trente jours sur le continent.'],
  maghreb: ['Maghreb report', 'Rapport Maghreb'],
  maghreb_s: ['Algeria, Morocco, Tunisia, Libya, Mauritania.', 'Algérie, Maroc, Tunisie, Libye, Mauritanie.'],
  dz: ['Algeria report', 'Rapport Algérie'],
  dz_s: ['Twelve months, and what remains unknown.', 'Douze mois, et ce qui reste inconnu.'],
  health: ['Healthcare report', 'Rapport santé'],
  health_s: ['Hospitals, clinics and care, thirty days.', 'Hôpitaux, cliniques et soins, trente jours.'],
  pharma: ['Pharmaceutical report', 'Rapport pharmacie'],
  pharma_s: ['Drug makers and biotechnology, ninety days.', 'Fabricants de médicaments et biotechnologies, 90 jours.'],
  ot: ['OT / ICS report', 'Rapport industriel (OT / ICS)'],
  ot_s: ['Factories, energy, water, transport.', 'Usines, énergie, eau, transports.'],
  supply: ['Supply chain report', 'Rapport chaîne d’approvisionnement'],
  supply_s: ['Trapped packages, and who reported them.', 'Paquets piégés, et qui les a signalés.'],
  // Tiles and titles
  claims: ['Victims claimed', 'Victimes revendiquées'],
  told: ['Told by the press', 'Racontés par la presse'],
  kev: ['Flaws added to the CISA list', 'Failles ajoutées à la liste de la CISA'],
  active: ['Active groups', 'Groupes actifs'],
  perMonth: ['Claims, month by month', 'Revendications, mois par mois'],
  byG: ['Claims by group', 'Revendications par groupe'],
  byC: ['Claims by country', 'Revendications par pays'],
  byS: ['Claims by sector', 'Revendications par secteur'],
  unv: ['claims, unverified', 'revendications non vérifiées'],
  rise: ['Groups on the rise', 'Groupes en hausse'],
  rise_s: ['At least ten claims over the period', 'Au moins dix revendications sur la période'],
  fall: ['Groups falling back', 'Groupes en recul'],
  fresh: ['Names seen for the first time', 'Noms apparus pour la première fois'],
  fresh_s: [
    'First claim over the period, in the twelve months followed here. An old group can come back under a new name.',
    'Première revendication sur la période, dans les douze mois suivis ici. Un ancien groupe peut revenir sous un autre nom.',
  ],
  now: ['Over the period', 'Sur la période'],
  was: ['Before', 'Avant'],
  first: ['First claim', 'Première revendication'],
  makers: ['Vendors most often listed', 'Éditeurs les plus souvent cités'],
  used: ['Flaws used by ransomware', 'Failles utilisées par des ransomwares'],
  used_s: ['Marked so by CISA, added over the period', 'Signalées comme telles par la CISA, ajoutées sur la période'],
  backed: ['Backed by facts', 'Étayées'],
  backed_s: ['corroborated or confirmed', 'corroborées ou confirmées'],
  vol: ['Volume claimed', 'Volume revendiqué'],
  vol_s: ['stated in {n} [claim|claims]', 'donné dans {n} [revendication|revendications]'],
  nature: ['What the criminals say they took', 'Ce que les criminels disent avoir pris'],
  state: ['How far each claim is backed', 'Jusqu’où chaque revendication est étayée'],
  proven: ['Leaks backed by facts', 'Fuites étayées'],
  proven_s: [
    'A statement by the organisation, a notice to an authority, or an article',
    'Un communiqué de l’organisation, un avis à une autorité ou un article',
  ],
  grave: ['Highest severity', 'Gravité la plus élevée'],
  grave_s: [
    'Severity worked out here from the sector and from what is claimed. Unverified.',
    'Gravité calculée ici d’après le secteur et ce qui est revendiqué. Non vérifié.',
  ],
  zn: ['Exploited on publication day or before', 'Exploitées dès la publication ou avant'],
  zall: ['Flaws listed as exploited', 'Failles déclarées exploitées'],
  zx: ['With a public exploit', 'Avec un exploit public'],
  zf: ['Without a patch listed', 'Sans correctif référencé'],
  delay: ['From publication to exploitation', 'De la publication à l’exploitation'],
  d0: ['Same day or before', 'Le jour même ou avant'],
  d1: ['1 to 7 days', '1 à 7 jours'],
  d2: ['8 to 30 days', '8 à 30 jours'],
  d3: ['More than 30 days', 'Plus de 30 jours'],
  pub: ['Published', 'Publiée'],
  listed: ['Listed', 'Déclarée'],
  packs: ['Malicious packages', 'Paquets malveillants'],
  eco: ['By registry', 'Par registre'],
  who: ['By reporter', 'Par auteur du signalement'],
  latest: ['Latest packages reported', 'Derniers paquets signalés'],
  latest_s: [
    'Names only: never install them, even to look',
    'Les noms seulement : ne les installez jamais, même pour voir',
  ],
  camps: ['Documented supply chain campaigns', 'Campagnes documentées contre la chaîne d’approvisionnement'],
  art: ['In the press', 'Dans la presse'],
  land: ['Claims in the region, twelve months', 'Revendications dans la région, douze mois'],
  addr: ['Addresses reported, hosted in Algeria', 'Adresses signalées, hébergées en Algérie'],
  addr_s: [
    'By operator. A machine hosted somewhere says nothing of who uses it: most are infected without their owner knowing.',
    'Par opérateur. Une machine hébergée quelque part ne dit rien de qui l’utilise : la plupart sont infectées à l’insu de leur propriétaire.',
  ],
  said: ['Groups said to have targeted Algeria', 'Groupes qui auraient visé l’Algérie'],
  said_s: [
    'According to published studies. The site proves nothing of it.',
    'Selon des études publiées. Le site n’en prouve rien.',
  ],
  fix: ['To patch first, wherever you are', 'À corriger d’abord, où que l’on soit'],
  fix_s: [
    'A flaw has no country: these are exploited in the world',
    'Une faille n’a pas de pays : celles-ci sont exploitées dans le monde',
  ],
  studied: ['Groups documented as targeting the sector', 'Groupes documentés comme visant ce secteur'],
  aims: ['According to published studies', 'Selon des études publiées'],
  // Heads
  org: ['Organisation', 'Organisation'],
  grp: ['Group', 'Groupe'],
  cc: ['Country', 'Pays'],
  date: ['Date', 'Date'],
  sec: ['Sector', 'Secteur'],
  st: ['State', 'État'],
  sev: ['Severity', 'Gravité'],
  pk: ['Package', 'Paquet'],
  reg: ['Registry', 'Registre'],
  by: ['Reported by', 'Signalé par'],
  ref: ['Name', 'Nom'],
  about: ['What is said of it', 'Ce qu’on en dit'],
  prod: ['Product', 'Produit'],
  reason: ['Why', 'Pourquoi'],
  mot: ['Techniques', 'Techniques'],
  // Sentences
  x1: [
    '{n} [organisation|organisations] claimed by {g} ransomware [group|groups], against {p} over the period before. Unverified.',
    '{n} [organisation revendiquée|organisations revendiquées] par {g} [groupe|groupes] de ransomware, contre {p} sur la période précédente. Non vérifié.',
  ],
  x2: ['{g} is the most talkative: {n}, that is {p} of the total.', '{g} est le plus bavard : {n}, soit {p} du total.'],
  x3: [
    '{n} [flaw|flaws] joined the list of exploited flaws, {z} of them exploited on publication day or before.',
    '{n} [faille a rejoint|failles ont rejoint] la liste des failles exploitées, dont {z} dès leur publication ou avant.',
  ],
  x4: [
    '{n} [name|names] appeared for the first time.',
    '{n} [nom est apparu|noms sont apparus] pour la première fois.',
  ],
  x5: ['The strongest rise: {g}, from {a} to {b}.', 'La plus forte hausse : {g}, de {a} à {b}.'],
  x6: [
    '{n} [claim|claims], {b} of them backed by facts and {c} confirmed.',
    '{n} [revendication|revendications], dont {b} étayées et {c} confirmées.',
  ],
  x7: ['The data most often cited: {d} ({n}).', 'Les données les plus souvent citées : {d} ({n}).'],
  x8: [
    '{n} of these flaws have a public exploit, {m} have no patch listed.',
    '{n} de ces failles ont un exploit public, {m} n’ont pas de correctif référencé.',
  ],
  x9: ['The vendor most often affected is {v} ({n}).', 'L’éditeur le plus touché est {v} ({n}).'],
  x10: [
    '{n} malicious [package|packages] reported, {p} of them on {e}.',
    '{n} [paquet malveillant signalé|paquets malveillants signalés], dont {p} sur {e}.',
  ],
  x11: ['The latest: {p} ({e}), on {d}.', 'Le dernier : {p} ({e}), le {d}.'],
  x12: [
    '{n} [organisation|organisations] claimed in Algeria in twelve months, {m} [incident|incidents] told by the press.',
    '{n} [organisation revendiquée|organisations revendiquées] en Algérie en douze mois, {m} [incident raconté|incidents racontés] par la presse.',
  ],
  x13: [
    '{n} [address|addresses] reported for attacks and hosted in Algeria.',
    '{n} [adresse signalée|adresses signalées] pour des attaques et hébergées en Algérie.',
  ],
  x14: ['Neighbours over the same period: {l}.', 'Les voisins sur la même période : {l}.'],
  x15: [
    '{n} drug [maker|makers] or biotechnology companies claimed, against {p} over the period before. Unverified.',
    '{n} [fabricant de médicaments ou société|fabricants de médicaments ou sociétés] de biotechnologie [revendiqué|revendiqués], contre {p} sur la période précédente. Non vérifié.',
  ],
  x16: [
    'Nothing was published over this period in the sources read here.',
    'Rien n’a été publié sur cette période dans les sources lues ici.',
  ],
  // Readings
  i1: [
    'Claims rise by {p}. A group that publishes old victims all at once is enough to explain it: this does not prove more attacks.',
    'Les revendications montent de {p}. Un groupe qui publie d’un coup d’anciennes victimes suffit à l’expliquer : cela ne prouve pas davantage d’attaques.',
  ],
  i2: [
    'Claims fall by {p}. Groups pause, change name or publish late: this does not prove that the threat recedes.',
    'Les revendications baissent de {p}. Des groupes font une pause, changent de nom ou publient en retard : cela ne prouve pas que la menace recule.',
  ],
  i3: [
    'The five most talkative groups make {p} of the claims: the picture depends on a few names.',
    'Les cinq groupes les plus bavards font {p} des revendications : le tableau dépend de quelques noms.',
  ],
  i4: [
    'Only {p} of the claims are backed by something other than the word of the criminals.',
    'Seules {p} des revendications s’appuient sur autre chose que la parole des criminels.',
  ],
  i5: [
    '{p} of the flaws listed were exploited before anyone could patch in time: watch the products exposed to the internet, not only the patch calendar.',
    '{p} des failles déclarées étaient exploitées avant que quiconque puisse corriger à temps : surveillez les produits exposés sur internet, pas seulement le calendrier des correctifs.',
  ],
  i6: [
    'One reporter gives {p} of the packages: the count follows its work as much as the attacks.',
    'Un seul auteur signale {p} des paquets : le compte suit son travail autant que les attaques.',
  ],
  i7: [
    'So few traces are a lack of publication, not proof of calm: in Algeria, hardly any attack is made public.',
    'Si peu de traces, c’est un manque de publication, pas une preuve de calme : en Algérie, presque aucune attaque n’est rendue publique.',
  ],
  // Limits
  l1: [
    'Press incidents are only detailed for 45 days: over a longer period this report gives their number, not their list.',
    'Les incidents de presse ne sont détaillés que sur 45 jours : au-delà, ce rapport donne leur nombre, pas leur liste.',
  ],
  l2: [
    'The day a flaw is listed as exploited is not the day of the first attack, which nobody publishes.',
    'Le jour où une faille est déclarée exploitée n’est pas celui de la première attaque, que personne ne publie.',
  ],
  l3: [
    'No source has a class for drug makers: they are recognised by their name, so some are missing.',
    'Aucune source n’a de catégorie pour les fabricants de médicaments : ils sont reconnus à leur nom, il en manque donc.',
  ],
  l4: [
    'The site opens no stolen file, downloads none and shows no personal data: what is said to have been taken comes from the words of the criminals.',
    'Le site n’ouvre aucun fichier volé, n’en télécharge aucun et ne montre aucune donnée personnelle : ce qui aurait été pris vient des mots des criminels.',
  ],
  l5: [
    'Packages removed before being reported do not appear, and how many people installed them is not published.',
    'Les paquets retirés avant d’être signalés n’apparaissent pas, et le nombre d’installations n’est pas publié.',
  ],
  l6: [
    'Only confirmed and backed cases can be cited as incidents. The others are claims.',
    'Seuls les cas confirmés ou étayés peuvent être cités comme incidents. Les autres sont des revendications.',
  ],
});
export type Theme = 'quarter' | 'ransom' | 'leak' | 'zero' | 'dz' | 'pharma' | 'supply';
export const THREE = w('y3'),
  YEAR = w('y1'),
  THEMES = (['quarter', 'ransom', 'leak', 'zero', 'dz', 'pharma', 'supply'] as const).map(
    (k) => [k, w(k)] as [string, string],
  ),
  /** The periods each kind can fill with what the site holds. */
  SPANS: Record<Theme | 'full' | 'vulns' | 'apt', number[]> = {
    full: [1, 7, 30],
    vulns: [1, 7, 30, 90],
    apt: [7, 30],
    quarter: [90],
    ransom: [7, 30, 90],
    leak: [7, 30],
    zero: [30, 90, 365],
    dz: [365],
    pharma: [30, 90, 365],
    supply: [7, 30],
  };
type Model = [name: string, sub: string, kind: Theme | 'full', span: '7' | '30' | '90' | '365', angle: string];
export const MODELS = {
  quarter: [w('quarter'), w('quarter_s'), 'quarter', '90', 'all'],
  ransom: [w('ransom'), w('ransom_s'), 'ransom', '30', 'all'],
  leak: [w('leak'), w('leak_s'), 'leak', '30', 'all'],
  zero: [w('zero'), w('zero_s'), 'zero', '90', 'all'],
  africa: [w('africa'), w('africa_s'), 'full', '30', 'africa'],
  maghreb: [w('maghreb'), w('maghreb_s'), 'full', '30', 'maghreb'],
  dz: [w('dz'), w('dz_s'), 'dz', '365', 'all'],
  health: [w('health'), w('health_s'), 'full', '30', 's:Healthcare'],
  pharma: [w('pharma'), w('pharma_s'), 'pharma', '90', 'all'],
  ot: [w('ot'), w('ot_s'), 'full', '30', 'ot'],
  supply: [w('supply'), w('supply_s'), 'supply', '30', 'all'],
} satisfies Record<string, Model>;

const DAY = 864e5;
const tally = (l: (string | null | undefined)[]) => {
  const m = new Map<string, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};
const some = (l: (string | null | undefined | false)[]) => l.filter((x) => !!x) as string[];
const period = (p: number) =>
  p === 365 ? YEAR : p === 90 ? THREE : t(p === 1 ? 'cp_day' : p === 7 ? 'cp_week' : 'cp_month');
const here = (page: Parameters<typeof path>[1], more = '') => `${location.origin}${path(lang, page)}${more}`;
const nvd = (c: string) => `https://nvd.nist.gov/vuln/detail/${c}`;
const claimsOf = async (p: number) => {
  const R = await load<Ransom>('ransomware.json'),
    now = moment(),
    first = new Date(now - 2 * p * DAY).toISOString().slice(0, 7),
    files = R.months.filter((m) => m >= first),
    all = (await Promise.all(files.map((m) => load<{ rows: Claim[] }>(`victims/${m}.json`)))).flatMap((f) => f.rows),
    from = now - p * DAY,
    at = (c: Claim) => Date.parse(c[1]);
  return {
    R,
    now,
    from,
    // Twelve months are held: a year has nothing before it to be compared with.
    before: p >= 365 ? null : all.filter((c) => at(c) >= from - p * DAY && at(c) < from),
    rows: all.filter((c) => at(c) >= from),
  };
};
const bar = (title: string, note: string, bars: [string, number][], color: string): Slide[] =>
  bars.length ? [{ title, note, bars: bars.slice(0, 10), color }] : [];
const grid = (
  title: string,
  note: string,
  head: string[],
  wide: number[],
  rows: { cells: string[]; url?: string }[],
): Slide[] => (rows.length ? [{ title, note, head, wide, rows }] : []);
const base = (k: Theme, p: number, at: string, from: number, now: number) => ({
  id: `${{ quarter: 'quarterly', ransom: 'ransomware', leak: 'dark-web-leaks', zero: 'zero-day', dz: 'algeria', pharma: 'pharmaceutical', supply: 'supply-chain' }[k]}-${p}d`,
  title: `${w(k)} · ${period(p)}`,
  since: from,
  now,
  at,
});
const change = (n: number, was: number | null) => {
  if (!was || n + was < 20) return null;
  const c = n / was - 1;
  return Math.abs(c) < 0.1 ? t('cp_i_flat') : w(c > 0 ? 'i1' : 'i2', { p: pct(Math.abs(c)) });
};
const stix = (title: string, l: Vuln[]) => async () => {
  const o = await Promise.all(l.slice(0, 200).map(flaw));
  return bundle([
    ...o,
    ...(await report({ name: title, at: new Date().toISOString(), src: 'Tellurion', kind: 'vulnerability' }, o)),
  ]);
};
const claimRow = (c: Claim) => ({
  cells: [c[4] ?? t('r_masked'), groupName(c[3]), c[6] ? place(c[6]) : '–', c[7] ? sector(lang, c[7]) : '–', day(c[1])],
  url: here('ransomware', `#${c[0]}`),
});
const flawRow = (v: Vuln) => ({
  cells: [v.c, product(v), v.pub ? day(v.pub) : '–', v.a ? day(v.a) : '–', why(v)],
  url: nvd(v.c),
});
const flawHead = () => ['CVE', w('prod'), w('pub'), w('listed'), w('reason')];
const zero = (v: Vuln) => !!v.k && !!v.a && !!v.pub && v.a <= v.pub.slice(0, 10);

async function ransom(p: number, at: string, k: 'ransom' | 'quarter'): Promise<Sheet> {
  const [{ R, rows, before, from, now }, V, S] = await Promise.all([
      claimsOf(p),
      load<{ vulns: Vuln[] }>('vulns.json'),
      load<Series>('series.json'),
    ]),
    groups = tally(rows.map((c) => c[3])),
    was = new Map(tally((before ?? []).map((c) => c[3]))),
    move = groups
      .map(([g, n]) => [g, n, was.get(g) ?? 0] as const)
      .filter(([, n, b]) => n >= 10 && n > b)
      .sort((x, y) => y[1] - y[2] - (x[1] - x[2]))
      .slice(0, 12),
    count = new Map(groups),
    fall = [...was]
      .map(([g, b]) => [g, count.get(g) ?? 0, b] as const)
      .filter(([, n, b]) => b >= 10 && n < b)
      .sort((x, y) => x[1] - x[2] - (y[1] - y[2]))
      .slice(0, 12),
    fresh = R.groups.filter((g) => Date.parse(g.first) >= from && count.has(g.g)),
    kev = V.vulns.filter((v) => v.k && v.a && Date.parse(v.a) >= from),
    used = kev.filter((v) => v.r).sort((a, b) => (a.a! < b.a! ? 1 : -1)),
    first = new Date(from).toISOString().slice(0, 10),
    press = S.days.reduce((n, d, i) => n + (d >= first ? S.press[i] : 0), 0),
    top5 = groups.slice(0, 5).reduce((n, g) => n + g[1], 0),
    head = base(k, p, at, from, now),
    per = R.months.map((m) => [month(m, true), rows.filter((c) => c[1].startsWith(m)).length] as [string, number]),
    moved = (l: readonly (readonly [string, number, number])[]) =>
      l.map(([g, n, b]) => ({
        cells: [groupName(g), num(n), num(b)],
        url: here('ransomware', `#${encodeURIComponent(g)}`),
      })),
    makers = tally(kev.map((v) => v.ve));
  return {
    ...head,
    tiles: [
      ['ransom', w('claims'), num(rows.length), before ? t('n_vs', { n: num(before.length) }) : null, HUE.ransom],
      ['ransom', w('active'), num(groups.length), null, HUE.ransom],
      ['incident', w('told'), num(press), null, HUE.incident],
      ['kev', w('kev'), num(kev.length), null, HUE.kev],
    ],
    sum: some([
      w('x1', { n: num(rows.length), g: num(groups.length), p: num(before?.length ?? 0) }),
      groups[0] && w('x2', { g: groupName(groups[0][0]), n: num(groups[0][1]), p: pct(groups[0][1] / rows.length) }),
      move[0] && w('x5', { g: groupName(move[0][0]), a: num(move[0][2]), b: num(move[0][1]) }),
      fresh.length > 0 && w('x4', { n: num(fresh.length) }),
      k === 'quarter' && w('x3', { n: num(kev.length), z: num(kev.filter(zero).length) }),
    ]),
    slides: [
      ...(p > 31
        ? bar(
            w('perMonth'),
            w('unv'),
            per.filter((x) => x[1]),
            HUE.ransom,
          )
        : []),
      ...bar(
        w('byG'),
        w('unv'),
        groups.map(([g, n]) => [groupName(g), n]),
        HUE.ransom,
      ),
      ...grid(w('rise'), w('rise_s'), [w('grp'), w('now'), w('was')], [8, 2, 2], moved(move)),
      ...grid(w('fall'), w('rise_s'), [w('grp'), w('now'), w('was')], [8, 2, 2], moved(fall)),
      ...grid(
        w('fresh'),
        w('fresh_s'),
        [w('grp'), w('claims'), w('first')],
        [8, 3, 3],
        fresh
          .sort((a, b) => count.get(b.g)! - count.get(a.g)!)
          .slice(0, 25)
          .map((g) => ({
            cells: [groupName(g.g), num(count.get(g.g)!), day(g.first)],
            url: here('ransomware', `#${encodeURIComponent(g.g)}`),
          })),
      ),
      ...bar(
        w('byC'),
        w('unv'),
        tally(rows.map((c) => c[6])).map(([c, n]) => [place(c), n]),
        HUE.ransom,
      ),
      ...bar(
        w('byS'),
        w('unv'),
        tally(rows.map((c) => c[7])).map(([c, n]) => [sector(lang, c), n]),
        HUE.ransom,
      ),
      ...grid(w('used'), w('used_s'), flawHead(), [3, 6, 2, 2, 6], used.map(flawRow)),
      ...(k === 'quarter' ? bar(w('makers'), w('kev'), makers, HUE.kev) : []),
    ],
    read: some([
      change(rows.length, before?.length ?? null),
      groups.length > 10 && w('i3', { p: pct(top5 / rows.length) }),
      used.length > 0 && t('cp_i_ransom', { n: num(used.length) }),
    ]),
    limits: [...(p > 45 ? [w('l1')] : []), t('cp_l2'), t('cp_l1'), t('cp_l4')],
    head: ['kind', 'name', 'group', 'country', 'sector', 'date', 'url'],
    rows: [
      ...rows.map((c) => ['ransomware claim', c[4], groupName(c[3]), c[6], c[7], c[1], c[8]]),
      ...kev.map((v) => ['exploited flaw', `${v.c} ${product(v)}`, null, null, null, v.a, nvd(v.c)]),
    ],
    stix: stix(head.title, k === 'quarter' ? kev : used),
  };
}

async function leak(p: number, at: string): Promise<Sheet> {
  const D = await load<Leaks>('leaks.json'),
    now = moment(),
    from = now - p * DAY,
    rows = D.rows.filter((l) => Date.parse(l[6]) >= from),
    was = D[p === 7 ? 'd7' : 'd30'].prev,
    solid = rows.filter((l) => l[11] === 1 || l[11] === 2),
    sure = rows.filter((l) => l[11] === 2),
    sized = rows.filter((l) => l[9]),
    bytes = sized.reduce((n, l) => n + l[9]!, 0),
    nature = tally(rows.flatMap((l) => l[10].map((i) => NATURE[i]))).map(
      ([k, n]) => [t(`dk_n_${k}` as Key), n] as [string, number],
    ),
    states = STATE.map((s, i) => [t(`dk_st_${s}` as Key), rows.filter((l) => l[11] === i).length] as [string, number]),
    line = (l: Leaks['rows'][number]) => ({
      cells: [
        l[2] ?? t(l[11] === 4 ? 'dk_gone_n' : 'r_masked'),
        groupName(l[1]),
        l[4] ? place(l[4]) : '–',
        l[5] ? sector(lang, l[5]) : '–',
        t(`s_${LEVELS[l[13]]}`),
        t(`dk_st_${STATE[l[11]]}` as Key),
        day(l[6]),
      ],
      url: here('leaks', `#${l[0]}`),
    }),
    heads = [w('org'), w('grp'), w('cc'), w('sec'), w('sev'), w('st'), w('date')],
    wide = [5, 3, 3, 3, 2.4, 2.8, 2.8],
    tb = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(bytes / 1e12);
  return {
    ...base('leak', p, at, from, now),
    tiles: [
      ['ransom', w('claims'), num(rows.length), t('n_vs', { n: num(was) }), HUE.ransom],
      ['incident', w('backed'), num(solid.length), w('backed_s'), HUE.incident],
      ['incident', t('dk_st_confirmed'), num(sure.length), null, HUE.incident],
      [
        'c2',
        w('vol'),
        `${tb} ${{ en: 'TB', fr: 'To', ar: 'تيرابايت' }[lang]}`,
        w('vol_s', { n: num(sized.length) }),
        HUE.c2,
      ],
    ],
    sum: some([
      w('x6', { n: num(rows.length), b: num(solid.length), c: num(sure.length) }),
      nature[0] && w('x7', { d: nature[0][0].toLowerCase(), n: num(nature[0][1]) }),
      w('l6'),
    ]),
    slides: [
      ...bar(
        w('state'),
        '',
        states.filter((x) => x[1]),
        HUE.incident,
      ),
      ...bar(w('nature'), t('dk_said'), nature, HUE.ransom),
      ...grid(w('proven'), w('proven_s'), heads, wide, solid.slice(0, 60).map(line)),
      ...grid(
        w('grave'),
        w('grave_s'),
        heads,
        wide,
        rows
          .filter((l) => l[13] === 3 && l[11] !== 4)
          .slice(0, 40)
          .map(line),
      ),
      ...bar(
        w('byG'),
        w('unv'),
        tally(rows.map((l) => l[1])).map(([g, n]) => [groupName(g), n]),
        HUE.ransom,
      ),
      ...bar(
        w('byC'),
        w('unv'),
        tally(rows.map((l) => l[4])).map(([c, n]) => [place(c), n]),
        HUE.ransom,
      ),
      ...bar(
        w('byS'),
        w('unv'),
        tally(rows.map((l) => l[5])).map(([c, n]) => [sector(lang, c), n]),
        HUE.ransom,
      ),
    ],
    read: some([change(rows.length, was), rows.length > 20 && w('i4', { p: pct(solid.length / rows.length) })]),
    limits: [w('l4'), t('cp_l1'), t('cp_l2')],
    head: [
      'id',
      'published',
      'group',
      'organisation',
      'country',
      'sector',
      'severity',
      'status',
      'claimed_data',
      'source',
    ],
    rows: rows.map((l) => [
      l[0],
      l[6],
      groupName(l[1]),
      l[2],
      l[4],
      l[5],
      LEVELS[l[13]],
      STATE[l[11]],
      l[10].map((i) => NATURE[i]).join(' '),
      l[16][0]?.[1],
    ]),
  };
}

async function zeros(p: number, at: string): Promise<Sheet> {
  const { vulns } = await load<{ vulns: Vuln[] }>('vulns.json'),
    now = moment(),
    from = now - p * DAY,
    kev = vulns.filter((v) => v.k && v.a && Date.parse(v.a) >= from).sort((a, b) => (a.a! < b.a! ? 1 : -1)),
    l = kev.filter(zero),
    gap = (v: Vuln) => (v.pub ? Math.round((Date.parse(v.a!) - Date.parse(v.pub.slice(0, 10))) / DAY) : null),
    gaps = kev.map(gap).filter((g) => g !== null),
    between = (a: number, b: number) => gaps.filter((g) => g! > a && g! <= b).length,
    makers = tally(l.map((v) => v.ve)),
    exp = l.filter((v) => v.x),
    bare = l.filter((v) => !v.fx),
    head = base('zero', p, at, from, now);
  return {
    ...head,
    tiles: [
      ['kev', w('zn'), num(l.length), kev.length ? pct(l.length / kev.length) : null, HUE.kev],
      ['kev', w('zall'), num(kev.length), null, HUE.kev],
      ['c2', w('zx'), num(exp.length), null, HUE.c2],
      ['ransom', w('zf'), num(bare.length), null, HUE.ransom],
    ],
    sum: l.length
      ? some([
          w('x3', { n: num(kev.length), z: num(l.length) }),
          w('x8', { n: num(exp.length), m: num(bare.length) }),
          makers[0] && makers[0][1] > 1 && w('x9', { v: makers[0][0], n: num(makers[0][1]) }),
        ])
      : [w('x16')],
    slides: [
      ...grid(w('zn'), t('cp_flaws_s'), flawHead(), [3, 6, 2, 2, 6], l.map(flawRow)),
      ...bar(
        w('delay'),
        w('zall'),
        (
          [
            [w('d0'), between(-Infinity, 0)],
            [w('d1'), between(0, 7)],
            [w('d2'), between(7, 30)],
            [w('d3'), between(30, Infinity)],
          ] as [string, number][]
        ).filter((x) => x[1]),
        HUE.kev,
      ),
      ...bar(w('makers'), w('zn'), makers, HUE.kev),
    ],
    read: some([l.length >= 5 && w('i5', { p: pct(l.length / kev.length) })]),
    limits: [w('l2'), t('br_l1'), t('cp_l1')],
    head: ['cve', 'product', 'published', 'listed', 'days', 'cvss', 'epss', 'public_exploit', 'patch_listed', 'url'],
    rows: l.map((v) => [v.c, product(v), v.pub, v.a, gap(v), v.s, v.e, v.x ? 1 : 0, v.fx ? 1 : 0, nvd(v.c)]),
    stix: stix(head.title, l),
  };
}

async function algeria(at: string): Promise<Sheet> {
  const [D, S, A, V] = await Promise.all([
      load<Dz>('dz.json'),
      load<Summary>('summary.json'),
      load<Africa>('africa.json'),
      load<{ vulns: Vuln[] }>('vulns.json'),
    ]),
    now = moment(),
    c = S.countries.DZ ?? {},
    around = D.around.filter((x) => x[0] !== 'DZ' && x[1]).sort((a, b) => b[1] - a[1]),
    fix = V.vulns
      .filter((v) => v.pr === 1)
      .sort((a, b) => ((a.a ?? '') < (b.a ?? '') ? 1 : -1))
      .slice(0, 10),
    head = base('dz', 365, at, now - 365 * DAY, now);
  return {
    ...head,
    tiles: [
      ['ransom', w('claims'), num(c.rw365 ?? 0), null, HUE.ransom],
      ['incident', w('told'), num(c.inc365 ?? 0), null, HUE.incident],
      ['attack', w('addr'), num(D.total), null, HUE.attack],
      ['apt', w('said'), num(D.actors.length), null, HUE.apt],
    ],
    sum: some([
      w('x12', { n: num(c.rw365 ?? 0), m: num(c.inc365 ?? 0) }),
      w('x13', { n: num(D.total) }),
      around.length > 0 &&
        w('x14', {
          l: around
            .slice(0, 5)
            .map(([z, n]) => `${place(z)} ${num(n)}`)
            .join(', '),
        }),
    ]),
    slides: [
      ...grid(
        w('claims'),
        t('cp_claims_s'),
        [w('org'), w('grp'), w('sec'), w('date')],
        [6, 3, 3, 2],
        D.claims.map((x) => ({
          cells: [x.v ?? t('r_masked'), groupName(x.g), x.s ? sector(lang, x.s) : '–', day(x.pub)],
          url: here('ransomware', `#${x.id}`),
        })),
      ),
      ...grid(
        w('told'),
        t('cp_told_s'),
        [w('ref'), w('date')],
        [10, 2],
        D.press.map((x) => ({ cells: [x.title, day(x.at)], url: x.url })),
      ),
      ...bar(
        w('land'),
        w('unv'),
        A.table
          .filter((r) => A.zones.maghreb.includes(r[0]))
          .map((r) => [place(r[0]), r[2]] as [string, number])
          .sort((a, b) => b[1] - a[1]),
        HUE.ransom,
      ),
      ...bar(
        w('addr'),
        w('addr_s'),
        D.ops.map((o) => [o.name, o.n]),
        HUE.attack,
      ),
      ...grid(
        w('said'),
        w('said_s'),
        [w('grp'), w('about')],
        [3, 11],
        D.actors.map((a) => ({ cells: [a.name, a.what], url: a.ref ?? undefined })),
      ),
      ...grid(w('fix'), w('fix_s'), flawHead(), [3, 6, 2, 2, 6], fix.map(flawRow)),
    ],
    read: [w('i7')],
    limits: [t('cp_l1'), t('cp_l3'), t('cp_l4')],
    head: ['kind', 'name', 'detail', 'date', 'url'],
    rows: [
      ...D.claims.map((x) => ['ransomware claim', x.v, groupName(x.g), x.pub, x.url]),
      ...D.press.map((x) => ['press', x.title, null, x.at, x.url]),
      ...D.ops.map((o) => ['operator', o.name, `${o.n} addresses`, null, null]),
      ...D.actors.map((a) => ['group', a.name, 'said to have targeted Algeria', null, a.ref]),
      ...fix.map((v) => ['exploited flaw', v.c, product(v), v.a, nvd(v.c)]),
    ],
    stix: stix(head.title, fix),
  };
}

async function drugs(p: number, at: string): Promise<Sheet> {
  const [{ rows, before, from, now }, K] = await Promise.all([claimsOf(p), load<Knowledge>('actors.json')]),
    mine = (c: Claim) => pharma(c[4], c[5], c[7]),
    l = rows.filter(mine),
    was = before?.filter(mine).length ?? null,
    aims = K.actors.filter((a) => a.sectors.some((s) => /pharm/i.test(s)));
  return {
    ...base('pharma', p, at, from, now),
    tiles: [
      ['ransom', w('claims'), num(l.length), was === null ? null : t('n_vs', { n: num(was) }), HUE.ransom],
      ['ransom', w('active'), num(new Set(l.map((c) => c[3])).size), null, HUE.ransom],
      ['apt', w('studied'), num(aims.length), null, HUE.apt],
    ],
    sum: l.length ? [w('x15', { n: num(l.length), p: num(was ?? 0) })] : [w('x16')],
    slides: [
      ...grid(
        w('claims'),
        t('cp_claims_s'),
        [w('org'), w('grp'), w('cc'), w('sec'), w('date')],
        [6, 3, 3, 3, 2],
        l.map(claimRow),
      ),
      ...bar(
        w('byG'),
        w('unv'),
        tally(l.map((c) => c[3])).map(([g, n]) => [groupName(g), n]),
        HUE.ransom,
      ),
      ...bar(
        w('byC'),
        w('unv'),
        tally(l.map((c) => c[6])).map(([g, n]) => [place(g), n]),
        HUE.ransom,
      ),
      ...grid(
        w('studied'),
        w('aims'),
        [w('grp'), w('mot')],
        [6, 2],
        aims.map((a) => ({ cells: [a.name, num(a.t.length)], url: here('actors', `#${a.id}`) })),
      ),
    ],
    read: some([change(l.length, was)]),
    limits: [w('l3'), t('cp_l1'), t('cp_l2')],
    head: ['organisation', 'group', 'country', 'sector', 'date', 'url'],
    rows: l.map((c) => [c[4], groupName(c[3]), c[6], c[7], c[1], c[8]]),
  };
}

async function supply(p: number, at: string): Promise<Sheet> {
  const [D, V, C, N] = await Promise.all([
      load<Supply>('supply.json'),
      load<{ vulns: Vuln[] }>('vulns.json'),
      load<Campaigns>('campaigns.json'),
      load<{ items: News[] }>('news.json'),
    ]),
    now = moment(),
    from = now - p * DAY,
    l = D.pk.filter((x) => Date.parse(x[3]) >= from),
    eco = tally(l.map((x) => x[2])),
    who = tally(l.flatMap((x) => x[5])),
    camps = C.camps.filter((c) => D.camps.includes(c.id)),
    news = N.items.filter((n) => D.news.includes(n.id)),
    fl = V.vulns.filter((v) => v.k && v.a && Date.parse(v.a) >= from && D.flaws.includes(v.c)),
    head = base('supply', p, at, from, now),
    top = l[0];
  return {
    ...head,
    tiles: [
      ['phish', w('packs'), num(l.length), null, HUE.phish],
      ...eco.slice(0, 3).map(([e, n]) => ['phish', e, num(n), null, HUE.phish] as Sheet['tiles'][number]),
    ],
    sum: top
      ? [
          w('x10', { n: num(l.length), p: num(eco[0][1]), e: eco[0][0] }),
          w('x11', { p: top[1], e: top[2], d: day(top[3]) }),
        ]
      : [w('x16')],
    slides: [
      ...bar(w('eco'), w('packs'), eco, HUE.phish),
      ...bar(w('who'), w('packs'), who, HUE.phish),
      ...grid(
        w('latest'),
        w('latest_s'),
        [w('pk'), w('reg'), w('by'), w('date')],
        [7, 2, 4, 2],
        l.slice(0, 40).map((x) => ({
          cells: [x[1], x[2], x[5].join(', '), day(x[3])],
          url: `https://osv.dev/vulnerability/${encodeURIComponent(x[0])}`,
        })),
      ),
      ...grid(w('kev'), t('cp_flaws_s'), flawHead(), [3, 6, 2, 2, 6], fl.map(flawRow)),
      ...grid(
        w('camps'),
        w('aims'),
        [w('ref'), w('date')],
        [10, 3],
        camps.map((c) => ({
          cells: [c.name, [c.from, c.to].filter(Boolean).join(' → ')],
          url: `https://attack.mitre.org/campaigns/${c.id}/`,
        })),
      ),
      ...grid(
        w('art'),
        t('cp_told_s'),
        [w('ref'), t('source'), w('date')],
        [10, 3, 2],
        news.map((n) => ({ cells: [n.title, SOURCE[n.src] ?? n.src, day(n.at)], url: n.url })),
      ),
    ],
    read: some([who[0] && l.length > 20 && who[0][1] / l.length > 0.4 && w('i6', { p: pct(who[0][1] / l.length) })]),
    limits: [w('l5'), t('cp_l1')],
    head: ['id', 'package', 'registry', 'date', 'versions', 'reported_by'],
    rows: l.map((x) => [x[0], x[1], x[2], x[3], x[4], x[5].join(' ')]),
    ...(fl.length ? { stix: stix(head.title, fl) } : {}),
  };
}

export const themed = async (k: Theme, p: number, at: string) =>
  sheet(
    await (k === 'leak'
      ? leak(p, at)
      : k === 'zero'
        ? zeros(p, at)
        : k === 'dz'
          ? algeria(at)
          : k === 'pharma'
            ? drugs(p, at)
            : k === 'supply'
              ? supply(p, at)
              : ransom(p, at, k)),
  );
