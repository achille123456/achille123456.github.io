/**
 * What a question asks for: things named, a subject, a place, a period, and what to do with them.
 * Words and rules only. Nothing is guessed: a question that is not understood says so.
 */
export type Row = [kind: 'g' | 'a' | 'm' | 'v' | 't' | 'k' | 'o', key: string, name: string, more: string | number];
export type Thing = { k: Row[0] | 'cc' | 'sec' | 'zone'; v: string; n: string };
export type Subject =
  'ransom' | 'leak' | 'flaw' | 'zero' | 'phish' | 'c2' | 'supply' | 'ot' | 'apt' | 'malware' | 'news' | 'incident';
export type Act = 'compare' | 'time' | 'brief' | 'top' | 'patch' | 'defend' | 'count' | 'tell';
export interface Asked {
  act: Act;
  on: Subject | null;
  things: Thing[];
  days: number | null;
  /** What a ranking ranks. */
  by: 'g' | 'cc' | 'sec' | 've' | 't' | null;
  /** Words left over: perhaps the name of a product. */
  rest: string[];
}
export const flat = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z\d.$+-]+/g, ' ')
    .replace(/(^|\s)[.-]+|[.-]+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
/** Sectors: the key of the sector files, the names in the list of claims, the words of a question. */
export const SECTORS: [key: string, claims: string[], say: RegExp][] = [
  ['pharma', ['Healthcare'], /\b(pharma\w*|laboratoires?|biotech\w*)\b/],
  ['defence', ['Government & Defense'], /\b(defense|defence|armees?|military|militaires?|army)\b/],
  ['health', ['Healthcare'], /\b(sante|hopita(l|ux)|clinique|health\w*|hospitals?|medical)\b/],
  ['energy', ['Energy & Utilities'], /\b(energ(y|ie|etique)|petrole|electricite|oil|gas|gaz|utilities)\b/],
  ['finance', ['Financial Services'], /\b(financ\w+|banques?|banks?|banking|bancaire|assurances?|insurance)\b/],
  ['telecom', ['Telecommunication'], /\b(telecoms?|telecommunications?|operateurs? mobiles?)\b/],
  ['industry', ['Manufacturing'], /\b(industrie|manufactur\w+|usines?|factories|industry)\b/],
  [
    'government',
    ['Government & Defense'],
    /\b(gouvernement\w*|governments?|administrations?|secteur public|public sector|collectivites)\b/,
  ],
  ['transport', ['Transportation'], /\b(transports?|transportation|aviation|aeroports?|airports?|logisti\w+)\b/],
  ['education', ['Education'], /\b(education|ecoles?|universites?|enseignement|schools?|universit(y|ies))\b/],
  [
    'technology',
    ['Technology'],
    /\b(secteur (de la )?tech\w*|technology sector|editeurs de logiciels|software companies)\b/,
  ],
  ['', ['Retail & E-Commerce'], /\b(commerce|distribution|retail|e-commerce)\b/],
];
export const ZONES: [key: string, say: RegExp][] = [
  ['maghreb', /\bmaghreb\b/],
  ['nafrica', /\b(afrique du nord|north africa)\b/],
  ['africa', /\b(afrique|africa|african|africain\w*)\b/],
  ['mideast', /\b(moyen orient|proche orient|middle east)\b/],
  ['europe', /\b(europe|european|europeen\w*)\b/],
  ['namerica', /\b(amerique du nord|north america)\b/],
  ['latin', /\b(amerique latine|amerique du sud|latin america|south america)\b/],
  ['apac', /\b(asie[ -]pacifique|asia[ -]pacific|apac|oceanie|oceania)\b/],
  ['asia', /\b(asie|asia|asian|asiatique\w*)\b/],
];
const SUBJECT: [Subject, RegExp][] = [
  ['zero', /\b(zero|0) ?-?(day|jour)s?\b|\bjour zero\b/],
  ['phish', /\b(phish\w*|hameconn\w*|fraudes?|arnaques?|scams?|usurp\w+)\b/],
  ['leak', /\b(fuites?|leaks?|dark ?web|donnees volees|stolen data|breach(es)?|exfiltr\w+)\b/],
  ['ransom', /\b(ransom\w*|rancon\w*|revendic\w+|claims?|victimes?|victims?|extor\w+)\b/],
  ['supply', /\b(supply chain|chaine d approvisionnement|paquets?|packages?|npm|pypi|dependances?)\b/],
  ['ot', /\b(ot|ics|scada|automates?|plc|industriels|systemes industriels|industrial (systems?|control))\b/],
  ['c2', /\b(c2|c&c|command and control|serveurs? de commande|botnets?)\b/],
  ['flaw', /\b(failles?|vulnerabilit\w+|vulns?|cves?|kev|exploit\w*|flaws?|correctifs?|patch\w*)\b/],
  ['apt', /\b(apt|espion\w+|espionage|acteurs?|threat actors?)\b/],
  ['malware', /\b(malwares?|maliciels?|logiciels? malveillants?|virus|trojans?|stealers?)\b/],
  ['news', /\b(actu(alite)?s?|news|articles?|presse|press)\b/],
  ['incident', /\b(incidents?|attaques?|cyberattaques?|attacks?|cyberattacks?|pirat\w+|hack(s|ed|ers?|ing)?)\b/],
];
const ACT: [Act, RegExp][] = [
  ['compare', /\b(compar\w+|versus|vs|differences?|par rapport a)\b/],
  ['time', /\b(chronolog\w*|timeline|historique|history|evolution|evolue|trend|tendances?|au fil)\b/],
  [
    'patch',
    /\b(corriger|patcher|mettre a jour|priorit\w+|en premier|first|to (patch|fix)|(patch|fix) first|should (i|we) (patch|fix))\b/,
  ],
  ['defend', /\b(proteg\w+|se defendre|defend|detect\w*|protect|mitigat\w+|limiter|attenu\w+|bloquer|stop)\b/],
  [
    'top',
    /\b(top|classement|rank\w*|(les?|la) plus|most|quels? (sont )?(les )?(groupes?|pays|secteurs?|editeurs?)|which)\b/,
  ],
  ['count', /\b(combien|how many|nombre|number of)\b/],
  [
    'brief',
    /\b(brief\w*|resum\w*|summar\w+|situation|synthese|quoi de neuf|what s new|point du jour|se passe|happening|happened|overview|bilan)\b/,
  ],
];
const BY: [NonNullable<Asked['by']>, RegExp][] = [
  ['g', /\b(groupes?|groups?|gangs?|acteurs?|actors?|actifs|active)\b/],
  ['cc', /\b(pays|countr(y|ies)|nations?)\b/],
  ['sec', /\b(secteurs?|sectors?|industries)\b/],
  ['ve', /\b(editeurs?|vendors?|fabricants?|produits?|products?)\b/],
  ['t', /\b(techniques?|tactiques?|tactics?)\b/],
];
export function period(q: string): number | null {
  const n = /\b(\d{1,3}) ?(h|heures?|hours?|j|jours?|d|days?|semaines?|weeks?|mois|months?)\b/.exec(q);
  if (n) {
    const u = n[2][0] === 'h' ? 1 / 24 : /^[jd]/.test(n[2]) ? 1 : /^[sw]/.test(n[2]) ? 7 : 30;
    return Math.min(365, Math.max(1, Math.round(+n[1] * u)));
  }
  if (/\b(aujourd hui|today|ce jour|du jour|cette nuit|hier|yesterday)\b/.test(q)) return 1;
  if (/\b(semaine|week|hebdo\w*|weekly)\b/.test(q)) return 7;
  if (/\b(trimestre|quarter)\b/.test(q)) return 90;
  if (/\b(annee|an|year|annuel\w*)\b/.test(q)) return 365;
  if (/\b(mois|month|recent\w*|recemment|dernier\w*|latest|last)\b/.test(q)) return 30;
  return null;
}
/** Ordinary words that are also the name of a malware or a group: they count only when written with a capital letter. */
const plainWord =
  /^(a|actor|actif|action|alert|an|and|are|as|at|attack|august|avec|black|blue|boom|brain|brick|cannon|chaos|clay|clock|cloud|colony|crisis|data|day|dark|death|demo|deputy|disco|est|et|expand|fast|final|first|flame|fog|fusion|ghost|global|group|groupe|guard|hack|hello|hive|hook|hunt|hunters|in|inc|is|it|judge|last|legend|light|locker|loki|magic|midas|mini|mirage|money|monti|most|net|new|news|night|nova|ocean|on|one|open|orbit|passage|phishing|php|ping|pink|play|plus|prime|project|quantum|rain|ransom|red|reg|report|risk|route|royal|sauce|secret|security|shadow|silent|snake|space|spirit|spy|star|storm|sun|sur|target|team|temp|the|this|time|tool|top|trigger|trust|underground|une|update|van|victim|vision|war|web|white|wing|world|zero|zone)s?$/;
export interface Index {
  names: Map<string, Row[]>;
  lands: [string, string][];
}
export function index(rows: Row[], lands: [cc: string, name: string][]): Index {
  const names = new Map<string, Row[]>(),
    add = (s: string, r: Row) => {
      const k = flat(s);
      if (k.length > 1) (names.get(k) ?? names.set(k, []).get(k)!).push(r);
    };
  for (const r of rows) {
    if (r[0] === 'v') continue;
    add(r[0] === 'g' || r[0] === 'm' || r[0] === 't' ? r[1] : r[2], r);
    if (r[0] === 't' && r[2].length > 8) add(r[2], r);
    if (r[0] === 'a')
      for (const x of [...String(r[3]).split(', '), r[2].replace(/ (group|team|gang)$/i, '')])
        if (x.length > 3 && x !== r[2]) add(x, r);
  }
  return {
    names,
    lands: lands.map(([c, n]) => [c, flat(n)] as [string, string]).sort((a, b) => b[1].length - a[1].length),
  };
}
const ORDER = ['g', 'a', 'k', 'm', 't', 'o'];
export function read(text: string, I: Index): Asked {
  const said = text.slice(0, 300);
  let q = ` ${flat(said)} `;
  const line = q,
    things: Thing[] = [],
    spot = new Map<Thing, number>(),
    take = (t: Thing, said: string) => {
      if (things.some((x) => x.k === t.k && x.v === t.v)) return;
      things.push(t);
      spot.set(t, line.indexOf(said));
    };
  for (const [c] of said.toUpperCase().matchAll(/CVE-\d{4}-\d{4,7}/g)) take({ k: 'v', v: c, n: c }, c.toLowerCase());
  q = q.replace(/ cve-\d{4}-\d{4,7}(?= )/g, ' ');
  // The longest names first: "Lazarus Group" before "Lazarus".
  const w = q.trim().split(' ');
  for (let len = Math.min(6, w.length); len > 0; len--)
    for (let i = 0; i + len <= w.length; i++) {
      const s = w.slice(i, i + len).join(' '),
        rows = s && !s.includes('\u0000') && I.names.get(s);
      if (!rows) continue;
      // Somebody's name is trusted from two words; one word alone must be a group, a tool or a capitalised name.
      const best = rows.toSorted((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))[0],
        upper = new RegExp(`(^|[^\\p{L}\\d])\\p{Lu}[\\p{L}\\d]*`, 'u').test(
          said.split(/\s+/).find((x, j) => j > 0 && flat(x) === s) ?? '',
        );
      if (len === 1 && !upper && (plainWord.test(s) || s.length < 4 || best[0] === 'o')) continue;
      if (len === 1 && [...SUBJECT, ...ACT, ...BY].some(([, r]) => r.test(s))) continue;
      const [k, key, name] = best;
      take({ k, v: key, n: k === 'g' || k === 'm' ? key : k === 't' ? `${key} ${name}` : name }, ` ${s} `);
      for (let j = i; j < i + len; j++) w[j] = '\u0000';
    }
  q = ` ${w.filter((x) => x !== '\u0000').join(' ')} `;
  for (const [cc, name] of I.lands)
    if (name && q.includes(` ${name} `)) {
      take({ k: 'cc', v: cc, n: name }, ` ${name} `);
      q = q.replace(` ${name} `, ' ');
    }
  for (const [key, claims, say] of SECTORS) {
    const m = say.exec(q);
    if (m) take({ k: 'sec', v: key || claims[0], n: claims[0] }, m[0]);
  }
  for (const [z, say] of ZONES) {
    const m = say.exec(q);
    if (!m) continue;
    take({ k: 'zone', v: z, n: z }, m[0]);
    // "North Africa" is not also "Africa".
    q = q.replace(m[0], ' ');
  }
  // In the order of the question: "APT28 and Lazarus" is not "Lazarus and APT28".
  things.sort((a, b) => spot.get(a)! - spot.get(b)!);
  const on = SUBJECT.find(([, r]) => r.test(q))?.[0] ?? null,
    by = BY.find(([, r]) => r.test(q))?.[0] ?? null,
    days = period(q);
  let act = ACT.find(([, r]) => r.test(q))?.[0] ?? 'tell';
  // "The most active groups" ranks; "patch first" needs no ranking; two things side by side are compared.
  if (act === 'compare' && things.length < 2) act = 'tell';
  if (
    act === 'tell' &&
    things.length === 2 &&
    things[0].k === things[1].k &&
    !['sec', 'cc', 'zone'].includes(things[0].k)
  )
    act = 'compare';
  // A ranking of malware or of articles is not kept: a ranking of groups would answer another question.
  if (act === 'top' && !by && (on === 'malware' || on === 'news' || on === 'phish' || on === 'supply' || on === 'c2'))
    act = 'tell';
  if (act === 'top' && !by && !on) act = things.length ? 'tell' : 'brief';
  const rest = q
    .trim()
    .split(' ')
    .filter((x) => x.length > 2 && ![...SUBJECT, ...ACT, ...BY].some(([, r]) => r.test(x)));
  return { act, on, things, days, by, rest };
}
/** Whether anything at all was understood. */
export const understood = (a: Asked) =>
  a.things.length > 0 || a.on !== null || a.act === 'brief' || a.act === 'patch' || (a.act === 'top' && a.by !== null);
