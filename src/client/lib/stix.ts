/** STIX 2.1 objects, built in the page. Only what the sources give: no claim made by criminals is turned into an indicator. */
import {
  base,
  bundle,
  crew,
  family,
  flaw,
  indicators,
  relation,
  report,
  technique,
  type Obj,
} from '../../../pipeline/stix.mjs';
import { idOf, label, origin, type Item, type Tie } from './links';

export * from '../../../pipeline/stix.mjs';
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
