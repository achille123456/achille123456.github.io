/** STIX 2.1 objects: the same code makes the files of the collection and those a reader saves from a page. */
import { indicator } from './indicator.mjs';

/** The namespace of this site: the same object always gets the same identifier, so two exports do not make doubles. */
const NS = 'b3f1c1d4-6a52-4c3e-9e0b-6f5c2a7d1e90',
  /** TLP:WHITE, as fixed by the standard. */
  WHITE = 'marking-definition--613f2e26-407d-48c7-9eca-b8e91df99dc9';
export async function uid(type, name) {
  const ns = NS.replaceAll('-', '')
    .match(/../g)
    .map((x) => parseInt(x, 16));
  const b = new Uint8Array(
    await crypto.subtle.digest('SHA-1', new Uint8Array([...ns, ...new TextEncoder().encode(`${type}|${name}`)])),
  ).slice(0, 16);
  b[6] = (b[6] & 15) | 80;
  b[8] = (b[8] & 63) | 128;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${type}--${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
const time = (s) => new Date(s.length === 10 ? `${s}T00:00:00Z` : s).toISOString();
const now = () => new Date().toISOString();
const me = async () => ({
  type: 'identity',
  spec_version: '2.1',
  id: await uid('identity', 'Tellurion'),
  created: '2026-12-01T00:00:00.000Z',
  modified: '2026-12-01T00:00:00.000Z',
  name: 'Tellurion',
  identity_class: 'system',
  description: 'Free public platform that gathers open sources about cyber threats. It observes nothing itself.',
});
const quote = (s) => s.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
export function pattern(raw) {
  const x = indicator(raw);
  if (!x || x.kind === 'cve') return null;
  const v = quote(x.kind === 'url' && !/^[a-z]+:\/\//i.test(x.value) ? `http://${x.value}` : x.value);
  return {
    ip: `[${x.value.includes(':') ? 'ipv6' : 'ipv4'}-addr:value = '${v}']`,
    domain: `[domain-name:value = '${v}']`,
    url: `[url:value = '${v}']`,
    md5: `[file:hashes.MD5 = '${v}']`,
    sha1: `[file:hashes.'SHA-1' = '${v}']`,
    sha256: `[file:hashes.'SHA-256' = '${v}']`,
  }[x.kind];
}
export const base = async (type, key, at) => ({
  type,
  spec_version: '2.1',
  id: await uid(type, key),
  created_by_ref: await uid('identity', 'Tellurion'),
  created: time(at),
  modified: time(at),
  object_marking_refs: [WHITE],
});
export async function indicators(l, paper) {
  const out = [];
  for (const x of l) {
    const p = pattern(x.v);
    if (p)
      out.push({
        ...(await base('indicator', `${p} ${x.src}`, x.from)),
        name: x.v,
        description: x.why,
        indicator_types: [x.type ?? 'malicious-activity'],
        pattern: p,
        pattern_type: 'stix',
        valid_from: time(x.from),
        confidence: Math.round(x.conf),
        external_references: [{ source_name: x.src, ...(x.url ? { url: x.url } : { description: x.why }) }],
      });
  }
  return paper ? [...out, ...(await report(paper, out))] : out;
}
export async function report(p, on) {
  return on.length
    ? [
        {
          ...(await base('report', `${p.name} ${p.at}`, p.at)),
          name: p.name,
          ...(p.sum ? { description: p.sum } : {}),
          report_types: [p.kind ?? 'indicator'],
          published: time(p.at),
          object_refs: [...new Set(on.map((o) => o.id))],
          ...(p.url ? { external_references: [{ source_name: p.src, url: p.url }] } : {}),
        },
      ]
    : [];
}
export async function flaw(c) {
  return {
    ...(await base('vulnerability', c.c, c.pub ?? c.a ?? now())),
    name: c.c,
    description: c.w,
    external_references: [{ source_name: 'cve', external_id: c.c }],
  };
}
/** Groups come from ATT&CK or MISP. Claims about a State stay out: STIX has no field for how weak they can be. */
export async function crew(a, at) {
  return {
    ...(await base('intrusion-set', a.id, at)),
    name: a.name,
    description: a.what,
    ...(a.alias.length ? { aliases: a.alias } : {}),
    external_references: [
      a.id.startsWith('G')
        ? { source_name: 'mitre-attack', external_id: a.id, url: a.url }
        : { source_name: 'misp-galaxy', url: a.url ?? 'https://github.com/MISP/misp-galaxy' },
    ],
  };
}
export async function family(name, at, ransomware = false) {
  return {
    ...(await base('malware', name, at)),
    name,
    is_family: true,
    malware_types: [ransomware ? 'ransomware' : 'unknown'],
  };
}
export async function technique(id, name, at) {
  return {
    ...(await base('attack-pattern', id, at)),
    name,
    external_references: [
      {
        source_name: 'mitre-attack',
        external_id: id,
        url: `https://attack.mitre.org/techniques/${id.replace('.', '/')}/`,
      },
    ],
  };
}
/** `id` makes the same file twice when nothing changed; without it, each export is a new one. */
export async function bundle(l, id) {
  const seen = new Map([[(await me()).id, await me()], ...l.map((o) => [o.id, o])]);
  return {
    type: 'bundle',
    id: id ? await uid('bundle', id) : `bundle--${crypto.randomUUID()}`,
    objects: [...seen.values()],
  };
}
/** A link between two objects, with its confidence and where it comes from. */
export async function relation(from, to, kind, at, o) {
  return {
    ...(await base('relationship', `${from.id} ${kind} ${to.id} ${o.src}`, at)),
    relationship_type: kind,
    source_ref: from.id,
    target_ref: to.id,
    confidence: Math.round(o.conf),
    ...(o.why ? { description: o.why } : {}),
    // The standard refuses a reference that gives nothing but a name.
    external_references: [
      { source_name: o.src, ...(o.url ? { url: o.url } : { description: o.why ?? 'As published by this source' }) },
    ],
  };
}
