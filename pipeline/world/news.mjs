/** World headlines: title, time, publisher and link. The article is read on the publisher's site. */
import capitals from '../../src/data/capitals.mjs';
import { read } from './read.mjs';

// [name, feed, domains its links may lead to]: a hijacked feed cannot send readers anywhere else.
const UN = (l) => ['UN News', `https://news.un.org/feed/subscribe/${l}/news/all/rss.xml`, ['un.org']];
const F24 = (l) => ['France 24', `https://www.france24.com/${l}/rss`, ['france24.com']];
export const FEEDS = {
  en: [
    ['BBC', 'https://feeds.bbci.co.uk/news/world/rss.xml', ['bbc.co.uk', 'bbc.com']],
    ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml', ['aljazeera.com']],
    ['The Guardian', 'https://www.theguardian.com/world/rss', ['theguardian.com']],
    ['DW', 'https://rss.dw.com/rdf/rss-en-world', ['dw.com']],
    F24('en'),
    UN('en'),
  ],
  fr: [
    F24('fr'),
    ['RFI', 'https://www.rfi.fr/fr/monde/rss', ['rfi.fr']],
    ['Le Monde', 'https://www.lemonde.fr/international/rss_full.xml', ['lemonde.fr']],
    ['franceinfo', 'https://www.francetvinfo.fr/monde.rss', ['francetvinfo.fr', 'franceinfo.fr']],
    UN('fr'),
  ],
  ar: [
    F24('ar'),
    ['BBC', 'https://feeds.bbci.co.uk/arabic/rss.xml', ['bbc.co.uk', 'bbc.com']],
    ['DW', 'https://rss.dw.com/rdf/rss-ar-all', ['dw.com']],
    UN('ar'),
  ],
};

const ENT = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  ccedil: 'ç',
};
const decode = (s) =>
  s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  });
// Control characters and direction overrides could make a headline read as something else.
const HIDDEN = /[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;
/** Everything below scans forward only: a hostile feed must not be able to stall the server. */
function unwrap(s) {
  let out = '',
    i = 0;
  for (;;) {
    const a = s.indexOf('<![CDATA[', i);
    if (a < 0) return out + s.slice(i);
    const b = s.indexOf(']]>', a);
    if (b < 0) return out + s.slice(i, a);
    out += s.slice(i, a) + s.slice(a + 9, b);
    i = b + 3;
  }
}
const text = (s = '') =>
  decode(decode(unwrap(s)).replace(/<[^<>]*>/g, ' '))
    .replace(HIDDEN, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toWellFormed();
/** Start of the element's content and end of the element, from position i on. */
function element(x, name, i = 0) {
  while ((i = x.indexOf(`<${name}`, i)) >= 0 && !/^[\s>]/.test(x.charAt(i + name.length + 1))) i++;
  if (i < 0) return null;
  const a = x.indexOf('>', i),
    b = a < 0 ? -1 : x.indexOf(`</${name}>`, a);
  return b < 0 ? null : [a + 1, b];
}
const tag = (x, name) => {
  const e = element(x, name);
  return e ? x.slice(e[0], Math.min(e[1], e[0] + 2e4)) : undefined;
};
function link(raw, domains) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (
    !/^https?:$/.test(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    !domains.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`))
  )
    return null;
  u.protocol = 'https:';
  u.search = u.hash = '';
  return u.href;
}

export function parseRSS(xml, src, domains, now = Date.now()) {
  const out = [];
  for (let n = 0, e, i = 0; n < 200 && (e = element(xml, 'item', i)); n++) {
    i = e[1];
    const x = xml.slice(e[0], Math.min(e[1], e[0] + 1e5));
    const title = text(tag(x, 'title')),
      url = link(text(tag(x, 'link') ?? tag(x, 'guid')), domains),
      t = Date.parse(text(tag(x, 'pubDate') ?? tag(x, 'dc:date')));
    if (title.length < 8 || !url || !(t > now - 3 * 864e5)) continue;
    out.push({
      t: Math.min(t, now),
      title: title.slice(0, 220).toWellFormed(),
      url,
      src,
      d: text(tag(x, 'description')).slice(0, 240),
    });
  }
  return out;
}

// Names the country list alone would miss: demonyms, leaders' seats, common short forms.
const ALIAS = {
  US: 'usa|trump|white house|pentagon|washington|american[os]?|americains?|estadounidenses?|maison blanche|casa blanca|casa branca|etats-unis|estados unidos|ee\\.? ?uu\\.?|eua',
  GB: 'uk|britain|british|londres|london|royaume-uni|britanniques?|reino unido|britanic[oa]s?|starmer',
  RU: 'russians?|russes?|rus[oa]s?|moscow|moscou|moscu|kremlin|putin|poutine',
  UA: 'ukrainians?|ukrainiens?|ukrainienne|ucranian[oa]s?|kyiv|kiev|zelens?k[yi]y?',
  IL: 'israelis?|israelien(?:ne)?s?|netanyahu|tel aviv',
  PS: 'gaza|palestinians?|palestinien(?:ne)?s?|palestin[oa]s?|palestina|palestine|west bank|cisjordanie|cisjordania|hamas',
  IR: 'iranians?|iranien(?:ne)?s?|iranies?|tehran|teheran|teera',
  CN: 'chinese|chinois(?:e|es)?|chin[oa]s?|chines(?:a|es)?|beijing|pekin|pequim|xi jinping',
  TW: 'taiwanese|taipei',
  KR: 'south korean?s?|coree du sud|corea del sur|coreia do sul|seoul|seul',
  KP: 'north korean?s?|coree du nord|corea del norte|coreia do norte|pyongyang|kim jong un',
  JP: 'japanese|japonais(?:e|es)?|japones(?:a|es)?|tokyo|tokio',
  IN: 'indians?|delhi|modi',
  PK: 'pakistani[s]?|islamabad',
  FR: 'french|francais(?:e|es)?|frances(?:a|es)?|macron|paris',
  DE: 'germans?|allemand(?:e|s|es)?|aleman(?:a|es)?|alema[eo]s?|berlin|berlim|merz',
  ES: 'spanish|espagnol(?:e|s|es)?|madrid|sanchez',
  IT: 'italians?|italien(?:ne)?s?|italian[oa]s?|rome|roma|meloni',
  VA: 'pope|vatican|pape|vaticano|papa leon|papa leao',
  TR: 'turkish|turkiye|erdogan|ankara|turcs?|turc[oa]s?|turquie',
  SY: 'syrians?|syrien(?:ne)?s?|damascus|damas',
  LB: 'lebanese|libanais(?:e|es)?|libanes(?:a|es)?|beirut|beyrouth|hezbollah',
  YE: 'yemeni[s]?|houthis?',
  SA: 'saudis?|saoudien(?:ne)?s?|riyadh|riyad',
  VE: 'venezuelans?|venezuelien(?:ne)?s?|venezolan[oa]s?|venezuelan[oa]s?|caracas|maduro',
  BR: 'brazilians?|bresilien(?:ne)?s?|brasilen[oa]s?|brasileir[oa]s?|lula|brasilia',
  MX: 'mexicans?|mexicain(?:e|s|es)?|mexican[oa]s?|sheinbaum',
  AR: 'argentin(?:e|es|s|os|as)?|milei|buenos aires',
  CO: 'colombians?|colombien(?:ne)?s?|colombian[oa]s?|bogota',
  CU: 'cubans?|cubain(?:e|s|es)?|cuban[oa]s?|havana|la havane',
  CA: 'canadians?|canadien(?:ne)?s?|canadienses?|ottawa|carney',
  AU: 'australians?|australien(?:ne)?s?|sydney|melbourne',
  SD: 'sudanese|soudanais(?:e|es)?|khartoum|darfur|darfour|el-?fasher',
  CD: 'dr congo|rd congo|r\\. ?d\\. ?congo|drc|rdc|congolese|congolais(?:e|es)?|kinshasa|goma',
  EG: 'egyptians?|egyptien(?:ne)?s?|cairo',
  MA: 'moroccans?|marocain(?:e|s|es)?|rabat',
  DZ: 'algerians?|algerien(?:ne)?s?|alger',
  NG: 'nigerians?|abuja|lagos',
  ZA: 'south africans?|sud-africain(?:e|s|es)?|pretoria|johannesburg',
  AF: 'afghans?|taliban|kabul|kaboul',
  GL: 'greenlanders?|groenland|groenlandia',
  BE: 'brussels|bruxelles|bruselas|bruxelas',
  PL: 'polish|polonais(?:e|es)?|warsaw|varsovie',
  NL: 'dutch|neerlandais(?:e|es)?|the hague|la haye',
  SE: 'swedish|suedois(?:e|es)?',
  GR: 'greek|grecs?|grecques?|athens',
  PH: 'philippines|filipino|manila',
  ID: 'indonesians?|jakarta',
  TH: 'thai|bangkok',
  MM: 'burma|birmanie|birmania',
  BD: 'bangladeshi|dhaka',
};
/** What Arabic headlines write for these countries. */
const ARABIC = {
  US: 'امريكا|ترامب|واشنطن|البيت الابيض|الامريكي\\p{L}*|الاميركي\\p{L}*',
  GB: 'بريطانيا|لندن|البريطاني\\p{L}*',
  RU: 'موسكو|الكرملين|بوتين|الروسي\\p{L}*',
  UA: 'كييف|زيلينسكي|الاوكراني\\p{L}*',
  IL: 'نتانياهو|نتنياهو|تل ابيب|الاسرائيلي\\p{L}*',
  PS: 'غزة|فلسطين|الفلسطيني\\p{L}*|الضفة الغربية|حماس',
  IR: 'طهران|الايراني\\p{L}*',
  CN: 'بكين|الصيني\\p{L}*',
  FR: 'باريس|ماكرون|الفرنسي\\p{L}*',
  DE: 'برلين|الالماني\\p{L}*',
  TR: 'انقرة|اردوغان|التركي\\p{L}*',
  LB: 'بيروت|حزب الله|اللبناني\\p{L}*',
  SY: 'دمشق|السوري\\p{L}*',
  IQ: 'بغداد|العراقي\\p{L}*',
  YE: 'صنعاء|الحوثي\\p{L}*|اليمني\\p{L}*',
  EG: 'القاهرة|المصري\\p{L}*',
  SD: 'الخرطوم|الفاشر|السوداني\\p{L}*',
  DZ: 'الجزائري\\p{L}*',
  MA: 'الرباط|المغربي\\p{L}*',
  TN: 'التونسي\\p{L}*',
  LY: 'طرابلس|بنغازي|الليبي\\p{L}*',
  SA: 'السعودية|الرياض|السعودي\\p{L}*',
  AE: 'الامارات|دبي|ابوظبي',
  // The name of the country is also the word "financial".
  ML: 'باماكو',
};
const plain = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u0655]/g, '')
    .toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = {};
function matchers(lang) {
  if (cache[lang]) return cache[lang];
  const names = new Intl.DisplayNames([lang], { type: 'region' }),
    list = [];
  for (const cc of Object.keys(capitals)) {
    const name = names.of(cc) ?? cc;
    const alt = [
      lang === 'ar' ? ARABIC[cc] : ALIAS[cc],
      lang !== 'ar' || cc !== 'ML' ? esc(plain(name.replace(/\s*\(.*\)/, ''))) : '',
    ]
      .filter(Boolean)
      .join('|');
    // In Arabic, "and", "in" and "to" are written in one piece with the name that follows.
    const stuck = lang === 'ar' ? '[وفبكل]{0,2}' : '';
    list.push([cc, new RegExp(`(?<![\\p{L}\\d])${stuck}(?:${alt})(?![\\p{L}\\d])`, 'u')]);
  }
  return (cache[lang] = list);
}
/** Country named first in the headline (or, failing that, in the summary). */
export function locateText(lang, ...texts) {
  for (const s of texts) {
    if (!s) continue;
    const q = plain(s.replace(/\bU\.?S\.?(?![\p{L}\d])/gu, 'usa')).replace(/indian ocean|tour de france/g, '');
    let best = null,
      pos = Infinity;
    for (const [cc, re] of matchers(lang)) {
      const i = q.search(re);
      if (i >= 0 && i < pos) {
        pos = i;
        best = cc;
      }
    }
    if (best) return best;
  }
  return null;
}

export async function getNews(lang, { limit = 90, log } = {}) {
  const feeds = FEEDS[lang] ?? FEEDS.en;
  const got = await Promise.allSettled(
    feeds.map(async ([src, url, domains]) => {
      const xml = await read(url, {
        as: 'text',
        headers: { accept: 'application/rss+xml, application/xml, text/xml, */*' },
      });
      const items = parseRSS(xml, src, domains)
        .sort((a, b) => b.t - a.t)
        .slice(0, 28);
      if (!items.length) throw new Error(`${src} empty`);
      return items;
    }),
  );
  got.forEach((g, i) =>
    log?.(
      feeds[i][0],
      g.status === 'fulfilled' ? g.value.length : String(g.reason?.cause?.message ?? g.reason?.message),
    ),
  );
  const seen = new Set(),
    items = [];
  for (const n of got.flatMap((g) => (g.status === 'fulfilled' ? g.value : [])).sort((a, b) => b.t - a.t)) {
    const key = plain(n.title).slice(0, 60);
    if (seen.has(key) || seen.has(n.url)) continue;
    seen.add(key);
    seen.add(n.url);
    const { d, ...rest } = n;
    // French punctuation never starts a line
    if (lang === 'fr') rest.title = rest.title.replace(/ (?=[:;?!»%])/g, '\u00a0').replace(/« /g, '«\u00a0');
    items.push({ ...rest, cc: locateText(lang, n.title, d) });
    if (items.length >= limit) break;
  }
  return { at: Date.now(), lang, ok: got.filter((g) => g.status === 'fulfilled').length, of: feeds.length, items };
}
