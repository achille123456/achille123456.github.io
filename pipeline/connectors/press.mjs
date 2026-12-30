/** Cyber news: specialised media, researchers and CERTs. Only the title, the date and the link are kept. */
import { cves, date, feed, id, link, text } from '../clean.mjs';
import { locateText } from '../world/news.mjs';

/** First match gives the main subject; an article keeps three at most. */
export const SUBJECTS = {
  ransomware: /ransom|rançon|lockbit|qilin|akira|extortion|extorsion/i,
  breach:
    /breach|\bleak(s|ed|ing)?\b|stolen|data theft|expos(es|ed)|exfiltrat|fuite|vol de donn|données (volées|personnelles)/i,
  apt: /\bAPT ?-?\d+|\bUNC\d+|state-(sponsored|backed)|nation-state|espionage|espionnage|cyberespion|lazarus|typhoon|kimsuky|sandworm|turla|muddywater|charming kitten/i,
  vuln: /CVE-\d|vulnerab|vulnérab|zero[- ]day|0-day|\bflaws?\b|\bpatch|\bRCE\b|exploit|faille|correctif|security update/i,
  phishing: /phish|smish|quish|hameçon|\bscam|\bBEC\b|social engineering|arnaque|escroquer/i,
  ddos: /ddos|denial[- ]of[- ]service|déni de service/i,
  infra:
    /critical infrastructure|infrastructures? critique|power grid|\bSCADA\b|\bICS\b|\bOT\b|water (utility|system)|hospital|hôpita|energy sector|railway|airport|aéroport|telecom/i,
  malware:
    /malware|botnet|trojan|stealer|backdoor|loader|rootkit|spyware|\bworm\b|\bRAT\b|cheval de troie|logiciel (espion|malveillant)/i,
  supply:
    /supply[- ]chain|chaîne d.approvisionnement|\b(npm|pypi|rubygems|nuget)\b|malicious (package|extension|library)|paquets? malveillant|typosquat|dependency confusion/i,
  attack:
    /cyber-?att?a(ck|que)|\bhack(ed|ers?|ing|s)?\b|\battackers?\b|threat actors?|cyber ?crim|pirat|intrusion|défigur|intruders?|credential theft|attacks? (on|against|targeting)|brute[- ]force/i,
  law: /arrest|sentenc|indict|extradit|police|europol|interpol|\bFBI\b|sanction|\bcourt\b|justice|condamn|\bCNIL\b|regulat|legislat|\blaw\b/i,
};
export const subjects = (s) =>
  Object.keys(SUBJECTS)
    .filter((k) => SUBJECTS[k].test(s))
    .slice(0, 3);

const DAY = 864e5;
const press = (i, name, home, urls, own, o = {}) => ({
  id: i,
  name,
  home,
  kind: 'news',
  licence: 'Title and link only',
  lang: 'en',
  every: 30,
  hosts: [...new Set([...urls.map((u) => new URL(u).hostname), ...own])],
  urls,
  ...o,
  async run({ get, now, state }) {
    // Feeds are short: what was read before is remembered for two months.
    const by = new Map((state[i]?.data ?? []).filter((x) => Date.parse(x.at) > now - 60 * DAY).map((x) => [x.id, x]));
    let n = 0;
    for (const u of urls)
      for (const x of feed(await get(u, { as: 'text', max: 8e6 }), 80)) {
        const title = text(x.title, 200),
          url = link(x.link),
          at = date(x.date, now);
        if (title.length < 8 || !url || !at) continue;
        const h = new URL(url).hostname;
        if (!own.some((d) => h === d || h.endsWith(`.${d}`))) continue;
        n++;
        if (Date.parse(at) < now - 60 * DAY) continue;
        const body = text(x.body, 400),
          k = id('nw', url);
        by.set(k, {
          id: k,
          title,
          url: url.replace(/[?#].*$/, ''),
          at,
          lang: o.lang ?? 'en',
          cat: subjects(title).length ? subjects(title) : subjects(body).slice(0, 2),
          cc: locateText(o.lang ?? 'en', title),
          cves: cves(`${title} ${body}`).slice(0, 6),
        });
      }
    if (!n) throw new Error('empty feed');
    return { data: [...by.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 700), n };
  },
});
export const PRESS = [
  press(
    'thn',
    'The Hacker News',
    'https://thehackernews.com/',
    ['https://feeds.feedburner.com/TheHackersNews'],
    ['thehackernews.com'],
  ),
  press(
    'bleeping',
    'BleepingComputer',
    'https://www.bleepingcomputer.com/',
    ['https://www.bleepingcomputer.com/feed/'],
    ['bleepingcomputer.com'],
  ),
  press(
    'krebs',
    'Krebs on Security',
    'https://krebsonsecurity.com/',
    ['https://krebsonsecurity.com/feed/'],
    ['krebsonsecurity.com'],
  ),
  press(
    'secweek',
    'SecurityWeek',
    'https://www.securityweek.com/',
    ['https://www.securityweek.com/feed/'],
    ['securityweek.com'],
  ),
  press('record', 'The Record', 'https://therecord.media/', ['https://therecord.media/feed'], ['therecord.media']),
  press(
    'darkread',
    'Dark Reading',
    'https://www.darkreading.com/',
    ['https://www.darkreading.com/rss.xml'],
    ['darkreading.com'],
  ),
  press('cyberscoop', 'CyberScoop', 'https://cyberscoop.com/', ['https://cyberscoop.com/feed/'], ['cyberscoop.com']),
  press('zataz', 'ZATAZ', 'https://www.zataz.com/', ['https://www.zataz.com/feed/'], ['zataz.com'], { lang: 'fr' }),
  press(
    'ncsc',
    'NCSC (UK)',
    'https://www.ncsc.gov.uk/',
    [
      'https://www.ncsc.gov.uk/api/1/services/v1/news-rss-feed.xml',
      'https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml',
    ],
    ['ncsc.gov.uk'],
    { every: 120, body: 1 },
  ),
  press(
    'certeucti',
    'CERT-EU (threat intelligence)',
    'https://cert.europa.eu/',
    ['https://cert.europa.eu/publications/threat-intelligence-rss'],
    ['cert.europa.eu'],
    { every: 240, body: 1, parent: 'certeu' },
  ),
  press(
    'msrc',
    'Microsoft Security',
    'https://www.microsoft.com/en-us/security/blog/',
    ['https://www.microsoft.com/en-us/security/blog/feed/'],
    ['microsoft.com'],
    { every: 120, body: 1 },
  ),
  press(
    'talosblog',
    'Cisco Talos (blog)',
    'https://blog.talosintelligence.com/',
    ['https://blog.talosintelligence.com/rss/'],
    ['talosintelligence.com'],
    { every: 120, body: 1, parent: 'talos' },
  ),
  press(
    'u42blog',
    'Unit 42 (blog)',
    'https://unit42.paloaltonetworks.com/',
    ['https://unit42.paloaltonetworks.com/feed/'],
    ['paloaltonetworks.com'],
    { every: 120, body: 1, parent: 'unit42' },
  ),
  press(
    'securelist',
    'Securelist (Kaspersky)',
    'https://securelist.com/',
    ['https://securelist.com/feed/'],
    ['securelist.com'],
    { every: 120, body: 1 },
  ),
];
