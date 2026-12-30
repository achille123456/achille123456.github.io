/** STIX 2.1 objects, built in the page. Only what the sources give: no claim made by criminals is turned into an indicator. */
import { indicator } from '../../../pipeline/indicator.mjs';
import { idOf, label, origin, type Item, type Tie } from './links';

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
/** A link between two objects, with its confidence and where it comes from. */
export async function relation(
  from: Obj,
  to: Obj,
  kind: string,
  at: string,
  o: { conf: number; src: string; why?: string },
) {
  return {
    ...(await base('relationship', `${from.id} ${kind} ${to.id} ${o.src}`, at)),
    relationship_type: kind,
    source_ref: from.id,
    target_ref: to.id,
    confidence: Math.round(o.conf),
    ...(o.why ? { description: o.why } : {}),
    external_references: [{ source_name: o.src }],
  } as Obj;
}
const place = async (cc: string, at: string): Promise<Obj> => ({ ...(await base('location', cc, at)), country: cc });
const trade = async (name: string, at: string): Promise<Obj> => ({
  ...(await base('identity', `sector ${name}`, at)),
  name,
  identity_class: 'class',
});
/**
 * Links of the correlation file as STIX relationships. Claims by criminals, published attributions to a State and
 * matches on a name alone stay out: a machine that reads the file would take them for facts.
 */
export async function ties(l: Tie[], at: string) {
  const got = new Map<string, Obj>(),
    out: Obj[] = [],
    papers = new Map<string, { x: Item; e: Tie; on: Obj[] }>();
  const object = async (x: Item): Promise<Obj | null> => {
    const k = idOf(x);
    if (got.has(k)) return got.get(k)!;
    const o: Obj | null =
      x.kind === 'a'
        ? ((await crew({ id: x.key, name: x.name, alias: [], what: x.name }, at)) as Obj)
        : x.kind === 'g'
          ? {
              ...(await base('intrusion-set', `ransomware ${x.key}`, at)),
              name: label(x),
              description: 'Ransomware group',
            }
          : x.kind === 'k'
            ? {
                ...(await base('campaign', x.key, at)),
                name: x.name,
                external_references: [
                  {
                    source_name: 'mitre-attack',
                    external_id: x.key,
                    url: `https://attack.mitre.org/campaigns/${x.key}/`,
                  },
                ],
              }
            : x.kind === 'm'
              ? await family(x.key, at)
              : x.kind === 'v'
                ? await flaw({ c: x.key, w: x.name, pub: null, a: at })
                : x.kind === 't'
                  ? await technique(x.key, x.name, at)
                  : x.kind === 'c'
                    ? await place(x.key, at)
                    : x.kind === 's'
                      ? await trade(x.key, at)
                      : x.kind === 'i'
                        ? ((
                            await indicators([
                              { v: x.key, from: at, why: 'Command server', src: 'Tellurion', conf: 65 },
                            ])
                          )[0] ?? null)
                        : null;
    if (o) got.set(k, o);
    return o;
  };
  const VERB: Record<string, string> = {
    uses: 'uses',
    exploits: 'targets',
    targets: 'targets',
    attributed: 'attributed-to',
    runs: 'indicates',
  };
  for (const e of l) {
    if (e.how === 'claim' || e.rel === 'origin') continue;
    if ('rpd'.includes(e.a.kind) && !'rpd'.includes(e.b.kind)) {
      const o = await object(e.b);
      if (o) (papers.get(idOf(e.a)) ?? papers.set(idOf(e.a), { x: e.a, e, on: [] }).get(idOf(e.a))!).on.push(o);
      continue;
    }
    if (e.how !== 'doc' || !VERB[e.rel]) continue;
    const a = await object(e.a),
      b = await object(e.b);
    if (a && b)
      out.push(
        await relation(a, b, VERB[e.rel], e.date ? (e.date.length === 7 ? `${e.date}-01` : e.date) : at, {
          conf: e.conf,
          src: origin(e),
        }),
      );
  }
  for (const { x, e, on } of papers.values())
    out.push(...(await report({ name: x.name, at: e.date ?? at, src: origin(e), kind: 'threat-report' }, on)));
  return bundle([...got.values(), ...out]);
}

/** Claims of data theft: an incident object marked as claimed, the group and the organisation, with a low confidence. */
export async function claims(
  l: {
    id: string;
    g: string;
    who: string;
    cc: string | null;
    sector: string | null;
    pub: string;
    status: string;
    conf: number;
    url: string;
    src: string;
  }[],
) {
  const out: Obj[] = [];
  for (const c of l) {
    const g = { ...(await base('intrusion-set', `ransomware ${c.g}`, '2026-01-01')), name: c.g } as Obj,
      v = {
        ...(await base('identity', `victim ${c.who}`, c.pub)),
        name: c.who,
        identity_class: 'organization',
        ...(c.sector ? { description: `Sector: ${c.sector}` } : {}),
      } as Obj,
      i = {
        ...(await base('incident', c.id, c.pub)),
        name: `${c.g} claims to have stolen data from ${c.who}`,
        description:
          c.status === 'claimed' ? 'Claim by criminals, not verified.' : `Claim by criminals. Status: ${c.status}.`,
        labels: [c.status],
        confidence: c.conf,
        external_references: [{ source_name: c.src, url: c.url }],
      } as Obj;
    out.push(g, v, i);
    const at = { conf: c.conf, src: c.src, why: 'Claimed by the group itself' };
    out.push(await relation(i, g, 'related-to', c.pub, at), await relation(i, v, 'related-to', c.pub, at));
    if (c.cc) {
      const p = await place(c.cc, '2026-01-01');
      out.push(p, await relation(v, p, 'located-at', c.pub, at));
    }
  }
  return bundle(out);
}
