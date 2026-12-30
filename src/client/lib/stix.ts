/** STIX 2.1 objects, built in the page. Only what the sources give: no claim made by criminals is turned into an indicator. */
import { indicator } from '../../../pipeline/indicator.mjs';

type Obj = Record<string, unknown> & { type: string; id: string };
/** The namespace of this site: the same object always gets the same identifier, so two exports do not make doubles. */
const NS = 'b3f1c1d4-6a52-4c3e-9e0b-6f5c2a7d1e90',
  /** TLP:WHITE, as fixed by the standard. */
  WHITE = 'marking-definition--613f2e26-407d-48c7-9eca-b8e91df99dc9';
async function uid(type: string, name: string) {
  const ns = NS.replaceAll('-', '')
    .match(/../g)!
    .map((x) => parseInt(x, 16));
  const b = new Uint8Array(
    await crypto.subtle.digest('SHA-1', new Uint8Array([...ns, ...new TextEncoder().encode(`${type}|${name}`)])),
  ).slice(0, 16);
  b[6] = (b[6] & 15) | 80;
  b[8] = (b[8] & 63) | 128;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return `${type}--${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
const time = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00Z` : s).toISOString();
const now = () => new Date().toISOString();
const me = async (): Promise<Obj> => ({
  type: 'identity',
  spec_version: '2.1',
  id: await uid('identity', 'Tellurion'),
  created: '2026-12-01T00:00:00.000Z',
  modified: '2026-12-01T00:00:00.000Z',
  name: 'Tellurion',
  identity_class: 'system',
  description: 'Free public platform that gathers open sources about cyber threats. It observes nothing itself.',
});
const quote = (s: string) => s.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
export function pattern(raw: string) {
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
const base = async (type: string, key: string, at: string): Promise<Obj> => ({
  type,
  spec_version: '2.1',
  id: await uid(type, key),
  created_by_ref: await uid('identity', 'Tellurion'),
  created: time(at),
  modified: time(at),
  object_marking_refs: [WHITE],
});
export interface Sign {
  v: string;
  from: string;
  why: string;
  src: string;
  url?: string;
  conf: number;
}
export interface Paper {
  name: string;
  at: string;
  url?: string;
  src: string;
  sum?: string;
  kind?: string;
}
export async function indicators(l: Sign[], paper?: Paper): Promise<Obj[]> {
  const out: Obj[] = [];
  for (const x of l) {
    const p = pattern(x.v);
    if (p)
      out.push({
        ...(await base('indicator', `${p} ${x.src}`, x.from)),
        name: x.v,
        description: x.why,
        indicator_types: ['malicious-activity'],
        pattern: p,
        pattern_type: 'stix',
        valid_from: time(x.from),
        confidence: Math.round(x.conf),
        external_references: [{ source_name: x.src, ...(x.url ? { url: x.url } : { description: x.why }) }],
      });
  }
  return paper ? [...out, ...(await report(paper, out))] : out;
}
export async function report(p: Paper, on: Obj[]): Promise<Obj[]> {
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
export async function flaw(c: { c: string; w: string; pub: string | null; a?: string }): Promise<Obj> {
  return {
    ...(await base('vulnerability', c.c, c.pub ?? c.a ?? now())),
    name: c.c,
    description: c.w,
    external_references: [{ source_name: 'cve', external_id: c.c }],
  };
}
/** Groups come from ATT&CK or MISP. Claims about a State stay out: STIX has no field for how weak they can be. */
export async function crew(a: { id: string; name: string; alias: string[]; what: string; url?: string }, at: string) {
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
export async function family(name: string, at: string, ransomware = false): Promise<Obj> {
  return {
    ...(await base('malware', name, at)),
    name,
    is_family: true,
    malware_types: [ransomware ? 'ransomware' : 'unknown'],
  };
}
export async function technique(id: string, name: string, at: string): Promise<Obj> {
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
export async function bundle(l: Obj[]) {
  const seen = new Map([[(await me()).id, await me()], ...l.map((o) => [o.id, o] as [string, Obj])]);
  return { type: 'bundle', id: `bundle--${crypto.randomUUID()}`, objects: [...seen.values()] };
}
