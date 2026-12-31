/**
 * Questions in plain words, answered with the records of the site. The question is read here by rules (lib/ask.ts) and goes
 * nowhere. Each fact carries its kind of evidence and its reference; what is an interpretation and what is missing stand apart.
 */
import { path, sector, type Key } from '../../i18n';
import { indicator } from '../../../pipeline/indicator.mjs';
import { product, why } from '../desk';
import { bars, columns } from '../lib/charts';
import {
  load,
  type Actor,
  type Alerts,
  type Campaigns,
  type Claim,
  type Defend,
  type Ev,
  type Group,
  type Infra,
  type Knowledge,
  type Mal,
  type Matrix,
  type News,
  type Ransom,
  type Sectors,
  type Summary,
  type Supply,
  type Trends,
  type Vuln,
  moment,
} from '../lib/data';
import { fromArabic } from '../lib/ask-ar';
import { flat, index, read, understood, type Asked, type Index, type Row, type Subject, type Thing } from '../lib/ask';
import { $, fill, h, out } from '../lib/dom';
import { groupName, headline } from '../lib/events';
import { ago, day, HUE, lang, month, num, pct, place, placeUrl, quiet, SOURCE, t } from '../lib/fmt';
import { save } from '../lib/save';
import { put } from '../lib/shelf';
import { words } from '../lib/words';
import { COUNTRIES } from '../spots';
import { heading } from './warning';

const w = words({
  ask: ['Your question', 'Votre question'],
  go: ['Ask', 'Demander'],
  priv: [
    'This is not a conversational AI: fixed rules read your question in this browser and send it to nobody. The answers are sentences written in advance and filled with the records of the site; each fact links to its record. Your last 20 questions stay in this browser: erase them in My watch.',
    'Ce n’est pas une IA conversationnelle : des règles fixes lisent votre question dans ce navigateur et ne l’envoient à personne. Les réponses sont des phrases écrites à l’avance et remplies avec les données du site ; chaque fait renvoie à sa fiche. Vos 20 dernières questions restent dans ce navigateur : effacez-les dans Ma veille.',
  ],
  try: ['For example', 'Par exemple'],
  facts: ['Facts', 'Faits'],
  guess: ['Interpretation, to be checked', 'Interprétation, à vérifier'],
  gaps: ['What is not known here', 'Ce qui n’est pas connu ici'],
  next: ['Go further', 'Aller plus loin'],
  trust: ['How solid is it?', 'Est-ce solide ?'],
  hi: [
    'Solid: rests on official notices, published studies or direct counts.',
    'Solide : repose sur des avis officiels, des études publiées ou des comptages directs.',
  ],
  mid: ['Fair: rests in part on the press.', 'Correct : repose en partie sur la presse.'],
  lo: [
    'Fragile: rests in part on what criminal groups claim, which nobody has verified.',
    'Fragile : repose en partie sur ce qu’affirment des groupes criminels, que personne n’a vérifié.',
  ],
  official: ['Official', 'Officiel'],
  sure: ['Confirmed', 'Confirmé'],
  study: ['Study', 'Étude'],
  press: ['Press', 'Presse'],
  claim: ['Claim', 'Revendication'],
  count: ['Count', 'Comptage'],
  copy: ['Copy', 'Copier'],
  copied: ['Copied', 'Copié'],
  file: ['Save as text', 'Enregistrer en texte'],
  data: ['Data of {d}', 'Données du {d}'],
  read: ['Reading the records…', 'Lecture des données…'],
  fail: [
    'The data could not be read. Try again in a moment.',
    'Les données n’ont pas pu être lues. Réessayez dans un instant.',
  ],
  no: ['I did not understand', 'Je n’ai pas compris'],
  no1: [
    'Nothing in this question matches the records of the site. Name a group, a flaw (CVE), a malware, a country, a sector or a subject.',
    'Rien dans cette question ne correspond aux données du site. Nommez un groupe, une faille (CVE), un malware, un pays, un secteur ou un sujet.',
  ],
  ioc: ['An indicator', 'Un indicateur'],
  ioc1: [
    'The indicator laboratory compares it with the lists without sending it anywhere.',
    'Le laboratoire IOC le compare aux listes sans l’envoyer nulle part.',
  ],
  // profiles
  g1: [
    '{n} [victim|victims] claimed in twelve months, {m} of them in thirty days ({p} in the thirty days before).',
    '{n} [victime revendiquée|victimes revendiquées] en douze mois, dont {m} en trente jours ({p} les trente jours précédents).',
  ],
  g2: ['First claim read on {a}, last on {b}.', 'Première revendication lue le {a}, dernière le {b}.'],
  g3: ['Countries most often named: {l}.', 'Pays les plus souvent cités : {l}.'],
  g4: ['Sectors most often named: {l}.', 'Secteurs les plus souvent cités : {l}.'],
  g5: [
    '{n} attack [technique is|techniques are] documented: {l}.',
    '{n} [technique d’attaque est documentée|techniques d’attaque sont documentées] : {l}.',
  ],
  up: [
    'Its claims rise by {p} from one month to the next. That may come from more attacks, or from older attacks published all at once.',
    'Ses revendications augmentent de {p} d’un mois à l’autre. Cela peut venir de plus d’attaques, ou d’attaques plus anciennes publiées d’un coup.',
  ],
  down: [
    'Its claims fall by {p} from one month to the next. A quiet site does not prove that the group has stopped.',
    'Ses revendications baissent de {p} d’un mois à l’autre. Un site silencieux ne prouve pas que le groupe a cessé.',
  ],
  gx: [
    'A claim is written by the group itself: it may be false or inflated. Victims who pay in silence appear nowhere.',
    'Une revendication est écrite par le groupe lui-même : elle peut être fausse ou gonflée. Les victimes qui paient en silence n’apparaissent nulle part.',
  ],
  a1: ['Also known as {l}.', 'Aussi connu sous les noms {l}.'],
  a2: ['Motive given by the studies: {m}.', 'Motivation donnée par les études : {m}.'],
  a3: ['Countries it is said to have targeted: {l}.', 'Pays qu’il aurait visés : {l}.'],
  a4: ['{n} [technique|techniques] documented: {l}.', '{n} [technique documentée|techniques documentées] : {l}.'],
  a5: ['Software documented: {l}.', 'Logiciels documentés : {l}.'],
  a6: ['Flaws documented: {l}.', 'Failles documentées : {l}.'],
  a7: ['{n} documented [campaign|campaigns]: {l}.', '{n} [campagne documentée|campagnes documentées] : {l}.'],
  a8: [
    'Presumed origin: {c}. This is what published studies say; the site proves nothing of it.',
    'Origine présumée : {c}. C’est ce qu’écrivent les études publiées ; le site n’en apporte aucune preuve.',
  ],
  ax: [
    'What a group does today is known only after an investigation, often months later.',
    'Ce qu’un groupe fait aujourd’hui n’est connu qu’après enquête, souvent des mois plus tard.',
  ],
  v1: [
    'Known as exploited: added to the CISA list on {d}.',
    'Connue comme exploitée : ajoutée à la liste de la CISA le {d}.',
  ],
  v1n: ['Not in the CISA list of exploited flaws.', 'Absente de la liste des failles exploitées de la CISA.'],
  v2: [
    'Severity: CVSS {s} out of 10. Severity is not exploitation.',
    'Gravité : CVSS {s} sur 10. La gravité n’est pas l’exploitation.',
  ],
  v3: [
    'Probability of exploitation within thirty days, according to EPSS: {p}.',
    'Probabilité d’exploitation sous trente jours, selon EPSS : {p}.',
  ],
  v4: ['Used by ransomware, according to CISA.', 'Utilisée par des ransomwares, selon la CISA.'],
  v5: ['A patch or a vendor notice is referenced.', 'Un correctif ou un avis de l’éditeur est référencé.'],
  v5n: ['No patch is referenced in the data read.', 'Aucun correctif n’est référencé dans les données lues.'],
  v6: ['A public exploit is known.', 'Un exploit public est connu.'],
  v7: ['Priority {n} out of 4 here: {w}.', 'Priorité {n} sur 4 ici : {w}.'],
  v8: ['Used by {l}, according to studies.', 'Utilisée par {l}, selon des études.'],
  vx: [
    'Nobody publishes how many systems are still exposed.',
    'Personne ne publie combien de systèmes restent exposés.',
  ],
  v0: [
    '{c} is not among the flaws followed here (exploited, or critical and recent). That says nothing about its severity.',
    '{c} n’est pas parmi les failles suivies ici (exploitées, ou critiques et récentes). Cela ne dit rien de sa gravité.',
  ],
  m1: ['Kind: {k}.', 'Type : {k}.'],
  m2: [
    '{n} command [server|servers] seen in the public lists.',
    '{n} [serveur de commande vu|serveurs de commande vus] dans les listes publiques.',
  ],
  m3: ['Used by {n} documented [group|groups].', 'Utilisé par {n} [groupe documenté|groupes documentés].'],
  m4: ['Named in {n} recent [report|reports].', 'Cité dans {n} [rapport récent|rapports récents].'],
  m5: ['Known since {y}.', 'Connu depuis {y}.'],
  mx: [
    'The site stores no sample and gives no download.',
    'Le site ne conserve aucun échantillon et ne propose aucun téléchargement.',
  ],
  t1: [
    '{g} [group|groups], {c} [campaign|campaigns] and {s} [program|programs] are documented as using it.',
    '{g} [groupe|groupes], {c} [campagne|campagnes] et {s} [logiciel|logiciels] sont documentés comme l’utilisant.',
  ],
  t2: ['To limit it: {l}.', 'Pour la limiter : {l}.'],
  t3: ['To detect it: {l}.', 'Pour la détecter : {l}.'],
  k1: ['Period described: {a} to {b}.', 'Période décrite : de {a} à {b}.'],
  o1: ['{o} is named by the group {g} on its site.', '{o} est nommé par le groupe {g} sur son site.'],
  ox: [
    'A name on such a site is a claim, not proof of an attack.',
    'Un nom sur un tel site est une revendication, pas la preuve d’une attaque.',
  ],
  c1: [
    '{n} [organisation|organisations] claimed by ransomware groups in thirty days, {m} in twelve months.',
    '{n} [organisation revendiquée|organisations revendiquées] par des groupes de ransomware en trente jours, {m} en douze mois.',
  ],
  c2: [
    '{n} [incident|incidents] told by the press in thirty days, {m} in twelve months.',
    '{n} [incident raconté|incidents racontés] par la presse en trente jours, {m} en douze mois.',
  ],
  c3: ['Groups that name it most: {l}.', 'Groupes qui le citent le plus : {l}.'],
  c4: [
    '{n} [group is|groups are] said to have targeted it, according to studies.',
    '{n} [groupe l’aurait visé|groupes l’auraient visé], selon des études.',
  ],
  c5: [
    '{n} reported [address is|addresses are] hosted there. A machine hosted somewhere says nothing of who uses it.',
    '{n} [adresse signalée y est hébergée|adresses signalées y sont hébergées]. Une machine hébergée quelque part ne dit rien de qui l’utilise.',
  ],
  c7: [
    '{n} [organisation|organisations] claimed since {y}, all years together.',
    '{n} [organisation revendiquée|organisations revendiquées] depuis {y}, toutes années confondues.',
  ],
  c0: [
    'Few or no records do not mean few attacks: many are never made public.',
    'Peu ou pas de données ne veut pas dire peu d’attaques : beaucoup ne sont jamais rendues publiques.',
  ],
  c6: ['The site never attributes an attack to a country.', 'Le site n’attribue jamais une attaque à un pays.'],
  s1: [
    '{n} [claim|claims] in thirty days ({p} in the thirty days before), {m} in twelve months.',
    '{n} [revendication|revendications] en trente jours ({p} les trente jours précédents), {m} en douze mois.',
  ],
  s2: [
    '{n} [incident|incidents] told by the press in twelve months.',
    '{n} [incident raconté|incidents racontés] par la presse en douze mois.',
  ],
  s3: [
    '{n} [group is|groups are] documented as targeting it: {l}.',
    '{n} [groupe est documenté|groupes sont documentés] comme le visant : {l}.',
  ],
  s4: ['Flaws tied to it, exploited: {l}.', 'Failles qui le concernent, exploitées : {l}.'],
  // lists
  l1: [
    '{n} [victim|victims] claimed over {d} [day|days]{f}.',
    '{n} [victime revendiquée|victimes revendiquées] sur {d} [jour|jours]{f}.',
  ],
  l2: [
    '{n} [incident|incidents] told by the press or confirmed over {d} [day|days]{f}.',
    '{n} [incident raconté par la presse ou confirmé|incidents racontés par la presse ou confirmés] sur {d} [jour|jours]{f}.',
  ],
  l3: [
    '{n} [flaw|flaws] added to the list of exploited flaws over {d} [day|days]{f}.',
    '{n} [faille ajoutée|failles ajoutées] à la liste des failles exploitées sur {d} [jour|jours]{f}.',
  ],
  l4: ['{n} [record|records] over {d} [day|days]{f}.', '{n} [donnée|données] sur {d} [jour|jours]{f}.'],
  l5: ['{n} [article|articles] over {d} [day|days]{f}.', '{n} [article|articles] sur {d} [jour|jours]{f}.'],
  l6: ['{n} phishing domains are reported and active.', '{n} domaines de phishing sont signalés et actifs.'],
  l7: [
    '{n} command [server is|servers are] in the public lists.',
    '{n} [serveur de commande figure|serveurs de commande figurent] dans les listes publiques.',
  ],
  l8: ['Most frequent tools: {l}.', 'Outils les plus fréquents : {l}.'],
  l9: [
    '{n} [flaw was|flaws were] exploited on the day of publication or before, {m} of them since 1 January.',
    '{n} [faille a été exploitée|failles ont été exploitées] le jour de la publication ou avant, dont {m} depuis le 1er janvier.',
  ],
  last: ['The latest', 'Les plus récents'],
  f: [', {x}', ', {x}'],
  cut: [
    'Records are detailed for {n} days only; longer periods are given as totals.',
    'Les données ne sont détaillées que sur {n} jours ; les périodes plus longues sont données en totaux.',
  ],
  mix: [
    'Claims and incidents are counted apart: they are not the same thing.',
    'Revendications et incidents sont comptés à part : ce n’est pas la même chose.',
  ],
  all: ['See them all', 'Tout voir'],
  // rankings
  r1: ['Groups with the most claims, {d} [day|days]', 'Groupes comptant le plus de revendications, {d} [jour|jours]'],
  r2: [
    'Countries most often named in claims, {d} [day|days]',
    'Pays les plus cités dans les revendications, {d} [jour|jours]',
  ],
  r3: [
    'Sectors most often named in claims, {d} [day|days]',
    'Secteurs les plus cités dans les revendications, {d} [jour|jours]',
  ],
  r4: [
    'Vendors with the most exploited flaws, {d} [day|days]',
    'Éditeurs comptant le plus de failles exploitées, {d} [jour|jours]',
  ],
  r5: ['Techniques used by the most documented groups', 'Techniques utilisées par le plus de groupes documentés'],
  rk: ['{i}. {x}: {n}', '{i}. {x} : {n}'],
  rx: [
    'Large countries and those whose companies are well known come first: this is not a measure of weakness.',
    'Les grands pays et ceux dont les entreprises sont connues arrivent en tête : ce n’est pas une mesure de faiblesse.',
  ],
  // patch
  p0: ['What to patch first', 'Que corriger en premier'],
  p1: ['{c}, {p}: {w}.', '{c}, {p} : {w}.'],
  p2: ['{n} flaws are in the first priority today.', '{n} failles sont en première priorité aujourd’hui.'],
  p3: [
    'The order depends on your own equipment: tell what you run on the page of flaws, the ranking follows.',
    'L’ordre dépend de votre parc : indiquez ce que vous utilisez sur la page des failles, le classement suit.',
  ],
  // defend
  d0: ['How to limit {x}', 'Comment limiter {x}'],
  d1: [
    '{m} ({id}) limits {n} of the {t} [technique|techniques] documented.',
    '{m} ({id}) limite {n} des {t} [technique documentée|techniques documentées].',
  ],
  dph: ['phishing', 'le phishing'],
  dra: ['ransomware', 'les ransomwares'],
  dle: ['data theft', 'les vols de données'],
  dc2: ['command servers', 'les serveurs de commande'],
  dsu: ['supply chain attacks', 'les attaques par la chaîne d’approvisionnement'],
  dfl: ['the exploitation of flaws', 'l’exploitation des failles'],
  dot: ['attacks on industrial systems', 'les attaques contre les systèmes industriels'],
  see: ['See', 'Voir'],
  dx: [
    'These are the general measures of MITRE. They do not replace a review of your own network.',
    'Ce sont les mesures générales de MITRE. Elles ne remplacent pas un examen de votre propre réseau.',
  ],
  dn: [
    'No technique is documented: no measure can be drawn from it.',
    'Aucune technique n’est documentée : aucune mesure ne peut en être tirée.',
  ],
  // brief
  b0: ['The situation, {d}', 'La situation, {d}'],
  b1: [
    '{n} [victim|victims] claimed by ransomware in seven days ({p} the week before).',
    '{n} [victime revendiquée|victimes revendiquées] par des ransomwares en sept jours ({p} la semaine précédente).',
  ],
  b1d: [
    '{n} [victim|victims] claimed by ransomware in twenty-four hours.',
    '{n} [victime revendiquée|victimes revendiquées] par des ransomwares en vingt-quatre heures.',
  ],
  b2: [
    '{n} [incident|incidents] told by the press in seven days, {m} confirmed by the organisation in thirty days.',
    '{n} [incident raconté|incidents racontés] par la presse en sept jours, {m} [confirmé|confirmés] par l’organisation en trente jours.',
  ],
  b3: [
    '{n} [flaw|flaws] joined the list of exploited flaws in seven days ({p} the week before).',
    '{n} [faille a rejoint|failles ont rejoint] la liste des failles exploitées en sept jours ({p} la semaine précédente).',
  ],
  b4: [
    '{n} malicious [package|packages] reported in seven days.',
    '{n} [paquet malveillant signalé|paquets malveillants signalés] en sept jours.',
  ],
  b5: ['Most active over thirty days: {l}.', 'Les plus actifs sur trente jours : {l}.'],
  b6: ['Alert: {x}', 'Alerte : {x}'],
  b7: ['To patch first: {l}.', 'À corriger d’abord : {l}.'],
  bx: [
    'The site sees only what is made public: no country has complete statistics on cyberattacks.',
    'Le site ne voit que ce qui est rendu public : aucun pays ne dispose de statistiques complètes sur les cyberattaques.',
  ],
  // compare
  x0: ['{a} and {b} compared', '{a} et {b} comparés'],
  xc: ['In common: {l}.', 'En commun : {l}.'],
  xn: ['Nothing in common is documented.', 'Aucun point commun n’est documenté.'],
  xg: [
    'Shared techniques do not mean a link: most groups use the same ones.',
    'Des techniques communes ne prouvent pas un lien : la plupart des groupes utilisent les mêmes.',
  ],
  xk: [
    'They are of different kinds: each is described on its own.',
    'Ils sont de nature différente : chacun est décrit séparément.',
  ],
  n30: ['Claims, 30 days', 'Revendications, 30 jours'],
  n365: ['Claims, 12 months', 'Revendications, 12 mois'],
  since: ['First seen', 'Vu depuis'],
  lands: ['Countries', 'Pays'],
  secs: ['Sectors', 'Secteurs'],
  nt: ['Techniques', 'Techniques'],
  ns: ['Software', 'Logiciels'],
  origin: ['Presumed origin', 'Origine présumée'],
  motive: ['Motive', 'Motivation'],
  presse: ['Press, 12 months', 'Presse, 12 mois'],
  kev: ['Exploited', 'Exploitée'],
  sev: ['CVSS', 'CVSS'],
  epss: ['EPSS', 'EPSS'],
  prio: ['Priority', 'Priorité'],
  yes: ['yes', 'oui'],
  nope: ['no', 'non'],
  kind: ['Kind', 'Type'],
  servers: ['Servers', 'Serveurs'],
  h0: ['{x}, month by month', '{x}, mois par mois'],
  hm: ['Highest in {m}: {n}.', 'Maximum en {m} : {n}.'],
  // next questions
  q1: [
    'Which ransomware groups are most active this month?',
    'Quels groupes de ransomware sont les plus actifs ce mois-ci ?',
  ],
  q2: ['What should be patched first?', 'Que faut-il corriger en premier ?'],
  q3: ['Sum up the situation today', 'Résume la situation du jour'],
  q4: ['What is known about attacks in Algeria?', 'Que sait-on des attaques en Algérie ?'],
  q5: ['Compare APT28 and Lazarus Group', 'Compare APT28 et Lazarus Group'],
  q6: ['Which sectors are hit the most?', 'Quels secteurs sont les plus touchés ?'],
  q7: ['How to limit phishing?', 'Comment limiter le phishing ?'],
  q8: ['Attacks on hospitals this month', 'Attaques contre les hôpitaux ce mois-ci'],
  qt: ['Timeline of {x}', 'Chronologie de {x}'],
  qd: ['How to defend against {x}?', 'Comment se protéger de {x} ?'],
  qc: ['Ransomware: {x}, 30 days', 'Ransomwares : {x}, 30 jours'],
});
type By = 'official' | 'sure' | 'study' | 'press' | 'claim' | 'count';
interface Fact {
  by: By;
  s: string;
  /** English text of a source, shown as it is. */
  en?: 1;
  to?: [label: string, href: string];
  /** One line of a ranking: drawn as a bar, said in full in the copied text. */
  rank?: [name: string, n: number];
}
interface Answer {
  title: string;
  /** Neither a fact nor a doubt: where to go. */
  lead?: [string, string, string];
  facts: Fact[];
  guess?: string[];
  gaps?: string[];
  chart?: { title: string; x: string[]; y: number[]; color: string };
  table?: { head: string[]; rows: (string | number)[][] };
  next?: string[];
}
const DAY = 864e5,
  DEEP = 45,
  SUBJ: Partial<Record<Subject, Ev['type'][]>> = {
    ransom: ['ransom'],
    leak: ['ransom'],
    flaw: ['kev'],
    supply: ['pkg'],
    ot: ['ot'],
    apt: ['apt', 'report'],
    malware: ['malware'],
    incident: ['incident', 'ransom'],
  },
  url = (m: Parameters<typeof path>[1], more = '') => `${path(lang, m)}${more}`,
  few = (l: (string | number)[], n = 6) => l.slice(0, n).join(', ') + (l.length > n ? '…' : ''),
  proof = (e: Ev): By =>
    e.status === 'claimed'
      ? 'claim'
      : ['pkg', 'report', 'apt', 'malware', 'c2'].includes(e.type)
        ? 'study'
        : e.status === 'reported' || e.status === 'unverified' || e.status === 'disputed'
          ? 'press'
          : e.status === 'official' || e.status === 'confirmed'
            ? 'official'
            : 'study';
const vulns = () => load<{ at: string; vulns: Vuln[] }>('vulns.json').then((x) => x.vulns),
  sum = () => load<Summary>('summary.json'),
  ransom = () => load<Ransom>('ransomware.json'),
  actors = () => load<Knowledge>('actors.json'),
  matrix = () => load<Matrix>('attack.json'),
  events = () => load<{ events: Ev[] }>('events.json').then((x) => x.events);
/** All the claims of the months a period touches. */
async function claims(days: number) {
  const since = new Date(moment() - days * DAY).toISOString(),
    R = await ransom(),
    files = await Promise.all(
      R.months
        .filter((m) => m >= since.slice(0, 7))
        .map((m) => load<{ rows: Claim[] }>(`victims/${m}.json`).catch(() => ({ rows: [] as Claim[] }))),
    );
  return files.flatMap((f) => f.rows).filter((c) => c[1] > since);
}
const tally = (l: (string | null | undefined)[], n = 10) => {
  const m = new Map<string, number>();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
};

// ── one thing ──
async function group(g: Group): Promise<Answer> {
  const name = groupName(g.g),
    A = await matrix(),
    tech = new Map(A.ent.tech.map((x) => [x[0], x[1]])),
    R = await ransom(),
    to: Fact['to'] = [name, url('ransomware', `#${encodeURIComponent(g.g)}`)],
    move = g.p30 > 4 ? g.n30 / g.p30 - 1 : 0;
  return {
    title: name,
    facts: [
      ...(g.what ? [{ by: 'study', s: g.what, en: 1, to } as Fact] : []),
      { by: 'claim', s: w('g1', { n: num(g.n), m: num(g.n30), p: num(g.p30) }), to },
      { by: 'claim', s: w('g2', { a: day(g.first), b: day(g.last) }) },
      ...(g.cc.length
        ? [{ by: 'claim', s: w('g3', { l: few(g.cc.map(([c, n]) => `${place(c)} (${num(n)})`)) }) } as Fact]
        : []),
      ...(g.sec.length
        ? [{ by: 'claim', s: w('g4', { l: few(g.sec.map(([c, n]) => `${sector(lang, c)} (${num(n)})`)) }) } as Fact]
        : []),
      ...(g.ttp?.length
        ? [{ by: 'study', s: w('g5', { n: num(g.ttp.length), l: few(g.ttp.map((x) => tech.get(x) ?? x)) }) } as Fact]
        : []),
    ],
    guess: Math.abs(move) > 0.2 ? [w(move > 0 ? 'up' : 'down', { p: pct(Math.abs(move)) })] : [],
    gaps: [w('gx')],
    chart: { title: w('h0', { x: name }), x: R.months, y: g.m, color: HUE.ransom },
    next: [w('qd', { x: name }), w('q1')],
  };
}
async function actor(a: Actor): Promise<Answer> {
  const [A, C] = await Promise.all([matrix(), load<Campaigns>('campaigns.json')]),
    tech = new Map(A.ent.tech.map((x) => [x[0], x])),
    soft = new Map(A.soft.map((x) => [x[0], x[1]])),
    camp = C.camps.filter((c) => c.g.includes(a.id)),
    to: Fact['to'] = [a.name, url('actors', `#${a.id}`)],
    facts: Fact[] = [];
  if (a.what) facts.push({ by: 'study', s: a.what, en: 1, to });
  if (a.alias.length) facts.push({ by: 'study', s: w('a1', { l: few(a.alias, 8) }), to });
  if (a.mot) facts.push({ by: 'study', s: w('a2', { m: t(`a_mot_${a.mot[0]}` as Key).toLocaleLowerCase(lang) }) });
  if (a.to.length) facts.push({ by: 'study', s: w('a3', { l: few(a.to.map(place), 10) }) });
  if (a.t.length)
    facts.push({
      by: 'study',
      s: w('a4', {
        n: num(a.t.length),
        l: few(
          [...a.t].sort((x, y) => (tech.get(y)?.[4] ?? 0) - (tech.get(x)?.[4] ?? 0)).map((x) => tech.get(x)?.[1] ?? x),
        ),
      }),
      to: ['MITRE ATT&CK', url('matrix', `?g=g:${a.id}`)],
    });
  if (a.s.length)
    facts.push({
      by: 'study',
      s: w('a5', {
        l: few(
          a.s.map((x) => soft.get(x) ?? x),
          10,
        ),
      }),
    });
  if (a.v?.length) facts.push({ by: 'study', s: w('a6', { l: few(a.v, 8) }) });
  if (camp.length)
    facts.push({
      by: 'study',
      s: w('a7', { n: num(camp.length), l: few(camp.map((c) => c.name)) }),
      to: [t('campaigns'), url('campaigns')],
    });
  return {
    title: a.name,
    facts,
    guess: a.from ? [w('a8', { c: place(a.from) })] : [],
    gaps: [w('ax')],
    next: [w('qd', { x: a.name }), w('q5')],
  };
}
async function flaw(c: string): Promise<Answer> {
  const [V, K] = await Promise.all([vulns(), actors()]),
    v = V.find((x) => x.c === c);
  if (!v) return { title: c, facts: [], gaps: [w('v0', { c })], next: [w('q2')] };
  const who = K.actors.filter((a) => a.v?.includes(c)).map((a) => a.name),
    to: Fact['to'] = [c, url('vulns', `#${c}`)];
  return {
    title: `${c} · ${product(v)}`,
    facts: [
      { by: 'official', s: v.w, en: 1, to },
      { by: 'official', s: v.k && v.a ? w('v1', { d: day(v.a) }) : w('v1n') },
      ...(v.s !== null ? [{ by: 'official', s: w('v2', { s: v.s.toFixed(1) }) } as Fact] : []),
      ...(v.e !== null ? [{ by: 'count', s: w('v3', { p: pct(v.e, 1) }) } as Fact] : []),
      ...(v.r ? [{ by: 'official', s: w('v4') } as Fact] : []),
      { by: 'official', s: w(v.fx ? 'v5' : 'v5n') },
      ...(v.x ? [{ by: 'study', s: w('v6') } as Fact] : []),
      ...(who.length ? [{ by: 'study', s: w('v8', { l: few(who) }) } as Fact] : []),
      { by: 'count', s: w('v7', { n: v.pr, w: why(v) || '–' }) },
    ],
    gaps: [w('vx')],
    next: [w('q2')],
  };
}
const kindOf = (k: string) => t(`mk_${k || 'none'}` as Key);
async function malware(name: string): Promise<Answer> {
  const M = await load<{ rows: Mal[] }>('malware.json'),
    m = M.rows.find((x) => x[0] === name)!,
    to: Fact['to'] = [m[0], url('malware', `#${encodeURIComponent(m[0])}`)];
  return {
    title: m[0],
    facts: [
      { by: 'study', s: w('m1', { k: kindOf(m[1]).toLocaleLowerCase(lang) }), to },
      ...(m[2].length ? [{ by: 'study', s: w('a1', { l: few(m[2], 8) }) } as Fact] : []),
      ...(m[4] ? [{ by: 'study', s: w('m5', { y: m[4] }) } as Fact] : []),
      ...(m[5] ? [{ by: 'count', s: w('m2', { n: num(m[5]) }) } as Fact] : []),
      ...(m[8] ? [{ by: 'study', s: w('m3', { n: num(m[8]) }) } as Fact] : []),
      ...(m[7] ? [{ by: 'study', s: w('m4', { n: num(m[7]) }) } as Fact] : []),
    ],
    gaps: [w('mx')],
    next: [w('qd', { x: m[0] })],
  };
}
async function technique(id: string): Promise<Answer> {
  const [A, D] = await Promise.all([matrix(), load<Defend>('defend.json')]),
    x = [...A.ent.tech, ...A.mob.tech, ...A.ics.tech].find((y) => y[0] === id);
  if (!x) return { title: id, facts: [], gaps: [w('no1')] };
  const cure = new Map(D.cure.map((c) => [c[0], c[1]])),
    by = D.by[id] ?? { m: [], d: [] };
  return {
    title: `${x[0]} · ${x[1]}`,
    facts: [
      { by: 'study', s: x[3], en: 1, to: [x[0], url('matrix', `#${x[0]}`)] },
      { by: 'study', s: w('t1', { g: num(x[4]), c: num(x[5]), s: num(x[6]) }) },
      ...(by.m.length
        ? [
            {
              by: 'study',
              s: w('t2', {
                l: few(
                  by.m.map(([m]) => cure.get(m) ?? m),
                  10,
                ),
              }),
            } as Fact,
          ]
        : []),
      ...(by.d.length ? [{ by: 'study', s: w('t3', { l: few(by.d.map((d) => d[1])) }) } as Fact] : []),
    ],
    gaps: [w('dx')],
  };
}
async function campaign(id: string): Promise<Answer> {
  const [C, K] = await Promise.all([load<Campaigns>('campaigns.json'), actors()]),
    c = C.camps.find((x) => x.id === id)!,
    who = K.actors.filter((a) => c.g.includes(a.id)).map((a) => a.name);
  return {
    title: c.name,
    facts: [
      { by: 'study', s: c.what, en: 1, to: [c.name, url('campaigns', `#${c.id}`)] },
      ...(c.from
        ? [{ by: 'study', s: w('k1', { a: month(c.from, true), b: month(c.to ?? c.from, true) }) } as Fact]
        : []),
      ...(who.length ? [{ by: 'study', s: w('v8', { l: few(who) }) } as Fact] : []),
      ...(c.v?.length ? [{ by: 'study', s: w('a6', { l: few(c.v, 8) }) } as Fact] : []),
    ],
    gaps: [w('ax')],
  };
}
async function land(cc: string): Promise<Answer> {
  const [S, P, E, R] = await Promise.all([
      sum(),
      load<{ places: Record<string, { g?: [string, number][] }> }>('places.json').catch(() => null),
      events(),
      ransom(),
    ]),
    ever = R.files?.length ? R.ccAll?.find(([c]) => c === cc)?.[1] : undefined,
    x = S.countries[cc] ?? {},
    name = place(cc),
    to: Fact['to'] = [name, placeUrl(cc)],
    g = P?.places[cc]?.g ?? [],
    late = E.filter((e) => e.cc === cc && e.loc !== 'host' && e.type !== 'c2').slice(0, 5);
  return {
    title: name,
    facts: [
      ...(quiet(cc) ? [] : [{ by: 'claim', s: w('c1', { n: num(x.rw30 ?? 0), m: num(x.rw365 ?? 0) }), to } as Fact]),
      ...(ever ? [{ by: 'claim', s: w('c7', { n: num(ever), y: R.files![0] }) } as Fact] : []),
      ...(quiet(cc) ? [] : [{ by: 'press', s: w('c2', { n: num(x.inc30 ?? 0), m: num(x.inc365 ?? 0) }), to } as Fact]),
      ...(g.length
        ? [{ by: 'claim', s: w('c3', { l: few(g.map(([k, n]) => `${groupName(k)} (${num(n)})`)) }) } as Fact]
        : []),
      ...(x.apt ? [{ by: 'study', s: w('c4', { n: num(x.apt) }) } as Fact] : []),
      ...(x.a ? [{ by: 'count', s: w('c5', { n: num(x.a) }) } as Fact] : []),
      ...late.map(line),
    ],
    gaps: quiet(cc) ? [t('q_note'), w('c6')] : [w('c0'), w('c6')],
    next: [w('qc', { x: name }), w('q3')],
  };
}
async function trade(key: string, claim: string): Promise<Answer> {
  const name = sector(lang, claim),
    F = (await load<Sectors>('sectors.json')).fields[key],
    R = await ransom();
  if (!F) {
    const at = (l: [string, number][]) => l.find(([s]) => s === claim)?.[1] ?? 0,
      T = await load<Trends>('trends.json'),
      m = T.sec.find(([s]) => s === claim)?.[1];
    return {
      title: name,
      facts: [
        {
          by: 'claim',
          s: w('s1', { n: num(at(R.sec30)), p: m ? num(m.at(-2) ?? 0) : '–', m: num(at(R.sec365)) }),
          to: [t('sectors'), url('sectors')],
        },
      ],
      gaps: [w('gx')],
      chart: m && { title: w('h0', { x: name }), x: T.months, y: m, color: HUE.ransom },
    };
  }
  const D = await load<Sectors>('sectors.json');
  return {
    title: name,
    facts: [
      {
        by: 'claim',
        s: w('s1', { n: num(F.n30), p: num(F.p30), m: num(F.n365) }),
        to: [name, url('sectors', `#${key}`)],
      },
      { by: 'press', s: w('s2', { n: num(F.inc) }) },
      { by: 'claim', s: w('g3', { l: few(F.cc.map(([c, n]) => `${place(c)} (${num(n)})`)) }) },
      { by: 'claim', s: w('c3', { l: few(F.g.map(([g, n]) => `${groupName(g)} (${num(n)})`)) }) },
      ...(F.actors.length
        ? [{ by: 'study', s: w('s3', { n: num(F.actors.length), l: few(F.actors.map((a) => a[1])) }) } as Fact]
        : []),
      ...(F.vulns.length
        ? [
            {
              by: 'official',
              s: w('s4', {
                l: few(
                  F.vulns.map((v) => `${v[0]} (${v[1]})`),
                  4,
                ),
              }),
            } as Fact,
          ]
        : []),
      ...F.press.slice(0, 4).map((p) => ({ by: 'press', s: `${day(p[0])} · ${p[1]}`, en: 1, to: ['→', p[2]] }) as Fact),
    ],
    gaps: [w('gx')],
    chart: { title: w('h0', { x: name }), x: D.months, y: F.by, color: HUE.ransom },
    next: [w('q6'), w('q8')],
  };
}
const line = (e: Ev): Fact => ({
  by: proof(e),
  s: `${day(e.pub)} · ${headline(e)}`,
  en: e.type === 'ransom' ? undefined : 1,
  to: e.url ? [SOURCE[e.src] ?? '→', e.url] : undefined,
});
async function one(x: Thing): Promise<Answer> {
  switch (x.k) {
    case 'g':
      return group((await ransom()).groups.find((g) => g.g === x.v)!);
    case 'a':
      return actor((await actors()).actors.find((a) => a.id === x.v)!);
    case 'v':
      return flaw(x.v);
    case 'm':
      return malware(x.v);
    case 't':
      return technique(x.v);
    case 'k':
      return campaign(x.v);
    case 'cc':
      return land(x.v);
    case 'sec':
      return trade(x.v, x.n);
    case 'o': {
      const r = rows.find((y) => y[0] === 'o' && y[1] === x.v)!;
      return {
        title: r[2],
        facts: [
          {
            by: 'claim',
            s: w('o1', { o: r[2], g: groupName(String(r[3])) }),
            to: [t('ransomware'), url('ransomware', `?p=60&q=${encodeURIComponent(r[2])}`)],
          },
        ],
        gaps: [w('ox')],
      };
    }
    default:
      return listing({ act: 'tell', on: 'incident', things: [x], days: 30, by: null, rest: [] });
  }
}

// ── several ──
async function versus(a: Asked): Promise<Answer> {
  const [x, y] = a.things,
    same = x.k === y.k,
    title = w('x0', { a: label(x), b: label(y) });
  if (same && x.k === 'a') {
    const K = await actors(),
      A = await matrix(),
      tech = new Map(A.ent.tech.map((z) => [z[0], z[1]])),
      soft = new Map(A.soft.map((z) => [z[0], z[1]])),
      p = [x, y].map((z) => K.actors.find((q) => q.id === z.v)!),
      both = p[0].t.filter((z) => p[1].t.includes(z)),
      tools = p[0].s.filter((z) => p[1].s.includes(z)),
      cc = p[0].to.filter((z) => p[1].to.includes(z)),
      r = (k: string, f: (q: Actor) => string | number) => [k, f(p[0]), f(p[1])];
    return {
      title,
      table: {
        head: ['', p[0].name, p[1].name],
        rows: [
          r(w('origin'), (q) => (q.from ? place(q.from) : '–')),
          r(w('motive'), (q) => (q.mot ? t(`a_mot_${q.mot[0]}` as Key) : '–')),
          r(w('nt'), (q) => num(q.t.length)),
          r(w('ns'), (q) => num(q.s.length)),
          r('CVE', (q) => num(q.v?.length ?? 0)),
          r(w('lands'), (q) => num(q.to.length)),
        ],
      },
      facts: [
        ...(both.length
          ? [
              {
                by: 'study',
                s: `${w('nt')} (${num(both.length)}). ${w('xc', {
                  l: few(
                    both.map((z) => tech.get(z) ?? z),
                    8,
                  ),
                })}`,
                to: ['MITRE ATT&CK', url('matrix', `?g=g:${x.v}&vs=g:${y.v}`)],
              } as Fact,
            ]
          : []),
        ...(tools.length
          ? [
              {
                by: 'study',
                s: `${w('ns')} (${num(tools.length)}). ${w('xc', {
                  l: few(
                    tools.map((z) => soft.get(z) ?? z),
                    8,
                  ),
                })}`,
              } as Fact,
            ]
          : []),
        ...(cc.length
          ? [{ by: 'study', s: `${w('lands')} (${num(cc.length)}). ${w('xc', { l: few(cc.map(place), 8) })}` } as Fact]
          : []),
        ...(both.length + tools.length + cc.length ? [] : [{ by: 'study', s: w('xn') } as Fact]),
      ],
      guess: [w('xg')],
      gaps: [w('ax')],
    };
  }
  if (same && x.k === 'g') {
    const R = await ransom(),
      p = [x, y].map((z) => R.groups.find((q) => q.g === z.v)!),
      r = (k: string, f: (q: Group) => string | number) => [k, f(p[0]), f(p[1])],
      cc = p[0].cc.filter(([c]) => p[1].cc.some(([d]) => d === c)).map(([c]) => place(c));
    return {
      title,
      table: {
        head: ['', groupName(p[0].g), groupName(p[1].g)],
        rows: [
          r(w('n30'), (q) => num(q.n30)),
          r(w('n365'), (q) => num(q.n)),
          r(w('since'), (q) => day(q.first)),
          r(w('lands'), (q) =>
            few(
              q.cc.map(([c]) => place(c)),
              3,
            ),
          ),
          r(w('secs'), (q) =>
            few(
              q.sec.map(([c]) => sector(lang, c)),
              3,
            ),
          ),
        ],
      },
      facts: [
        {
          by: 'claim',
          s: cc.length ? `${w('lands')}. ${w('xc', { l: few(cc) })}` : w('xn'),
          to: [t('ransomware'), url('ransomware')],
        },
      ],
      gaps: [w('gx')],
    };
  }
  if (same && x.k === 'cc') {
    const S = await sum(),
      p = [x, y].map((z) => S.countries[z.v] ?? {}),
      r = (k: string, f: 'rw30' | 'rw365' | 'inc365') => [
        k,
        ...p.map((q, i) => (quiet([x, y][i].v) ? '–' : num(q[f] ?? 0))),
      ];
    return {
      title,
      table: {
        head: ['', label(x), label(y)],
        rows: [r(w('n30'), 'rw30'), r(w('n365'), 'rw365'), r(w('presse'), 'inc365')],
      },
      facts: [x, y].map(
        (z, i) =>
          ({
            by: 'claim',
            s: quiet(z.v)
              ? `${label(z)} : ${t('q_note')}`
              : `${label(z)} : ${w('c1', { n: num(p[i].rw30 ?? 0), m: num(p[i].rw365 ?? 0) })}`,
            to: [label(z), placeUrl(z.v)],
          }) as Fact,
      ),
      gaps: [w('mix'), w('rx'), w('c0')],
    };
  }
  if (same && x.k === 'v') {
    const V = await vulns(),
      p = [x, y].map((z) => V.find((q) => q.c === z.v)),
      r = (k: string, f: (q: Vuln) => string | number) => [k, ...p.map((q) => (q ? f(q) : '–'))];
    return {
      title,
      table: {
        head: ['', x.v, y.v],
        rows: [
          r(t('su_part'), product),
          r(w('kev'), (q) => (q.k ? (q.a ? day(q.a) : w('yes')) : w('nope'))),
          r(w('sev'), (q) => q.s?.toFixed(1) ?? '–'),
          r(w('epss'), (q) => (q.e === null ? '–' : pct(q.e, 1))),
          r(w('prio'), (q) => `P${q.pr}`),
        ],
      },
      facts: p
        .filter((q) => !!q)
        .map((q) => ({ by: 'official', s: `${q.c} : ${q.w}`, en: 1, to: [q.c, url('vulns', `#${q.c}`)] }) as Fact),
      gaps: [w('vx')],
    };
  }
  const [p, q] = await Promise.all([one(x), one(y)]);
  return {
    title,
    facts: [
      ...p.facts.slice(0, 5).map((f) => ({ ...f, s: `${p.title} · ${f.s}` })),
      ...q.facts.slice(0, 5).map((f) => ({ ...f, s: `${q.title} · ${f.s}` })),
    ],
    guess: same ? [] : [w('xk')],
    gaps: [...new Set([...(p.gaps ?? []), ...(q.gaps ?? [])])],
  };
}
/** The page of each subject. */
const PAGE = {
  ransom: 'ransomware',
  leak: 'leaks',
  flaw: 'vulns',
  zero: 'zeroday',
  phish: 'phishing',
  c2: 'servers',
  supply: 'supply',
  ot: 'ot',
  apt: 'actors',
  malware: 'malware',
  news: 'news',
  incident: 'incidents',
} as const satisfies Record<Subject, string>;
const label = (x: Thing) =>
  x.k === 'cc'
    ? place(x.v)
    : x.k === 'g'
      ? groupName(x.v)
      : x.k === 'sec'
        ? sector(lang, x.n)
        : x.k === 'zone'
          ? t(x.v === 'maghreb' ? 'af_mg' : (`se_${x.v}` as Key))
          : x.n;

async function within(a: Asked) {
  const D = a.things.some((x) => x.k === 'zone') ? await load<Sectors>('sectors.json') : null,
    cc = new Set(a.things.flatMap((x) => (x.k === 'cc' ? [x.v] : x.k === 'zone' ? D!.zones[x.v] : []))),
    sec = new Set(a.things.filter((x) => x.k === 'sec').map((x) => x.n)),
    g = new Set(a.things.filter((x) => x.k === 'g').map((x) => x.v)),
    names = a.things.filter((x) => ['cc', 'sec', 'zone', 'g'].includes(x.k)).map(label);
  return {
    fits: (c: string | null | undefined, s: string | null | undefined, k?: string) =>
      (!cc.size || (!!c && cc.has(c))) && (!sec.size || (!!s && sec.has(s))) && (!g.size || (!!k && g.has(k))),
    cc,
    f: names.length ? w('f', { x: names.join(', ') }) : '',
  };
}
async function listing(a: Asked): Promise<Answer> {
  const days = a.days ?? 30,
    { fits, cc, f } = await within(a),
    on = a.on ?? 'incident',
    since = (n: number) => new Date(moment() - n * DAY).toISOString(),
    title = `${t(on === 'c2' ? 'l_c2' : PAGE[on])}${f}`;
  if (on === 'zero' || on === 'flaw') {
    const V = (await vulns()).filter((v) => v.k && v.a && pickVendor(a.rest, v)),
      vendor = vendorIn(a.rest),
      l = V.filter((v) => v.a! >= since(days).slice(0, 10)).sort((x, y) => (x.a! < y.a! ? 1 : -1)),
      z = V.filter((v) => v.pub && v.a!.slice(0, 10) <= v.pub.slice(0, 10)),
      tag = vendor ? w('f', { x: vendor }) : '',
      show = [...(on === 'zero' ? z : V)].sort((x, y) => (x.a! < y.a! ? 1 : -1));
    return {
      title: `${t(on === 'zero' ? 'zeroday' : 'vulns')}${tag}`,
      facts: [
        {
          by: 'official',
          s: w('l3', { n: num(l.length), d: days, f: tag }),
          to: [t(on === 'zero' ? 'zeroday' : 'vulns'), url(on === 'zero' ? 'zeroday' : 'vulns')],
        },
        {
          by: 'count',
          s: w('l9', { n: num(z.length), m: num(z.filter((v) => v.pub! >= `${new Date().getUTCFullYear()}`).length) }),
        },
        ...show.slice(0, 8).map(
          (v) =>
            ({
              by: 'official',
              s: `${day(v.a!)} · ${v.c} · ${product(v)}`,
              to: [v.c, url('vulns', `#${v.c}`)],
            }) as Fact,
        ),
      ],
      gaps: [w('vx'), ...(cc.size ? [w('c0')] : [])],
      next: [w('q2')],
    };
  }
  if (on === 'news' || on === 'phish') {
    const [N, L] = await Promise.all([
        load<{ items: News[] }>('news.json'),
        on === 'phish' ? load<{ total: number }>('lures.json').catch(() => null) : null,
      ]),
      l = N.items.filter(
        (n) => !n.off && n.at > since(days) && fits(n.cc, null) && (on === 'news' || n.cat.includes('phishing')),
      );
    return {
      title,
      facts: [
        ...(L ? [{ by: 'count', s: w('l6', { n: num(L.total) }), to: [t('phishing'), url('phishing')] } as Fact] : []),
        { by: 'press', s: w('l5', { n: num(l.length), d: days, f }), to: [t('news'), url('news')] },
        ...l.slice(0, 8).map(
          (n) =>
            ({
              by: 'press',
              s: `${day(n.at)} · ${n.title}`,
              en: n.lang === 'en' ? 1 : undefined,
              to: [SOURCE[n.src] ?? '→', n.url],
            }) as Fact,
        ),
      ],
      gaps: [w('bx')],
      next: on === 'phish' ? [w('q7')] : [w('q3')],
    };
  }
  if (on === 'c2') {
    const I = await load<Infra>('infra.json'),
      l = I.c2.filter((c) => fits(c.cc, null));
    return {
      title,
      facts: [
        { by: 'count', s: w('l7', { n: num(l.length) }), to: [t('servers'), url('servers')] },
        ...(l.length
          ? [
              {
                by: 'count',
                s: w('l8', {
                  l: few(
                    tally(l.map((c) => c.tool)).map(([k, n]) => `${k} (${num(n)})`),
                    8,
                  ),
                }),
              } as Fact,
            ]
          : []),
      ],
      gaps: [w('c5', { n: num(l.length) }), w('c6')],
    };
  }
  const E = await events(),
    types = SUBJ[on] ?? ['incident'],
    short = Math.min(days, DEEP),
    all = E.filter(
      (e) => types.includes(e.type) && e.pub > since(short) && e.loc !== 'host' && fits(e.cc, e.sector, e.g),
    ),
    facts: Fact[] = [];
  if (types.includes('ransom')) {
    const n =
      days > DEEP
        ? (await claims(days)).filter((c) => fits(c[6], c[7], c[3])).length
        : all.filter((e) => e.type === 'ransom').length;
    facts.push({
      by: 'claim',
      s: w('l1', { n: num(n), d: days, f }),
      to: [t('ransomware'), url('ransomware')],
    });
  }
  if (types.includes('incident'))
    facts.push({
      by: 'press',
      s: w('l2', { n: num(all.filter((e) => e.type === 'incident').length), d: short, f }),
      to: [t('incidents'), url('incidents')],
    });
  if (!facts.length) {
    // The list of events only holds the latest packages: they are counted in their own file.
    const pk =
      types[0] === 'pkg' ? (await load<Supply>('supply.json')).pk.filter((p) => p[3] > since(short)).length : 0;
    facts.push({
      by: types[0] === 'ot' ? 'official' : 'study',
      s: w('l4', { n: num(types[0] === 'pkg' ? pk : all.length), d: short, f }),
      to: [title, url(PAGE[on])],
    });
  }
  // Incidents first: a claim is weaker evidence than an article.
  const show = [
    ...all.filter((e) => e.type !== 'ransom').slice(0, 6),
    ...all.filter((e) => e.type === 'ransom').slice(0, 6),
  ].slice(0, 9);
  return {
    title,
    facts: [...facts, ...show.map(line)],
    guess: types.length > 1 && on === 'incident' ? [w('mix')] : [],
    gaps: [
      ...(days > DEEP ? [w('cut', { n: DEEP })] : []),
      w(cc.size ? 'c0' : types.includes('ransom') ? 'gx' : 'bx'),
      ...(cc.size > 1 ? [w('c6')] : []),
    ],
    next: a.things[0]?.k === 'cc' ? [w('qc', { x: label(a.things[0]) }), w('q3')] : [w('q1'), w('q6')],
  };
}
async function ranking(a: Asked): Promise<Answer> {
  const days = a.days ?? 30,
    { fits, f } = await within(a),
    by = a.by ?? (a.on === 'flaw' || a.on === 'zero' ? 've' : 'g');
  if (by === 've') {
    const from = new Date(moment() - days * DAY).toISOString().slice(0, 10),
      l = tally((await vulns()).filter((v) => v.k && v.a! >= from).map((v) => v.ve));
    return {
      title: w('r4', { d: days }),
      facts: l.map(
        ([x, n], i) =>
          ({
            by: 'official',
            s: w('rk', { i: i + 1, x, n: num(n) }),
            rank: [x, n],
          }) as Fact,
      ),
      gaps: [w('vx')],
      next: [w('q2')],
    };
  }
  if (by === 't') {
    const l = [...(await matrix()).ent.tech].sort((x, y) => y[4] - x[4]).slice(0, 10);
    return {
      title: w('r5'),
      facts: l.map(
        (x, i) =>
          ({
            by: 'study',
            s: w('rk', { i: i + 1, x: `${x[1]} (${x[0]})`, n: num(x[4]) }),
            to: [x[0], url('matrix', `#${x[0]}`)],
            rank: [`${x[1]} (${x[0]})`, x[4]],
          }) as Fact,
      ),
      gaps: [w('ax')],
      next: [w('q7')],
    };
  }
  const l = (await claims(days)).filter((c) => fits(c[6], c[7], c[3])),
    top = tally(l.map((c) => (by === 'g' ? c[3] : by === 'cc' ? c[6] : c[7]))),
    name = (k: string) => (by === 'g' ? groupName(k) : by === 'cc' ? place(k) : sector(lang, k)),
    link = (k: string): Fact['to'] =>
      by === 'g'
        ? [groupName(k), url('ransomware', `#${encodeURIComponent(k)}`)]
        : by === 'cc'
          ? [place(k), placeUrl(k)]
          : undefined;
  return {
    title: `${w(by === 'g' ? 'r1' : by === 'cc' ? 'r2' : 'r3', { d: days })}${f}`,
    facts: top.length
      ? top.map(
          ([k, n], i) =>
            ({ by: 'claim', s: w('rk', { i: i + 1, x: name(k), n: num(n) }), to: link(k), rank: [name(k), n] }) as Fact,
        )
      : [{ by: 'claim', s: w('l1', { n: 0, d: days, f }) }],
    gaps: [w('gx'), ...(by === 'cc' ? [w('rx')] : [])],
    next: by === 'g' && top[0] ? [w('qt', { x: groupName(top[0][0]) }), w('q6')] : [w('q1')],
  };
}
let vendors: [string, string][] = [];
/** The vendor named by the words left over, if one is. */
const vendorIn = (rest: string[]) => vendors.find(([k]) => ` ${rest.join(' ')} `.includes(` ${k} `))?.[1] ?? null;
const pickVendor = (rest: string[], v: Vuln) => {
  const ve = vendorIn(rest);
  if (!ve) return true;
  if (v.ve !== ve) return false;
  const more = rest.filter((x) => !flat(ve).split(' ').includes(x)),
    p = flat(`${v.p} ${v.n ?? ''}`);
  return !more.some((x) => products.has(x)) || more.some((x) => products.has(x) && p.includes(x));
};
const products = new Set<string>();
async function patches(a: Asked): Promise<Answer> {
  const V = (await vulns()).filter((v) => pickVendor(a.rest, v)),
    ve = vendorIn(a.rest),
    p1 = V.filter((v) => v.pr === 1).sort((x, y) => ((x.a ?? '') < (y.a ?? '') ? 1 : -1));
  return {
    title: `${w('p0')}${ve ? w('f', { x: ve }) : ''}`,
    facts: [
      { by: 'count', s: w('p2', { n: num(p1.length) }), to: [t('vulns'), url('vulns', '?pri=1')] },
      ...p1.slice(0, 8).map(
        (v) =>
          ({
            by: 'official',
            s: w('p1', { c: v.c, p: product(v), w: why(v) }),
            to: [v.c, url('vulns', `#${v.c}`)],
          }) as Fact,
      ),
    ],
    gaps: [w('p3'), w('vx')],
    next: [w('q3')],
  };
}
async function defence(a: Asked): Promise<Answer> {
  const x = a.things.find((y) => 'atmkg'.includes(y.k)),
    v = a.things.find((y) => y.k === 'v');
  if (v) return flaw(v.v);
  const [A, D] = await Promise.all([matrix(), load<Defend>('defend.json')]),
    every = [...A.ent.tech, ...A.mob.tech, ...A.ics.tech];
  let ids: string[] = [],
    name = x ? label(x) : '';
  if (x?.k === 't') return technique(x.v);
  if (x?.k === 'a') ids = (await actors()).actors.find((y) => y.id === x.v)?.t ?? [];
  else if (x?.k === 'g') ids = (await ransom()).groups.find((y) => y.g === x.v)?.ttp ?? [];
  else if (x?.k === 'k') ids = (await load<Campaigns>('campaigns.json')).camps.find((y) => y.id === x.v)?.t ?? [];
  else if (x?.k === 'm') {
    const m = (await load<{ rows: Mal[] }>('malware.json')).rows.find((y) => y[0] === x.v);
    ids = A.soft.find((y) => y[0] === m?.[3])?.[3] ?? [];
  } else {
    const say: Partial<Record<Subject, [RegExp, string]>> = {
      phish: [/phishing/i, w('dph')],
      ransom: [
        /data encrypted for impact|inhibit system recovery|service stop|data destruction|exfiltration over/i,
        w('dra'),
      ],
      leak: [/exfiltration|data from|archive collected/i, w('dle')],
      c2: [/application layer protocol|encrypted channel|ingress tool|proxy|non-standard port/i, w('dc2')],
      supply: [/supply chain|trusted relationship/i, w('dsu')],
      flaw: [/exploit/i, w('dfl')],
      zero: [/exploit/i, w('dfl')],
      ot: [/^$/, w('dot')],
    };
    const s = a.on && say[a.on];
    if (!s) return listing(a);
    name = s[1];
    ids = (a.on === 'ot' ? A.ics.tech : A.ent.tech.filter((y) => s[0].test(y[1]))).map((y) => y[0]);
  }
  const n = new Map<string, number>(),
    cure = new Map(D.cure.map((c) => [c[0], c]));
  for (const i of ids) for (const m of new Set(D.by[i]?.m.map((y) => y[0]))) n.set(m, (n.get(m) ?? 0) + 1);
  const top = [...n].sort((p, q) => q[1] - p[1]).slice(0, 8);
  return {
    title: w('d0', { x: name }),
    facts: top.map(([m, k]) => ({
      by: 'study',
      s: `${w('d1', { m: cure.get(m)?.[1] ?? m, id: m, n: num(k), t: num(ids.length) })}`,
      to: [m, `https://attack.mitre.org/mitigations/${m}/`],
    })),
    gaps: [
      top.length ? w('dx') : w('dn'),
      ...(ids.length
        ? [
            few(
              ids.map((i) => every.find((y) => y[0] === i)?.[1] ?? i),
              12,
            ),
          ].map((l) => `${w('nt')} : ${l}`)
        : []),
    ],
    next: [w('q2'), w('q3')],
  };
}
async function briefing(a: Asked): Promise<Answer> {
  if (a.things.length)
    return a.things.length === 1 && !a.days ? one(a.things[0]) : listing({ ...a, on: a.on ?? 'incident' });
  if (a.on) return listing(a);
  const [S, R, W, F] = await Promise.all([
      sum(),
      ransom(),
      load<Alerts>('warning.json'),
      load<{ first: Vuln[] }>('first.json'),
    ]),
    k = S.kpi,
    b = S.pulse?.before;
  return {
    title: w('b0', { d: day(S.at) }),
    facts: [
      a.days === 1
        ? { by: 'claim', s: w('b1d', { n: num(k.claims1) }) }
        : {
            by: 'claim',
            s: w('b1', { n: num(k.claims7), p: b ? num(b.claims) : '–' }),
            to: [t('ransomware'), url('ransomware')],
          },
      { by: 'press', s: w('b2', { n: num(k.inc7), m: num(k.incOk30) }), to: [t('incidents'), url('incidents')] },
      { by: 'official', s: w('b3', { n: num(k.kev7), p: b ? num(b.kev) : '–' }), to: [t('vulns'), url('vulns')] },
      { by: 'study', s: w('b4', { n: num(k.packs7) }), to: [t('supply'), url('supply')] },
      {
        by: 'claim',
        s: w('b5', {
          l: few(
            [...R.groups].sort((x, y) => y.n30 - x.n30).map((g) => `${groupName(g.g)} (${num(g.n30)})`),
            5,
          ),
        }),
      },
      ...W.rows
        .filter((r) => r.sev === 'critical' || r.sev === 'high')
        .slice(0, 5)
        .map(
          (r) =>
            ({
              by: r.by === 'research' ? 'study' : r.by,
              s: w('b6', { x: heading(r) }),
              to: r.to ? [t('warning'), url('warning')] : undefined,
            }) as Fact,
        ),
      {
        by: 'official',
        s: w('b7', {
          l: few(
            F.first.map((v) => `${v.c} (${product(v)})`),
            4,
          ),
        }),
        to: [t('vulns'), url('vulns', '?pri=1')],
      },
    ],
    gaps: [w('bx')],
    next: [w('q1'), w('q2'), w('q4')],
  };
}
async function history(a: Asked): Promise<Answer> {
  const x = a.things[0];
  if (x && ['g', 'sec', 'a', 'm', 'k', 'v', 't'].includes(x.k)) return one(x);
  const T = await load<Trends>('trends.json'),
    y =
      x?.k === 'cc'
        ? T.cc.find(([c]) => c === x.v)?.[1]
        : a.on === 'flaw' || a.on === 'zero'
          ? T.kev
          : a.on === 'incident' || a.on === 'news'
            ? T.press
            : a.on === 'supply'
              ? T.packs
              : T.claims;
  if (!y) return x ? one(x) : listing(a);
  const kind: By = y === T.kev ? 'official' : y === T.press ? 'press' : y === T.packs ? 'study' : 'claim',
    name = x ? label(x) : t(y === T.kev ? 'n_kev' : y === T.press ? 'n_press' : y === T.packs ? 'su_k1' : 'n_ransom'),
    i = y.indexOf(Math.max(...y));
  return {
    title: w('h0', { x: name }),
    chart: { title: name, x: T.months, y, color: kind === 'official' ? HUE.kev : HUE.ransom },
    facts: [
      { by: kind, s: w('hm', { m: month(T.months[i], true), n: num(y[i]) }), to: [t('analytics'), url('analytics')] },
      ...T.months.map((m, j) => ({ by: kind, s: `${month(m, true)} : ${num(y[j])}` }) as Fact).reverse(),
    ],
    gaps: [w(kind === 'claim' ? 'gx' : 'bx')],
    next: [w('q1')],
  };
}
let rows: Row[] = [],
  book: Index,
  /** Countries in Arabic, with the name the reading of questions knows. */
  lands: [string, string][] = [];
async function reply(q: string): Promise<Answer> {
  const ioc = indicator(q.trim());
  if (ioc && ioc.kind !== 'cve')
    return {
      title: w('ioc'),
      facts: [],
      lead: [w('ioc1'), t('ioc'), url('ioc', `#${encodeURIComponent(q.trim())}`)],
    };
  if (!book) {
    const names = new Intl.DisplayNames('en', { type: 'region' }),
      noms = new Intl.DisplayNames('fr', { type: 'region' }),
      asma = new Intl.DisplayNames('ar-DZ', { type: 'region' });
    lands = [
      ...COUNTRIES.map(([c]) => [asma.of(c) ?? c, names.of(c) ?? c] as [string, string]),
      ['بريطانيا', 'uk'],
      ['امريكا', 'usa'],
      ['الامارات', 'emirats'],
      ['فلسطين', names.of('PS') ?? 'PS'],
    ];
    rows = (await load<{ rows: Row[] }>('find.json')).rows;
    book = index(rows, [
      ...COUNTRIES.flatMap(
        ([c]) =>
          [
            [c, noms.of(c) ?? c],
            [c, names.of(c) ?? c],
          ] as [string, string][],
      ),
      ['US', 'usa'],
      ['US', 'etats unis'],
      ['GB', 'uk'],
      ['GB', 'angleterre'],
      ['AE', 'emirats'],
      ['RU', 'russia'],
    ]);
  }
  const a = read(lang === 'ar' ? fromArabic(q, lands) : q, book);
  if (a.rest.length && !a.things.length) {
    const V = await vulns();
    if (!vendors.length) {
      vendors = [...new Set(V.map((v) => v.ve))]
        .map((v) => [flat(v), v] as [string, string])
        .filter(([k]) => k.length > 2 && !['meta', 'progress', 'arm', 'red', 'box'].includes(k))
        .sort((x, y) => y[0].length - x[0].length);
      for (const v of V) for (const x of flat(v.p).split(' ')) if (x.length > 3) products.add(x);
    }
    if (!a.on && a.act === 'tell' && vendorIn(a.rest)) a.on = 'flaw';
  }
  if (!understood(a)) return { title: w('no'), facts: [], gaps: [w('no1')], next: [w('q3'), w('q1'), w('q2')] };
  if (a.act === 'compare') return versus(a);
  if (a.act === 'patch' && !a.things.length) return patches(a);
  if (a.act === 'defend') return defence(a);
  if (a.act === 'time') return history(a);
  if (a.act === 'top') return ranking(a);
  if (a.act === 'brief') return briefing(a);
  const main = a.things.find((x) => 'gavmtko'.includes(x.k) && x.k !== 'cc');
  if (main && !(main.k === 'g' && a.things.length > 1)) return one(main);
  // Without a period, a country or a sector is described over the year: thirty days would often be empty.
  const wide = !a.days && (!a.on || (a.on === 'incident' && a.things[0]?.k !== 'zone'));
  return a.things.length === 1 && wide ? one(a.things[0]) : listing(a);
}
const RANK: By[] = ['claim', 'press', 'count', 'study', 'sure', 'official'];
const solid = (f: Fact[]) => (f.some((x) => x.by === 'claim') ? 'lo' : f.some((x) => x.by === 'press') ? 'mid' : 'hi');
/** Every fact goes out with its reference: its own, or that of the record it is read from together with its neighbours. A fact with none is not shown. */
const cited = (a: Answer): Answer => {
  let last = a.facts.find((f) => f.to)?.to;
  return { ...a, facts: a.facts.flatMap((f) => ((last = f.to ?? last), last ? [{ ...f, to: last }] : [])) };
};
const plainText = (q: string, a: Answer, at: string) =>
  [
    `TELLURION · ${w('data', { d: at })}`,
    `? ${q}`,
    '',
    `# ${a.title}`,
    ...(a.table ? [a.table.head.join(' | '), ...a.table.rows.map((r) => r.join(' | '))] : []),
    ...(a.facts.length
      ? [
          '',
          `## ${w('facts')}`,
          ...a.facts.map((f) => `- [${w(f.by)}] ${f.s}${f.to ? ` (${new URL(f.to[1], location.href).href})` : ''}`),
          '',
          `${w('trust')} ${w(solid(a.facts))}`,
        ]
      : []),
    ...(a.guess?.length ? ['', `## ${w('guess')}`, ...a.guess.map((x) => `- ${x}`)] : []),
    ...(a.gaps?.length ? ['', `## ${w('gaps')}`, ...a.gaps.map((x) => `- ${x}`)] : []),
  ].join('\n');

export default async function (app: HTMLElement) {
  const S = await sum();
  $('#stamp')!.textContent = t('updated', { t: ago(S.at) });
  const input = h('input', {
      type: 'text',
      name: 'q',
      maxlength: 300,
      autocomplete: 'off',
      required: true,
      placeholder: w('q3'),
    }),
    btn = h('button', { type: 'submit', class: 'cta' }, w('go')),
    log = h('div', { class: 'convo', role: 'log', 'aria-live': 'polite' }),
    chip = (q: string) => h('button', { type: 'button', on: { click: () => void say(q) } }, q);
  /** Where a fact comes from. A name already in the sentence is not said twice. */
  const ref = (f: Fact) =>
    f.to![1].startsWith('http')
      ? out(f.to![1], f.to![0])
      : f.s.includes(f.to![0])
        ? h('a', { href: f.to![1], 'aria-label': `${w('see')} : ${f.to![0]}` }, w('see'))
        : h('a', { href: f.to![1] }, f.to![0]);
  const card = (q: string, a: Answer) => {
    const text = plainText(q, a, day(S.at)),
      copy = h('button', { type: 'button', class: 'mini' }, w('copy'));
    copy.addEventListener('click', () => {
      navigator.clipboard?.writeText(text).then(
        () => (copy.textContent = w('copied')),
        () => {},
      );
    });
    const kinds = RANK.filter((k) => a.facts.some((f) => f.by === k)).reverse();
    return [
      h('h2', null, a.title),
      a.lead && h('p', null, a.lead[0], ' ', h('a', { href: a.lead[2] }, a.lead[1])),
      a.table &&
        h(
          'div',
          { class: 'scroll' },
          h(
            'table',
            { class: 'tb sidebyside' },
            h(
              'thead',
              null,
              h(
                'tr',
                null,
                a.table.head.map((x) => h('th', { scope: 'col' }, x)),
              ),
            ),
            h(
              'tbody',
              null,
              a.table.rows.map((r) =>
                h(
                  'tr',
                  null,
                  r.map((c, i) => (i ? h('td', null, c) : h('th', { scope: 'row' }, c))),
                ),
              ),
            ),
          ),
        ),
      a.chart &&
        h(
          'div',
          { class: 'spot' },
          h('h3', null, a.chart.title),
          columns({
            label: a.chart.title,
            color: a.chart.color,
            x: a.chart.x,
            y: a.chart.y,
            height: 170,
            name: (i) => month(a.chart!.x[i], true),
            tick: (i) => (i % 2 ? month(a.chart!.x[i]) : null),
            val: num,
          }),
        ),
      a.facts[0]?.rank && [
        h('h3', null, w('facts')),
        h('p', null, h('span', { class: `by ${a.facts[0].by}` }, w(a.facts[0].by))),
        bars({
          color: a.facts[0].by === 'claim' ? HUE.ransom : HUE.kev,
          val: num,
          rows: a.facts.map((f) => ({
            name: f.to ? h('a', { href: f.to[1] }, f.rank![0]) : f.rank![0],
            v: f.rank![1],
          })),
        }),
      ],
      a.facts.some((f) => !f.rank) && [
        h('h3', null, w('facts')),
        h(
          'ul',
          { class: 'said' },
          a.facts.map((f) =>
            h(
              'li',
              null,
              h('span', { class: `by ${f.by}` }, w(f.by)),
              h('p', null, h('span', f.en ? { lang: 'en' } : null, f.s), f.to && [' ', ref(f)]),
            ),
          ),
        ),
      ],
      a.guess?.length
        ? [
            h('h3', null, w('guess')),
            h(
              'ul',
              { class: 'said soft' },
              a.guess.map((x) => h('li', null, h('p', null, x))),
            ),
          ]
        : null,
      a.gaps?.length
        ? [
            h('h3', null, w('gaps')),
            h(
              'ul',
              { class: 'said soft' },
              a.gaps.map((x) => h('li', null, h('p', null, x))),
            ),
          ]
        : null,
      kinds.length > 0 && h('p', { class: 'note solid' }, h('b', null, `${w('trust')} `), w(solid(a.facts))),
      a.next?.length ? h('p', { class: 'chips' }, [...new Set(a.next)].map(chip)) : null,
      a.facts.length > 0 &&
        h(
          'p',
          { class: 'go' },
          copy,
          h(
            'button',
            { type: 'button', class: 'mini', on: { click: () => save('tellurion-copilot.md', 'text/markdown', text) } },
            w('file'),
          ),
          h('small', { class: 'note' }, w('data', { d: day(S.at) })),
        ),
    ];
  };
  let turn = 0;
  async function say(text: string) {
    const q = text.trim().slice(0, 300);
    if (!q) return;
    const me = ++turn,
      box = h(
        'article',
        null,
        h('p', { class: 'asked' }, q),
        h('div', { class: 'given' }, h('p', { class: 'note' }, w('read'))),
      );
    input.value = '';
    log.prepend(box);
    while (log.children.length > 12) log.lastChild!.remove();
    put((s) => (s.asked = [q, ...s.asked.filter((x) => x !== q)].slice(0, 20)));
    try {
      const a = cited(await reply(q));
      fill(box.lastElementChild as HTMLElement, card(q, a));
    } catch {
      fill(box.lastElementChild as HTMLElement, h('p', { class: 'verdict warn' }, w('fail')));
    }
    if (me === turn && !matchMedia('(min-width: 900px)').matches) box.scrollIntoView({ block: 'start' });
  }
  app.replaceChildren(
    h(
      'section',
      { class: 'chat fig' },
      h('img', { src: '/hero/face.webp', width: 80, height: 80, alt: '' }),
      h(
        'form',
        {
          class: 'ask',
          role: 'search',
          on: {
            submit: (e: Event) => {
              e.preventDefault();
              void say(input.value);
            },
          },
        },
        h('label', null, w('ask'), input),
        btn,
      ),
      h('p', { class: 'note' }, w('priv')),
      h(
        'p',
        { class: 'chips', 'aria-label': w('try') },
        (['q3', 'q1', 'q2', 'q4', 'q5', 'q6', 'q7', 'q8'] as const).map((k) => chip(w(k))),
      ),
    ),
    log,
  );
  const q = new URLSearchParams(location.search).get('q');
  if (q) void say(q);
}
