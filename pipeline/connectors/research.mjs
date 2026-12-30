/** Published investigations and their indicators: Cisco Talos, ESET, Palo Alto Unit 42. Indicators are indexed, never opened. */
import { cves, date, indicator, link, list, text, untar } from '../clean.mjs';

const KINDS = new Set(['md5', 'sha1', 'sha256', 'ip', 'domain', 'url']);
/** Harmless names that reports quote: they must never come out as indicators. */
const KNOWN =
  /(^|\.)(google|microsoft|windows|github|githubusercontent|cloudflare|amazonaws|apple|mozilla|virustotal|linkedin|twitter|x|facebook|youtube|wikipedia|mitre|cisa|nist|paloaltonetworks|talosintelligence|welivesecurity|eset|telegram|t|bit|discord|dropbox|office|live|outlook|gmail|yahoo|adobe|oracle|python|npmjs|pypi|docker|w3|schemas|example)\.(com|org|net|io|gov|me|ly|co|local)$/;
const keep = (raw, set, max = 6000) => {
  const x = indicator(raw);
  if (!x || !KINDS.has(x.kind) || set.size >= max) return;
  if (x.kind === 'domain' && KNOWN.test(x.value)) return;
  set.add(x.value);
};
const HASHES = /\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi;
const nice = (slug) =>
  text(
    slug
      .replace(/^\d{4}-\d\d-\d\d-/, '')
      .replace(/\.\w+$/, '')
      .replace(/[-_]+/g, ' '),
    140,
  ).replace(/^./, (c) => c.toUpperCase());

/** STIX bundle written by Talos: the title and the date come from its report object. */
export function talosReport(name, json, now) {
  const [, y, m, slug] = name.match(/^(\d{4})\/(\d\d)\/([^/]+)\.json$/) ?? [];
  if (!slug) return null;
  const ioc = new Set(),
    ttp = new Set();
  let title = '',
    at = null;
  for (const o of list(json?.objects, 20000)) {
    if (o.type === 'report') ((title ||= text(o.name, 180)), (at ||= date(o.published, now)));
    if (o.type === 'attack-pattern')
      for (const r of list(o.external_references)) if (/^T\d{4}(\.\d{3})?$/.test(r.external_id)) ttp.add(r.external_id);
    if (o.type === 'attack-pattern') {
      const t = String(o.name).match(/\bT\d{4}(\.\d{3})?\b/)?.[0];
      if (t) ttp.add(t);
    }
    if (o.type === 'indicator')
      for (const q of String(o.pattern)
        .slice(0, 4000)
        .matchAll(/(?:value|hashes\.'?[\w-]+'?)\s*=\s*'([^']{4,2048})'/g))
        keep(q[1], ioc);
  }
  return {
    id: `talos:${y}/${m}/${slug}`,
    title: title || nice(slug),
    at: at ?? date(`${y}-${m}-01`, now),
    url: `https://github.com/Cisco-Talos/IOCs/tree/main/${y}/${m}`,
    ttp: [...ttp].slice(0, 80),
    ioc: [...ioc],
  };
}
export function unit42Report(name, body, now) {
  const [, day] = name.match(/^(\d{4}-\d\d-\d\d)-[^/]+\.txt$/) ?? [];
  if (!day) return null;
  const ioc = new Set();
  for (const h of body.match(HASHES) ?? []) keep(h, ioc);
  // Only what the author disarmed on purpose ("evil[.]com") is an indicator; plain links are references.
  for (const w of body.match(/[^\s"'<>(),;|]*\[\.\][^\s"'<>(),;|]*/g) ?? []) keep(w.replace(/[.:]+$/, ''), ioc);
  const head = text(body.split(/\r?\n/).find((l) => l.trim().length > 12) ?? '', 200).replace(
    /^\d{4}-\d\d-\d\d\s*(\([A-Z]+\)|\[[A-Z]+\])?\s*:?\s*/i,
    '',
  );
  return {
    id: `unit42:${name.replace(/\.txt$/, '')}`,
    title: head.length > 12 ? text(head, 180) : nice(name),
    at: date(day, now),
    cve: cves(body),
    ioc: [...ioc],
    url: `https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel/blob/main/${encodeURIComponent(name)}`,
    ttp: [...new Set(body.match(/\bT1\d{3}(?:\.\d{3})?\b/g) ?? [])].slice(0, 60),
  };
}
/** One folder per investigation: a README and lists of sample hashes. */
export function esetReports(files, now) {
  const by = new Map();
  for (const [name, body] of files) {
    const [dir, file] = name.split('/');
    if (!file) continue;
    const r = by.get(dir) ?? by.set(dir, { ioc: new Set(), title: '', url: '', at: null }).get(dir);
    if (/^samples\.(md5|sha1|sha256)$/.test(file) || /^README/i.test(file))
      for (const h of body.match(HASHES) ?? []) keep(h, r.ioc);
    if (/^README/i.test(file)) {
      r.title = text(body.match(/^=+\s+(.+)$/m)?.[1] ?? body.match(/^#+\s+(.+)$/m)?.[1] ?? '', 160);
      const u = [
        ...body.matchAll(
          /https?:\/\/www\.welivesecurity\.com\/[^\s[\])"]{0,300}?(20\d\d)\/(\d\d)\/(\d\d)\/[^\s[\])"]*/g,
        ),
      ].at(-1);
      if (u) ((r.url = link(u[0])), (r.at = date(`${u[1]}-${u[2]}-${u[3]}`, now)));
    }
  }
  return [...by]
    .filter(([, r]) => r.ioc.size)
    .map(([dir, r]) => ({
      id: `eset:${dir}`,
      title: r.title || nice(dir),
      at: r.at,
      url: r.url || `https://github.com/eset/malware-ioc/tree/master/${encodeURIComponent(dir)}`,
      ttp: [],
      ioc: [...r.ioc],
    }));
}
const repo = (o, make) => ({
  kind: 'report',
  every: 720,
  hosts: ['codeload.github.com'],
  ...o,
  async run({ get, now }) {
    const gz = await get(`https://codeload.github.com/${o.repo}/tar.gz/HEAD`, { as: 'bytes', max: 40e6, ms: 60e3 }),
      out = make(untar(gz, { max: 200e6, pick: o.pick }), now).filter((r) => r && r.ioc.length);
    if (!out.length) throw new Error('no report found');
    return { data: out, n: out.length };
  },
});
export const talos = repo(
  {
    id: 'talos',
    name: 'Cisco Talos',
    repo: 'Cisco-Talos/IOCs',
    home: 'https://github.com/Cisco-Talos/IOCs',
    licence: 'CC0 1.0',
    pick: (n) => n.endsWith('.json'),
  },
  (files, now) => {
    const out = [];
    for (const f of files)
      try {
        out.push(talosReport(f.name, JSON.parse(f.text()), now));
      } catch {
        /* one broken file does not cost us the others */
      }
    return out;
  },
);
export const unit42 = repo(
  {
    id: 'unit42',
    name: 'Palo Alto Unit 42',
    repo: 'PaloAltoNetworks/Unit42-timely-threat-intel',
    home: 'https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel',
    licence: 'GPL-3.0',
    pick: (n) => n.endsWith('.txt'),
  },
  (files, now) => [...files].map((f) => unit42Report(f.name, f.text(), now)),
);
export const eset = repo(
  {
    id: 'eset',
    name: 'ESET Research',
    repo: 'eset/malware-ioc',
    home: 'https://github.com/eset/malware-ioc',
    licence: 'BSD 2-Clause',
    pick: (n) => /\/(README[^/]*|samples\.(md5|sha1|sha256))$/i.test(n),
  },
  (files, now) =>
    esetReports(
      [...files].map((f) => [f.name, f.text()]),
      now,
    ),
);
