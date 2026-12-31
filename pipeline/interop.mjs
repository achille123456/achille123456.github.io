/**
 * The same data in the formats other tools read: STIX 2.1, a MISP feed, ECS lines and CSV tables for a SIEM.
 * Worked out from the public files only, so that nothing private can end up in them. No claim made by criminals is here,
 * and an address is never presented as belonging to a State or a group on its location alone.
 */
import { createHash } from 'node:crypto';
import { indicator } from './indicator.mjs';
import { bundle, crew, family, flaw, indicators, relation, report, uid } from './stix.mjs';

const DAY = 864e5;
const LAB = {
    talos: ['Cisco Talos', 90],
    unit42: ['Unit 42', 88],
    eset: ['ESET Research', 90],
    otx: ['AlienVault OTX', 55],
  },
  full = (d) => (d?.length === 10 ? `${d}T00:00:00.000Z` : d?.length === 14 ? `${d.slice(0, 13)}:00:00.000Z` : d);
/** `2026-03-04T14Z`, the short form of the files, as a full date. */
const date = (d, or) => {
  const x = new Date(full(d) ?? NaN);
  return Number.isNaN(+x) ? or : x.toISOString();
};
export const COLLECTIONS = [
  [
    'reports',
    'Research reports and their indicators',
    'Reports of the last 90 days, with indicators, groups, malware and flaws.',
  ],
  ['c2', 'Command and control servers', 'Servers in the public lists read here, with a confidence for each.'],
  ['vulnerabilities', 'Exploited vulnerabilities', 'Flaws whose exploitation is proven, listed in the last 365 days.'],
];

// ── STIX ──────────────────────────────────────────────────────────────────
async function papers(list, actors, flaws, at) {
  const out = [];
  for (const r of list) {
    const [src, conf] = LAB[r.src] ?? [r.src, 50],
      signs = await indicators((r.ioc ?? []).map((v) => ({ v, from: r.at, why: r.title, src, url: r.url, conf }))),
      who = await Promise.all((r.act ?? []).flatMap((id) => actors.get(id) ?? []).map((a) => crew(a, a.mod ?? r.at))),
      mal = await Promise.all((r.mal ?? []).map((m) => family(m, r.at))),
      cve = await Promise.all((r.v ?? []).map((c) => flaw(flaws.get(c) ?? { c, w: c, pub: r.at }))),
      links = [];
    // The report says which malware or group its indicators point to only when it names a single one.
    const target = mal.length === 1 ? mal[0] : !mal.length && who.length === 1 ? who[0] : null;
    if (target)
      for (const s of signs) links.push(await relation(s, target, 'indicates', r.at, { conf, src, url: r.url }));
    const on = [...signs, ...who, ...mal, ...cve, ...links];
    out.push(...on, ...(await report({ name: r.title, at: r.at, url: r.url, src, kind: 'threat-report' }, on)));
  }
  return bundle(out, `reports ${at}`);
}
async function servers(list, at) {
  const out = [],
    tools = new Map();
  for (const x of list) {
    const [s] = await indicators([
      {
        v: x.v,
        from: x.first,
        why: `${x.tool} command and control server${x.port ? `, port ${x.port}` : ''}`,
        src: x.src,
        conf: x.conf,
        // One list alone is a reason to look, not a verdict.
        type: x.conf >= 75 ? 'malicious-activity' : 'anomalous-activity',
      },
    ]);
    if (!s) continue;
    if (!tools.has(x.tool)) tools.set(x.tool, await family(x.tool, '2026-12-01'));
    const m = tools.get(x.tool);
    out.push(s, m, await relation(s, m, 'indicates', x.first, { conf: x.conf, src: x.src }));
  }
  return bundle(out, `c2 ${at}`);
}

// ── MISP ──────────────────────────────────────────────────────────────────
const TYPE = { ip: 'ip-dst', domain: 'domain', url: 'url', md5: 'md5', sha1: 'sha1', sha256: 'sha256' },
  SHELF = { ip: 'Network activity', domain: 'Network activity', url: 'Network activity' },
  ORG = { name: 'Tellurion', uuid: '' };
const bare = (id) => id.slice(id.indexOf('--') + 2),
  secs = (d) => String(Math.floor(Date.parse(d) / 1000));
async function event({ key, info, at, level, link, signs, tags }) {
  ORG.uuid ||= bare(await uid('identity', 'Tellurion'));
  const attrs = [];
  for (const s of signs) {
    const x = indicator(s.v);
    if (!x || !TYPE[x.kind]) continue;
    attrs.push({
      uuid: bare(await uid('misp-attribute', `${key} ${x.value}`)),
      type: TYPE[x.kind],
      category: SHELF[x.kind] ?? 'Payload delivery',
      value: x.value,
      comment: s.why,
      // Off for what one list alone says: MISP then shows it without making detection rules out of it.
      to_ids: s.conf >= 75,
      disable_correlation: false,
      timestamp: secs(date(s.from, at)),
    });
  }
  if (link)
    attrs.push({
      uuid: bare(await uid('misp-attribute', `${key} link`)),
      type: 'link',
      category: 'External analysis',
      value: link,
      comment: '',
      to_ids: false,
      disable_correlation: true,
      timestamp: secs(at),
    });
  return {
    uuid: bare(await uid('misp-event', key)),
    info,
    date: at.slice(0, 10),
    timestamp: secs(
      attrs.reduce(
        (m, a) => (Number(a.timestamp) * 1000 > Date.parse(m) ? new Date(a.timestamp * 1000).toISOString() : m),
        at,
      ),
    ),
    analysis: '2',
    threat_level_id: level,
    published: true,
    publish_timestamp: secs(at),
    distribution: '3',
    Orgc: { ...ORG },
    Tag: ['tlp:clear', ...tags].map((name) => ({ name, colour: '#0a8a50' })),
    Attribute: attrs,
  };
}

// ── tables ────────────────────────────────────────────────────────────────
/** A cell that starts like a formula would be run by a spreadsheet. */
const cell = (v) => {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const csv = (rows) => `${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
const level = (n) => (n >= 80 ? 'High' : n >= 50 ? 'Medium' : 'Low');
/** Elastic Common Schema 8, fields `threat.indicator.*`. */
function ecs(s, at) {
  const x = indicator(s.v),
    t = {
      confidence: level(s.conf),
      description: s.why,
      first_seen: date(s.from, at),
      provider: s.src,
      ...(s.url ? { reference: s.url } : {}),
      marking: { tlp: 'CLEAR' },
    };
  if (x.kind === 'ip') Object.assign(t, { type: x.value.includes(':') ? 'ipv6-addr' : 'ipv4-addr', ip: x.value });
  else if (x.kind === 'domain') Object.assign(t, { type: 'domain-name', url: { domain: x.value } });
  else if (x.kind === 'url') Object.assign(t, { type: 'url', url: { full: x.value } });
  else Object.assign(t, { type: 'file', file: { hash: { [x.kind]: x.value } } });
  return JSON.stringify({
    '@timestamp': at,
    ecs: { version: '8.17.0' },
    event: { kind: 'enrichment', category: ['threat'], type: ['indicator'], dataset: 'tellurion.indicators' },
    threat: { feed: { name: 'Tellurion' }, indicator: t },
    ...(s.tool ? { tags: [s.tool] } : {}),
  });
}

/** @param {Record<string, any>} v1 the public files, by name */
export async function interop(v1) {
  const at = v1['summary.json'].at,
    ago = (d) => new Date(Date.parse(at) - d * DAY).toISOString(),
    actors = new Map(v1['actors.json'].actors.map((a) => [a.id, a])),
    vulns = v1['vulns.json'].vulns,
    flaws = new Map(vulns.map((v) => [v.c, v])),
    told = v1['campaigns.json'].reports.filter((r) => r.at >= ago(90).slice(0, 10) && r.ioc?.length),
    c2 = [
      ...v1['infra.json'].c2
        .filter((x) => indicator(x.v))
        .reduce((m, x) => {
          // Only one of the two lists says whether the server still answers.
          const [src, conf] = 'on' in x ? ['abuse.ch Feodo Tracker', x.on ? 88 : 55] : ['C2IntelFeeds', 65],
            old = m.get(x.v),
            first = date(x.first, at);
          return m.set(
            x.v,
            old && old.src !== src
              ? {
                  ...old,
                  src: `${old.src}, ${src}`,
                  conf: Math.min(99, Math.max(old.conf, conf) + 15),
                  first: old.first < first ? old.first : first,
                }
              : (old ?? { ...x, first, src, conf }),
          );
        }, new Map())
        .values(),
    ],
    used = vulns
      .filter((v) => (v.k || v.eu) && (v.a ?? v.eu?.[1] ?? '') >= ago(365).slice(0, 10))
      .sort((a, b) => ((a.a ?? a.eu?.[1]) < (b.a ?? b.eu?.[1]) ? 1 : -1));
  const signs = new Map();
  for (const r of told) {
    const [src, conf] = LAB[r.src] ?? [r.src, 50];
    for (const v of r.ioc) {
      const x = indicator(v);
      if (x && x.kind !== 'cve' && !signs.has(x.value))
        signs.set(x.value, { v: x.value, kind: x.kind, from: r.at, why: r.title, src, url: r.url, conf });
    }
  }
  for (const x of c2) {
    const old = signs.get(x.v);
    signs.set(x.v, {
      v: x.v,
      kind: indicator(x.v).kind,
      from: x.first,
      why: `${x.tool} command and control server`,
      src: old ? `${old.src}, ${x.src}` : x.src,
      url: old?.url,
      tool: x.tool,
      port: x.port,
      // Two sources that agree are worth more than either.
      conf: old ? Math.min(99, Math.max(old.conf, x.conf) + 10) : x.conf,
    });
  }
  const all = [...signs.values()],
    events = [];
  for (const r of told) {
    const [src, conf] = LAB[r.src] ?? [r.src, 50];
    events.push(
      await event({
        key: r.id,
        info: `${src}: ${r.title}`,
        at: date(r.at, at),
        level: '2',
        link: r.url,
        signs: r.ioc.map((v) => ({ v, from: r.at, why: '', conf })),
        tags: ['type:OSINT'],
      }),
    );
  }
  events.push(
    await event({
      key: 'c2',
      info: 'Command and control servers in public lists',
      at,
      level: '3',
      signs: c2.map((x) => ({ v: x.v, from: x.first, why: `${x.tool}, confidence ${x.conf}/100`, conf: x.conf })),
      tags: ['type:OSINT'],
    }),
  );
  const kept = events.filter((e) => e.Attribute.some((a) => a.type !== 'link'));
  return {
    'stix/reports.json': await papers(told, actors, flaws, at),
    'stix/c2.json': await servers(c2, at),
    'stix/vulnerabilities.json': await bundle(await Promise.all(used.map(flaw)), `vulnerabilities ${at}`),
    'stix/index.json': {
      at,
      collections: await Promise.all(
        COLLECTIONS.map(async ([k, title, description]) => ({
          id: bare(await uid('collection', k)),
          title,
          description,
          file: `stix/${k}.json`,
        })),
      ),
    },
    ...Object.fromEntries(kept.map((e) => [`misp/${e.uuid}.json`, { Event: e }])),
    'misp/manifest.json': Object.fromEntries(
      kept.map(({ uuid, Orgc, Tag, info, date, analysis, threat_level_id, timestamp }) => [
        uuid,
        { Orgc, Tag, info, date, analysis: Number(analysis), threat_level_id: Number(threat_level_id), timestamp },
      ]),
    ),
    'misp/hashes.csv': kept
      .flatMap((e) =>
        e.Attribute.filter((a) => a.type !== 'link').map(
          (a) => `${createHash('md5').update(a.value).digest('hex')},${e.uuid}\n`,
        ),
      )
      .join(''),
    'siem/indicators.csv': csv([
      ['indicator', 'type', 'confidence', 'first_seen', 'tool', 'port', 'description', 'source', 'reference'],
      ...all.map((s) => [s.v, s.kind, s.conf, date(s.from, at), s.tool, s.port, s.why, s.src, s.url]),
    ]),
    'siem/indicators.ndjson': `${all.map((s) => ecs(s, at)).join('\n')}\n`,
    'siem/vulnerabilities.csv': csv([
      ['cve', 'vendor', 'product', 'listed', 'due', 'cvss', 'epss', 'priority', 'ransomware', 'public_exploit'],
      ...used.map((v) => [v.c, v.ve, v.p, v.a ?? v.eu?.[1], v.d, v.s, v.e, v.pr, v.r ? 1 : 0, v.x ? 1 : 0]),
    ]),
  };
}
