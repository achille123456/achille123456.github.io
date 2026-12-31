/** Public bodies: CISA, NIST, FIRST, ANSSI. */
import { country, cve, cves, date, feed, id, link, list, text } from '../clean.mjs';

export const kev = {
  id: 'kev',
  shape: 2,
  name: 'CISA KEV',
  kind: 'vuln',
  home: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
  licence: 'CC0 1.0',
  every: 60,
  hosts: ['www.cisa.gov', 'raw.githubusercontent.com'],
  async run({ get, now }) {
    let j;
    try {
      j = await get('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', {
        max: 12e6,
      });
    } catch {
      j = await get('https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json', {
        max: 12e6,
      });
    }
    const items = list(j.vulnerabilities, 9000)
      .map((v) => ({
        cve: cve(v.cveID),
        vendor: text(v.vendorProject, 60),
        product: text(v.product, 80),
        name: text(v.vulnerabilityName, 160),
        what: text(v.shortDescription, 420).replace(/^"+|"+$/g, ''),
        added: date(v.dateAdded, now)?.slice(0, 10),
        due: date(v.dueDate, now + 400 * 864e5)?.slice(0, 10) ?? null,
        ransom: v.knownRansomwareCampaignUse === 'Known',
        todo: text(v.requiredAction, 300),
        // CISA asks to "apply updates" when an update exists.
        fix: /^apply (updates?|patch)/i.test(String(v.requiredAction ?? '')),
        refs: String(v.notes ?? '')
          .split(/\s*;\s*/)
          .map(link)
          .filter((u) => u && !/nvd\.nist\.gov|\/bod-/.test(u))
          .slice(0, 4),
      }))
      .filter((v) => v.cve && v.added);
    if (items.length < 500) throw new Error('catalogue looks truncated');
    return { data: items, n: items.length };
  },
};

const NVD = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const VECTORS = ['NETWORK', 'ADJACENT_NETWORK', 'ADJACENT', 'LOCAL', 'PHYSICAL'];
/**
 * Affected versions, in a short readable form. A record often names other products that carry the flawed one, each with its
 * own numbers: as soon as there are two, every range bears the name of its product ("log4j : < 2.15.0").
 */
export function versions(c) {
  const out = new Map(),
    put = (from, mark, to, of) => {
      const a = text(from, 24).replace(/^(0|n\/a|\*|-|unspecified)$/i, ''),
        b = text(to, 24).replace(/^\*$/, ''),
        v = b ? `${a ? `${a} → ` : ''}${mark} ${b}` : a;
      if (v) out.set(`${of}|${v}`, [of, v]);
    };
  for (const n of list(c?.configurations).flatMap((x) => list(x.nodes)))
    for (const m of list(n.cpeMatch, 60)) {
      if (!m.vulnerable) continue;
      const [, , , , of, exact] = String(m.criteria).split(/(?<!\\):/),
        name = text(of, 40).replace(/\\/g, '').replace(/_/g, ' ');
      if (m.versionEndExcluding || m.versionEndIncluding)
        put(
          m.versionStartIncluding ?? m.versionStartExcluding,
          m.versionEndExcluding ? '<' : '≤',
          m.versionEndExcluding ?? m.versionEndIncluding,
          name,
        );
      else put(exact, '', '', name);
    }
  if (!out.size)
    for (const d of list(c?.affected).flatMap((a) => list(a.affectedData, 20)))
      for (const v of list(d.versions, 20))
        if (v.status === 'affected')
          put(
            v.version,
            v.lessThan ? '<' : '≤',
            v.lessThan ?? v.lessThanOrEqual,
            text(d.product, 60).replace(/ : /g, ' '),
          );
  const all = [...out.values()],
    many = new Set(all.map((x) => x[0])).size > 1;
  return all.slice(0, 40).map(([of, v]) => (many ? `${of} : ${v}` : v));
}
export function nvdItem(c, now) {
  const m = c?.metrics ?? {},
    all = [...list(m.cvssMetricV40), ...list(m.cvssMetricV31), ...list(m.cvssMetricV30), ...list(m.cvssMetricV2)],
    best = all.find((x) => x.type === 'Primary') ?? all[0],
    s = Number(best?.cvssData?.baseScore),
    aff = list(list(c?.affected)[0]?.affectedData)[0],
    vec = String(best?.cvssData?.vectorString ?? '').replace(/(\/[A-Z]+:X)+$/, '');
  return {
    cve: cve(c?.id),
    pub: date(c?.published, now),
    mod: date(c?.lastModified, now),
    what: text(list(c?.descriptions).find((d) => d.lang === 'en')?.value, 420),
    cvss: s >= 0 && s <= 10 ? s : null,
    v: text(best?.cvssData?.version, 4) || null,
    vector: VECTORS.find((x) => x === best?.cvssData?.attackVector) ?? null,
    cwe: [
      ...new Set(
        list(c?.weaknesses)
          .flatMap((w) => list(w.description).map((d) => d.value))
          .filter((w) => /^CWE-\d+$/.test(w)),
      ),
    ].slice(0, 3),
    vendor: text(aff?.vendor, 60).replace(/^n\/a$/i, ''),
    product: text(aff?.product, 80).replace(/^n\/a$/i, ''),
    fix: list(c?.references).some((r) => r.tags?.includes('Patch')),
    // Limits written by the vendor or by NIST, as they are: nothing is worked out from them.
    ver: versions(c),
    vec: /^(CVSS:[34]\.\d\/)?[A-Za-z:/]{8,150}$/.test(vec) ? vec : null,
    poc: list(c?.references).some((r) => r.tags?.includes('Exploit')) || undefined,
    refs: [...list(c?.references)]
      .sort((a, b) => (b.tags?.includes('Patch') ? 1 : 0) - (a.tags?.includes('Patch') ? 1 : 0))
      .map((r) => link(r.url))
      .filter(Boolean)
      .slice(0, 4),
    status: text(c?.vulnStatus, 30),
  };
}
const nvdHeaders = (env) => (env.NVD_API_KEY ? { apiKey: env.NVD_API_KEY } : {});
export const nvd = {
  id: 'nvd',
  shape: 3,
  name: 'NIST NVD',
  kind: 'vuln',
  home: 'https://nvd.nist.gov/',
  licence: 'Public domain (US)',
  every: 120,
  hosts: ['services.nvd.nist.gov'],
  quota: '5 requests / 30 s',
  optionalKey: 'NVD_API_KEY',
  async run({ get, now, env, wait }) {
    const span = `pubStartDate=${new Date(now - 14 * 864e5).toISOString().slice(0, 19)}.000&pubEndDate=${new Date(now).toISOString().slice(0, 19)}.000`,
      got = new Map();
    let total = 0;
    // Both scales: a flaw may be scored with CVSS 3, CVSS 4, or both.
    for (const q of ['CRITICAL', 'HIGH'].flatMap((s) => [`cvssV3Severity=${s}`, `cvssV4Severity=${s}`])) {
      const j = await get(`${NVD}?${span}&${q}&resultsPerPage=2000`, { headers: nvdHeaders(env), max: 40e6, ms: 60e3 });
      for (const x of list(j.vulnerabilities)) {
        const v = nvdItem(x.cve, now);
        if (v.cve && v.status !== 'Rejected') got.set(v.cve, v);
      }
      await wait(6500);
    }
    const all = await get(`${NVD}?${span}&resultsPerPage=1`, { headers: nvdHeaders(env), ms: 60e3 });
    total = Number(all.totalResults) || 0;
    return { data: { items: [...got.values()], published14: total }, n: got.size };
  },
};
export const nvdkev = {
  id: 'nvdkev',
  shape: 3,
  name: 'NIST NVD (KEV)',
  kind: 'vuln',
  parent: 'nvd',
  home: 'https://nvd.nist.gov/',
  licence: 'Public domain (US)',
  every: 720,
  hosts: ['services.nvd.nist.gov'],
  optionalKey: 'NVD_API_KEY',
  async run({ get, now, env, wait }) {
    const out = {};
    for (let i = 0, total = 1; i < total && i < 6000; i += 1000) {
      const j = await get(`${NVD}?hasKev&resultsPerPage=1000&startIndex=${i}`, {
        headers: nvdHeaders(env),
        max: 60e6,
        ms: 80e3,
      });
      total = Number(j.totalResults) || 0;
      for (const x of list(j.vulnerabilities)) {
        const v = nvdItem(x.cve, now);
        if (v.cve)
          out[v.cve] = [
            v.cvss,
            v.v,
            v.vector,
            v.cwe,
            v.pub?.slice(0, 10) ?? null,
            v.mod?.slice(0, 10) ?? null,
            v.fix ? 1 : 0,
            v.vec,
            v.ver,
            v.poc ? 1 : 0,
          ];
      }
      await wait(6500);
    }
    const n = Object.keys(out).length;
    if (n < 500) throw new Error('answer looks truncated');
    return { data: out, n };
  },
};
export const epss = {
  id: 'epss',
  name: 'FIRST EPSS',
  kind: 'vuln',
  home: 'https://www.first.org/epss/',
  licence: 'Free use with attribution',
  every: 720,
  hosts: ['api.first.org'],
  after: ['kev', 'nvd'],
  async run({ get, state }) {
    const want = [
        ...new Set([...(state.kev?.data ?? []).map((v) => v.cve), ...(state.nvd?.data?.items ?? []).map((v) => v.cve)]),
      ].slice(0, 5000),
      out = {};
    let day = '';
    for (let i = 0; i < want.length; i += 100) {
      const j = await get(`https://api.first.org/data/v1/epss?limit=100&cve=${want.slice(i, i + 100).join(',')}`);
      for (const x of list(j.data)) {
        const p = Number(x.epss),
          q = Number(x.percentile);
        if (cve(x.cve) && p >= 0 && p <= 1 && q >= 0 && q <= 1)
          out[x.cve] = [Math.round(p * 1e4) / 1e4, Math.round(q * 1e3) / 1e3];
        day ||= text(x.date, 10);
      }
    }
    if (want.length && !Object.keys(out).length) throw new Error('no score returned');
    return { data: { day, scores: out }, n: Object.keys(out).length };
  },
};
/** An advisory feed: each entry becomes one event, dated by its publisher. */
const advisories = (o, grade) => ({
  kind: 'advisory',
  every: 60,
  ...o,
  async run({ get, now }) {
    const items = [];
    for (const u of o.urls)
      for (const x of feed(await get(u, { as: 'text', max: 12e6 }), 80)) {
        const title = text(x.title, 180),
          url = link(x.link),
          at = date(x.date, now);
        if (!title || !url || !at || !o.own.includes(new URL(url).hostname)) continue;
        items.push({
          id: id(o.id, url),
          title,
          url,
          at,
          cves: cves(`${x.title} ${x.body}`),
          sum: text(x.body, 320),
          sev: grade(url, title),
          cc: country(o.cc),
        });
      }
    if (!items.length) throw new Error('empty feed');
    return { data: items, n: items.length };
  },
});
export const certfr = advisories(
  {
    id: 'certfr',
    name: 'CERT-FR (ANSSI)',
    home: 'https://www.cert.ssi.gouv.fr/',
    licence: 'Licence Ouverte 2.0',
    hosts: ['www.cert.ssi.gouv.fr', 'www.cert.cyber.gouv.fr', 'cert.cyber.gouv.fr'],
    own: ['www.cert.ssi.gouv.fr', 'www.cert.cyber.gouv.fr', 'cert.cyber.gouv.fr'],
    urls: ['https://www.cert.ssi.gouv.fr/feed/'],
    lang: 'fr',
  },
  (u) => (u.includes('/alerte/') ? 'critical' : u.includes('/cti/') ? 'high' : 'medium'),
);
export const cisa = advisories(
  {
    id: 'cisa',
    name: 'CISA',
    home: 'https://www.cisa.gov/news-events/cybersecurity-advisories',
    licence: 'Public domain (US)',
    hosts: ['www.cisa.gov'],
    own: ['www.cisa.gov'],
    urls: ['https://www.cisa.gov/cybersecurity-advisories/all.xml'],
    lang: 'en',
  },
  (u) => (/\/alerts\//.test(u) ? 'high' : 'medium'),
);
export const iscdiary = advisories(
  {
    id: 'iscdiary',
    name: 'SANS ISC (diaries)',
    parent: 'dshield',
    home: 'https://isc.sans.edu/',
    licence: 'CC BY-NC-SA 4.0',
    hosts: ['isc.sans.edu'],
    own: ['isc.sans.edu'],
    urls: ['https://isc.sans.edu/rssfeed.xml'],
    lang: 'en',
    every: 120,
  },
  () => 'medium',
);
export { advisories };
