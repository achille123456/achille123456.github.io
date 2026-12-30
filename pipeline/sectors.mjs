/** Sector of an organisation read in its own name, when no source gives it. Only words that leave no doubt. */
const WORDS = [
  [
    'Healthcare',
    /\b(hospitals?|h[oôó]pita(l|ux)|hospitalier|clini(c|cs|que|ques|ca|cas|k|ken)|medical|m[eé]dica(l|le|o|a)|health(care)?|sant[eé]|salud|sa[uú]de|pharma\w*|dental|zahn\w*|krankenhaus|klinikum|ambulance|nursing|patholog\w+|radiolog\w+|hospice)\b/i,
  ],
  [
    'Education',
    /\b(universit\w*|universidad\w*|college|schools?|school district|[eé]cole|lyc[eé]e|coll[eè]ge|hochschule|academ(y|ies|ia|ie)|institute of technology|escuela|escola|faculty|campus)\b/i,
  ],
  [
    'Government & Defense',
    /\b(city of|town of|village of|county( of)?|municipal\w*|mairie|ville de|commune de|m[eé]tropole|minist(ry|[eè]re|erio)|department of|government|gouvernement|gemeente|gemeinde|stadt|landkreis|council|prefeitura|ayuntamiento|police|sheriff|parliament|embassy|army|tribunal|court)\b/i,
  ],
  [
    'Financial Services',
    /\b(bank|banque|banco|bankasi|credit union|insurance|assurances?|seguros|capital|financ(e|es|ial|i[eè]re)|mortgage|investments?|accountan(ts?|cy)|cpas?|brokerage|pension)\b/i,
  ],
  [
    'Energy & Utilities',
    /\b(energy|[eé]nergie|energ[ií]a|electric(ity|al co\w*)?|power|water|eau|utilit(y|ies)|oil|petrol\w*|p[eé]trol\w*|gas|gaz|pipeline|nuclear|solar|stadtwerke|namwater)\b/i,
  ],
  [
    'Transportation',
    /\b(airport|a[eé]roport|airlines?|airways|railways?|rail|port of|port authority|logisti(cs|que|k|ca)|transport\w*|shipping|freight|trucking|spedition|transit|metro)\b/i,
  ],
  ['Hospitality', /\b(hotels?|resorts?|casino|restaurants?)\b/i],
  [
    'Technology',
    /\b(software|technolog(y|ies)|cloud|telecom\w*|semiconductor|electronics|micro ?electronics|data ?cent(er|re)|informatique|systems?)\b/i,
  ],
  [
    'Manufacturing',
    /\b(manufactur\w+|industri(es|al|e)|steel|automotive|motors?|chemicals?|plastics?|aerospace|maschinenbau|packaging)\b/i,
  ],
  ['Retail & E-Commerce', /\b(retail|supermarkets?|stores?|super ?mart|mart)\b/i],
];
export const guess = (name) => WORDS.find(([, re]) => re.test(name ?? ''))?.[0] ?? null;
/** Services a country cannot do without for long. */
export const ESSENTIAL = new Set(['Healthcare', 'Energy & Utilities', 'Transportation', 'Government & Defense']);
/** Sectors that run machines and plants. */
export const INDUSTRY = new Set([
  'Manufacturing',
  'Energy & Utilities',
  'Transportation',
  'Agriculture and Food Production',
]);
