/**
 * Connectors written and tested on sample answers, but never yet seen working against the real service.
 * They stay off, and are shown as off, until their key is supplied or EXTRA_FEEDS=1 is set.
 */
import { date, indicator, ip4, link, list, text } from '../clean.mjs';
import { advisories } from './gov.mjs';

const abuse = {
  home: 'https://abuse.ch/',
  licence: 'abuse.ch terms (fair use, non-commercial)',
  key: 'ABUSECH_AUTH_KEY',
  every: 60,
};
const post = (env, body, type = 'application/json') => ({
  method: 'POST',
  body,
  headers: { 'auth-key': env.ABUSECH_AUTH_KEY, 'content-type': type },
  max: 30e6,
});
const pack = (items) => {
  if (!items.length) throw new Error('empty answer');
  return { data: items, n: items.length };
};
export const threatfox = {
  ...abuse,
  id: 'threatfox',
  name: 'abuse.ch ThreatFox',
  kind: 'ioc',
  hosts: ['threatfox-api.abuse.ch'],
  async run({ get, env, now }) {
    const j = await get(
      'https://threatfox-api.abuse.ch/api/v1/',
      post(env, JSON.stringify({ query: 'get_iocs', days: 1 })),
    );
    if (j.query_status !== 'ok') throw new Error(text(j.query_status, 60) || 'refused');
    return pack(
      list(j.data, 20000)
        .map((x) => ({
          x: indicator(x.ioc)?.value,
          tag: text(x.malware_printable, 60),
          at: date(String(x.first_seen).replace(' UTC', ''), now),
          c2: x.threat_type === 'botnet_cc',
          ip: ip4(String(x.ioc).split(':')[0]) || null,
        }))
        .filter((x) => x.x && x.at),
    );
  },
};
export const urlhaus = {
  ...abuse,
  id: 'urlhaus',
  name: 'abuse.ch URLhaus',
  kind: 'ioc',
  hosts: ['urlhaus-api.abuse.ch'],
  async run({ get, env, now }) {
    const j = await get('https://urlhaus-api.abuse.ch/v1/urls/recent/', {
      headers: { 'auth-key': env.ABUSECH_AUTH_KEY },
      max: 30e6,
    });
    if (j.query_status !== 'ok') throw new Error(text(j.query_status, 60) || 'refused');
    return pack(
      list(j.urls, 5000)
        .map((x) => ({
          x: indicator(x.url)?.value,
          tag: text(x.threat, 60),
          at: date(String(x.date_added).replace(' UTC', ''), now),
          ip: ip4(String(x.host)) || null,
        }))
        .filter((x) => x.x && x.at),
    );
  },
};
export const bazaar = {
  ...abuse,
  id: 'bazaar',
  name: 'abuse.ch MalwareBazaar',
  kind: 'ioc',
  hosts: ['mb-api.abuse.ch'],
  async run({ get, env, now }) {
    const j = await get(
      'https://mb-api.abuse.ch/api/v1/',
      post(env, 'query=get_recent&selector=time', 'application/x-www-form-urlencoded'),
    );
    if (j.query_status !== 'ok') throw new Error(text(j.query_status, 60) || 'refused');
    return pack(
      list(j.data, 2000)
        .map((x) => ({
          x: indicator(x.sha256_hash)?.value,
          tag: text(x.signature, 60) || 'malware',
          at: date(x.first_seen, now),
          ip: null,
        }))
        .filter((x) => x.x && x.at),
    );
  },
};
export const otx = {
  id: 'otx',
  name: 'AlienVault OTX',
  kind: 'report',
  home: 'https://otx.alienvault.com/',
  licence: 'OTX terms of use',
  key: 'OTX_API_KEY',
  every: 120,
  hosts: ['otx.alienvault.com'],
  async run({ get, env, now }) {
    const j = await get('https://otx.alienvault.com/api/v1/pulses/subscribed?limit=20', {
      headers: { 'x-otx-api-key': env.OTX_API_KEY },
      max: 40e6,
      ms: 60e3,
    });
    return pack(
      list(j.results, 50)
        .map((p) => ({
          id: `otx:${text(p.id, 40)}`,
          title: text(p.name, 180),
          at: date(p.created, now),
          url: link(`https://otx.alienvault.com/pulse/${encodeURIComponent(p.id)}`),
          ttp: list(p.attack_ids)
            .map((a) => a.id)
            .filter((t) => /^T\d{4}(\.\d{3})?$/.test(t)),
          ioc: [
            ...new Set(
              list(p.indicators, 3000)
                .map((x) => indicator(x.indicator))
                .filter((x) => x && x.kind !== 'cve')
                .map((x) => x.value),
            ),
          ],
        }))
        .filter((p) => p.title && p.ioc.length),
    );
  },
};
/** Addresses most reported to AbuseIPDB. Free key, five readings a day; used as one opinion among others. */
export const abuseipdb = {
  id: 'abuseipdb',
  name: 'AbuseIPDB',
  kind: 'ioc',
  home: 'https://www.abuseipdb.com/',
  licence: 'AbuseIPDB terms (free tier)',
  key: 'ABUSEIPDB_KEY',
  every: 360,
  hosts: ['api.abuseipdb.com'],
  quota: '5 / 24 h',
  async run({ get, env, now }) {
    const j = await get('https://api.abuseipdb.com/api/v2/blacklist?confidenceMinimum=90&limit=10000', {
      headers: { key: env.ABUSEIPDB_KEY, accept: 'application/json' },
      max: 10e6,
      ms: 60e3,
    });
    return pack(
      list(j.data, 10000)
        .map((x) => ({
          x: ip4(String(x.ipAddress)) || null,
          tag: '',
          at: date(x.lastReportedAt, now),
          ip: ip4(String(x.ipAddress)) || null,
        }))
        .filter((x) => x.x && x.at),
    );
  },
};
const blog = (i, name, home, url, own, tested) => ({
  ...advisories(
    {
      id: i,
      name,
      home,
      licence: 'Title and link only',
      hosts: [...new Set([new URL(url).hostname, ...own])],
      own,
      urls: [url],
      lang: 'en',
      every: 120,
    },
    () => 'medium',
  ),
  untested: tested === false,
});
export const blogs = [
  blog(
    'certeu',
    'CERT-EU',
    'https://cert.europa.eu/',
    'https://cert.europa.eu/publications/security-advisories-rss',
    ['cert.europa.eu'],
    true,
  ),
  blog(
    'gti',
    'Google Threat Intelligence',
    'https://cloud.google.com/blog/topics/threat-intelligence',
    'https://cloudblog.withgoogle.com/topics/threat-intelligence/rss/',
    ['cloud.google.com', 'cloudblog.withgoogle.com'],
  ),
  blog('fortiguard', 'FortiGuard Labs', 'https://www.fortiguard.com/', 'https://www.fortiguard.com/rss/ir.xml', [
    'www.fortiguard.com',
    'fortiguard.fortinet.com',
    'filestore.fortinet.com',
  ]),
];
/** Studied and deliberately not connected. */
export const refused = [
  { id: 'socradar', name: 'SOCRadar', home: 'https://socradar.io/', why: 'paid', api: 1 },
  { id: 'greynoise', name: 'GreyNoise', home: 'https://www.greynoise.io/', why: 'lookup', api: 1 },
  { id: 'virustotal', name: 'VirusTotal', home: 'https://www.virustotal.com/', why: 'vt', api: 1 },
  { id: 'kaspersky', name: 'Kaspersky Cyberthreat Map', home: 'https://cybermap.kaspersky.com/', why: 'private' },
  { id: 'openphish', name: 'OpenPhish', home: 'https://openphish.com/', why: 'terms' },
  { id: 'tsa', name: 'TSA Algérie', home: 'https://www.tsa-algerie.com/', why: 'copy' },
  { id: 'gdelt', name: 'GDELT', home: 'https://www.gdeltproject.org/', why: 'noise' },
  { id: 'ioda', name: 'IODA', home: 'https://ioda.inetintel.cc.gatech.edu/', why: 'rights' },
  { id: 'c2tracker', name: 'C2-Tracker', home: 'https://github.com/montysecurity/C2-Tracker', why: 'ended' },
];
