/**
 * What the headline of an attack says, and only that: the kind of attack, what it did, and whether it is contested.
 * A headline that says nothing gives nothing: the sheet then writes "not stated". Fifteen languages are read, the ones
 * the press of the collection is written in; a word that could mean something else is left out.
 */
const KINDS = [
  [
    'ransomware',
    /ransom|rançon|erpress|rescate\b.*(ciber|datos)|secuestro de datos|riscatto|вымогател|шифровальщ|ランサム|랜섬|勒索|λυτρισμ|فدية/i,
  ],
  [
    'leak',
    /data ?(breach|leak|theft|exfiltrat)|breach(ed)? .{0,40}(data|records)|(stole|stolen|steal|leaked?|exposed?|exfiltrat\w+) .{0,40}(data|records|information|files|documents)|(data|records|information|files|documents) .{0,30}(stolen|leaked|exposed|compromised|breach|taken)|fuite de données|vol(s)? de données|données .{0,40}(volées|dérobées|exposées|piratées|compromises|fuité)|datenleck|datenklau|datendiebstahl|daten .{0,20}(gestohlen|erbeutet|abgeflossen)|filtraci[oó]n|robo de datos|datos .{0,30}(robados|expuestos|filtrados)|violazione dei dati|dati .{0,20}(rubati|sottratti|esfiltrati)|vazamento|dados .{0,20}(vazados|roubados|expostos)|datalek|wyciek|scurger\w+ de date|утечк|veri (sızıntı|ihlal)|情報流出|情報漏[洩えい]|个人信息.{0,6}(泄|外)|泄[露漏]|外[泄洩]|유출|διαρροή|υποκλοπ|تسريب|تسرّب/i,
  ],
  [
    'ddos',
    /\bd?dos\b|denial.of.service|déni de service|denegaci[oó]n de servicio|überlastungsangriff|ддос|サービス妨害|디도스|拒绝服务/i,
  ],
  ['phishing', /phish|hameçonn|smishing|vishing|filoutage|фишинг|フィッシング|피싱|钓鱼|釣魚|ηλεκτρονικό ψάρεμα/i],
  [
    'bec',
    /business e-?mail compromise|\bBEC\b|ceo fraud|fraude au président|faux président|(wire|payment|invoice) fraud|email compromise|chefmasche/i,
  ],
  [
    'credentials',
    /(credential|password|login)s? .{0,20}(theft|stolen|leak|stuff|spray|harvest)|(steal|stole|stolen|harvest)\w* .{0,20}(credential|password|login)|account takeover|mots de passe .{0,20}(volés|dérobés)|comptes? .{0,12}piratés?|gestohlene zugangsdaten|infostealer/i,
  ],
  [
    'spying',
    /espionage|cyber-?spy|spyware|espionnage|spionage|ciberespionaje|spionaggio|кибершпион|шпион|スパイ|간첩|间谍/i,
  ],
  ['botnet', /botnet|réseau de zombies|ботнет|ボットネット|봇넷|僵尸网络/i],
  [
    'supply',
    /supply.chain|(third.party|vendor|supplier|contractor|subcontractor|software provider) .{0,40}(breach|attack|hack|incident|compromis)|(breach|attack|hack|incident) .{0,24}(at|on|of) .{0,30}(vendor|supplier|third.party|contractor)|chaîne d.approvisionnement|sous-traitant|prestataire|proveedor|fornitore|fornecedor|dienstleister|подрядчик|委託先|协力|협력업체|供应商/i,
  ],
  [
    'cloud',
    /\bcloud\b|\bSaaS\b|snowflake|salesforce|\bAWS\b|\bazure\b|microsoft 365|office 365|google workspace|okta|クラウド|클라우드/i,
  ],
  ['zeroday', /zero.?day|0-?day|jour zéro|уязвимост\w+ нулевого дня|ゼロデイ|제로데이|零日/i],
  [
    'exploit',
    /actively exploit|exploited in the wild|exploit(s|ed|ing|ation)\b|(vulnerabilit|flaw|bug)\w* .{0,30}(exploit|abus|hack)|activement exploité|faille .{0,20}exploit|sicherheitslücke .{0,20}ausgenutzt|脆弱性.{0,10}(悪用|突)/i,
  ],
  ['defaced', /defac|défigur|defaz|(website|site|web) .{0,20}(vandal|hijack)|改ざん/i],
  [
    'ot',
    /\b(SCADA|ICS|PLCs?|OT)\b|industrial control|(water|power|energy|gas|oil|electric\w*) .{0,16}(plant|grid|utility|facility|pipeline|station)|station d.épuration|centrale (électrique|nucléaire)|kraftwerk|wasserwerk|stadtwerke/i,
  ],
];
const HITS = [
  [
    'stopped',
    /shuts? ?down|outage|offline|halt|disrupt|paraly|suspend|knock\w* out|crippl|unavailable|closed?\b|cancel|goes remote|delays?\b|force majeure|à l.arrêt|hors service|perturb|interromp|indisponible|bloqu|lahmgelegt|ausfall|abgeschaltet|schaltet .{0,40}\bab\b|(servicios|sistemas) .{0,20}(caíd|suspend|afectad)|in tilt|bloccat|fora do ar|paralis|停止|停運|暂停|暫停|障害|중단|마비|приостанов|сбой|διέκοψε|πάγωσ|تعطل|تعطيل/i,
  ],
  [
    'people',
    /[1-9][\d.,]* ?(million|m\b|k\b|thousand|mille|millones|milioni|milhões|millionen|万|만|[.,]?000).{0,40}(people|patient|customer|user|client|personne|persone|personas|pessoas|kunden|account|record|employee|citizen|student|voter|member|件|人|명)|[1-9][\d.,]*件/i,
  ],
  [
    'money',
    /(million|billion|[$€£]\s?\d|\d\s?[$€£]|crypto\w*) .{0,40}(stolen|loss|lost|theft|heist|dérob|vol[ée]s?\b)|(stole|steal|loses?|lost|theft of|heist) .{0,20}([$€£]|million|billion)|shares? (fall|drop|slump|plunge)/i,
  ],
];
const DENIED =
  /\b(den(y|ies|ied)|refutes?|rejects?|rebuts?|disputes?|dismiss(es|ed)?) .{0,60}(hack|breach|attack|leak|claim|cyber|report|ransom|data|compromis)|no evidence (of|that) .{0,40}(breach|hack|attack|compromis|intrusion|theft|leak)|(false|fake|unfounded) .{0,20}(claim|breach|hack|leak)|was not (hacked|breached)|(dément|nie|réfute|conteste)(nt)?\b .{0,60}(piratage|cyber|attaque|fuite|vol|intrusion|données)|dementiert|bestreitet|weist .{0,40}zurück|(niega|desmiente|descarta)n? .{0,50}(hack|cibera|filtra|robo|datos)|smentisc|nega .{0,40}(attac|ataque|vaza|hack)|desmente|не подтвержда|опроверг|отрица|yalanla|否認|否认|부인|διαψεύ|تنفي|ينفي|نفت/i;
const DOUBTED =
  /\b(alleged(ly)?|suspected|possible|possibly|potential|apparent|unconfirmed|purported(ly)?|supposed(ly)?|rumou?red|may have been|might have been|présumée?s?|éventuelle?|possible|soup[çc]onn|serait|auraient?|supuest[oa]s?|presunt[oa]|suposto|suposta|mutmaßlich|möglich|angeblich|vermeintlich|vermutet|mogelijke?|предполагаем|возможн|iddia)\b|claims? (to have|it has|responsibility)|疑い|可能性|疑似|의혹|의심|추정|가능성|πιθαν|مزعوم/i;
const read = (list, s) => list.filter(([, re]) => re.test(s)).map(([k]) => k);
/** The type of an event already says something: that part is added where it is read, not written on every line. */
export const GIVEN = { ransom: 'ransomware', kev: 'exploit', ot: 'ot', pkg: 'supply', c2: 'botnet' };
/** Said to be absent: "no data was stolen", "pas de vol de données". */
const NO_LEAK =
  /\b(no|not?|without|sans|pas de|aucun[e]?|sin|nessun[a]?|kein[e]?) .{0,24}(data|données|datos|dati|daten|breach|leak|fuite|vol)\b|не подтвержда\w+ утечк|漏[^、。\s]{0,8}(なし|確認されていない|ない)|유출 (없|아니)/i;
/** Said to be possible only, or still being looked into. */
const MAYBE_LEAK =
  /\b(possible|possibly|potential(ly)?|suspected|alleged(ly)?|may have been|might have been|could have|éventuelle?|possibles|posible|mogelijke?|mögliche?r?) .{0,24}(data|expos|leak|breach|access|stolen|fuite|vol|filtra|datalek|datenleck)|(漏|流出|不正な手)[^、。…·:|\s]{0,14}(有無|可能性|疑い|恐れ|おそれ)|유출.{0,8}(가능성|의혹|여부|추정)|(whether|si|ob) .{0,30}(data|données|datos|daten)/i;
export const kinds = (e) => {
  if (!['incident', 'apt', 'malware', 'report', 'advisory', 'kev'].includes(e.type)) return [];
  return read(KINDS, `${e.title ?? ''} ${e.type === 'incident' ? '' : (e.sum ?? '')}`).filter(
    (k) => k !== GIVEN[e.type] && !(k === 'leak' && NO_LEAK.test(e.title ?? '')),
  );
};
/** One part is established, another is still feared: the established part counts. */
const SURE =
  /漏[^、。\s]{0,6}を確認(?!中)|\bconfirm(s|ed)? .{0,40}(breach|leak|stolen|theft|data)|confirme .{0,40}(vol|fuite)/i;
/** "maybe" goes with a leak that nobody has established. */
export const hits = (title = '') => [
  ...(MAYBE_LEAK.test(title) && !NO_LEAK.test(title) && !SURE.test(title) ? ['maybe'] : []),
  ...read(HITS, title),
];
/** The doubt bears on the data only: "ransomware attack and possible data breach" reports an attack as a fact. */
const DATA_ONLY =
  /\b(possible|possibly|potential(ly)?|suspected|may have been|might have been|éventuelle?|mogelijke?) .{0,14}(data|expos|leak|breach|access|stolen|fuite|datalek).*|[^、。…·:|\s]*?(漏|流出|不正な手|유출)[^、。…·:|]{0,14}(可能性|疑い|恐れ|가능성|의혹).*/i;
const ATTACK =
  /cyber|ransom|rançon|attack|attaque|angriff|hack|pirat|intrusion|атак|サイバー|ランサム|不正アクセス|랜섬|공격|攻击|攻擊|勒索|επίθεσ|هجوم/i;
/** Reported as a fact, reported with a doubt, or denied by the organisation itself. */
export function standing(title = '') {
  if (DENIED.test(title)) return 'disputed';
  if (!DOUBTED.test(title)) return 'reported';
  const rest = `${title.replace(DATA_ONLY, ' ')} ${/\b(after|following|suite à|lors d.un|nach) (a |an |une? |the )?.*$/i.exec(title)?.[0] ?? ''}`;
  return ATTACK.test(rest) && !DOUBTED.test(rest) ? 'reported' : 'unverified';
}
