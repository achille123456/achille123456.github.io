/** Reference knowledge on groups: MITRE ATT&CK (behaviour) and MISP galaxy (published attributions). */
import { country, cves, date, link, list, text } from '../clean.mjs';
import { named } from '../countries.mjs';

const md = (s, n) =>
  text(
    String(s ?? '')
      .replace(/\(Citation:[^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/`/g, ''),
    n,
  );
/** A field that should hold several words. */
const several = (x) => (Array.isArray(x) ? x.slice(0, 60) : []).filter((y) => typeof y === 'string');
/** Identifiers become links and keys: only the exact MITRE form gets in. */
const mitre = (x) => (/^[A-Z]{1,2}\d{4}(\.\d{3})?$/.test(x ?? '') ? x : null);
export function readAttack(json, now) {
  const o = list(json?.objects, 200000).filter((x) => !x.revoked && !x.x_mitre_deprecated),
    ext = (x) => list(x.external_references).find((r) => r.source_name === 'mitre-attack') ?? {},
    by = new Map(o.map((x) => [x.id, x])),
    of = (t) => o.filter((x) => x.type === t),
    groups = new Map(),
    tech = new Map(),
    camp = new Map(),
    soft = new Map();
  for (const t of of('attack-pattern'))
    tech.set(t.id, {
      id: mitre(ext(t).external_id),
      name: text(t.name, 90),
      what: md(t.description, 260),
      tac: list(t.kill_chain_phases).map((k) => text(k.phase_name, 30)),
      os: several(t.x_mitre_platforms)
        .map((a) => text(a, 20))
        .filter((a) => a && a !== 'None')
        .slice(0, 12),
    });
  const cure = new Map(
      of('course-of-action')
        .map((m) => [
          m.id,
          { id: mitre(ext(m).external_id), name: text(m.name, 80), what: md(m.description, 300), t: [] },
        ])
        .filter(([, m]) => m.id),
    ),
    // How a technique is seen: a strategy, the systems it is written for, and the records it needs.
    signs = [];
  for (const s of [...of('malware'), ...of('tool')])
    soft.set(s.id, {
      id: mitre(ext(s).external_id),
      name: text(s.name, 60),
      alt: (s.x_mitre_aliases ?? [])
        .map((a) => text(a, 40))
        .filter((a) => a !== s.name)
        .slice(0, 8),
      kind: s.type,
      what: md(s.description, 360),
      os: (s.x_mitre_platforms ?? []).map((a) => text(a, 20)).slice(0, 6),
      t: [],
    });
  for (const g of of('intrusion-set'))
    groups.set(g.id, {
      id: mitre(ext(g).external_id),
      name: text(g.name, 60),
      alias: (g.aliases ?? [])
        .map((a) => text(a, 50))
        .filter((a) => a !== g.name)
        .slice(0, 14),
      what: md(g.description, 600),
      mod: date(g.modified, now)?.slice(0, 10),
      url: link(ext(g).url),
      v: [],
      t: [],
      s: [],
      c: [],
    });
  for (const c of of('campaign'))
    camp.set(c.id, {
      id: mitre(ext(c).external_id),
      name: text(c.name, 90),
      what: md(c.description, 420),
      from: date(c.first_seen, now)?.slice(0, 7),
      to: date(c.last_seen, now)?.slice(0, 7),
      url: link(ext(c).url),
      v: cves(c.description ?? ''),
      g: [],
      t: [],
      s: [],
    });
  for (const r of of('relationship')) {
    const a = r.source_ref,
      b = r.target_ref,
      src = groups.get(a) ?? camp.get(a) ?? soft.get(a);
    if (!by.has(a) || !by.has(b)) continue;
    if (r.relationship_type === 'mitigates' && cure.has(a) && tech.get(b)?.id)
      cure.get(a).t.push([tech.get(b).id, md(r.description, 200)]);
    if (r.relationship_type === 'detects' && tech.get(b)?.id) {
      const d = by.get(a),
        l = several(d.x_mitre_analytic_refs)
          .map((x) => by.get(x))
          .filter((x) => !!x),
        id = String(ext(d).external_id ?? '');
      if (/^DET\d{4}$/.test(id))
        signs.push([
          tech.get(b).id,
          id,
          text(d.name, 120),
          [...new Set(l.flatMap((x) => several(x.x_mitre_platforms)).map((x) => text(x, 20)))].slice(0, 12),
          [
            ...new Set(
              l
                .flatMap((x) => list(x.x_mitre_log_source_references))
                .map((x) => text(by.get(x.x_mitre_data_component_ref)?.name, 60))
                .filter(Boolean),
            ),
          ].slice(0, 10),
        ]);
    }
    // The sentence that links a group to a technique names the flaws it used.
    if (groups.has(a)) groups.get(a).v.push(...cves(r.description ?? ''));
    if (camp.has(a)) camp.get(a).v.push(...cves(`${r.description ?? ''}`));
    if (r.relationship_type === 'uses' && src) {
      if (tech.has(b)) src.t.push(tech.get(b).id);
      if (soft.has(b)) src.s?.push(soft.get(b).id);
    }
    if (r.relationship_type === 'attributed-to' && camp.has(a) && groups.has(b))
      (camp.get(a).g.push(groups.get(b).id), groups.get(b).c.push(camp.get(a).id));
  }
  // What a campaign exploited counts for the group behind it.
  const own = new Map([...groups.values()].map((g) => [g.id, g]));
  for (const c of camp.values()) for (const g of c.g) own.get(g)?.v.push(...c.v);
  for (const x of [...groups.values(), ...camp.values()]) x.v = [...new Set(x.v)].sort().slice(0, 40);
  const ok = (x) => !!x.id;
  for (const x of [...groups.values(), ...camp.values(), ...soft.values()])
    for (const k of ['t', 's', 'c', 'g']) if (x[k]) x[k] = [...new Set(x[k].filter(Boolean))];
  return {
    assets: of('x-mitre-asset')
      .map((x) => ({
        id: mitre(ext(x).external_id),
        name: text(x.name, 80),
        what: md(x.description, 260),
        sectors: (x.x_mitre_sectors ?? []).map((s) => text(s, 30)).slice(0, 8),
      }))
      .filter((x) => x.id),
    tactics: of('x-mitre-tactic')
      .map((t) => ({ id: text(t.x_mitre_shortname, 30), name: text(t.name, 40), n: mitre(ext(t).external_id) }))
      .sort((a, b) => String(a.n).localeCompare(String(b.n))),
    tech: [...tech.values()].filter(ok),
    cure: [...cure.values()],
    signs,
    soft: [...soft.values()].filter(ok),
    groups: [...groups.values()].filter(ok),
    camps: [...camp.values()].filter(ok),
  };
}
export const attack = {
  id: 'attack',
  shape: 3,
  name: 'MITRE ATT&CK',
  kind: 'actor',
  home: 'https://attack.mitre.org/',
  licence: 'ATT&CK Terms of Use, © The MITRE Corporation',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now }) {
    const d = readAttack(
      await get(
        'https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack.json',
        { max: 120e6, ms: 80e3 },
      ),
      now,
    );
    if (d.groups.length < 50) throw new Error('catalogue looks truncated');
    return { data: d, n: d.groups.length };
  },
};
export const attackics = {
  id: 'attackics',
  shape: 2,
  name: 'MITRE ATT&CK for ICS',
  kind: 'ot',
  parent: 'attack',
  home: 'https://attack.mitre.org/matrices/ics/',
  licence: 'ATT&CK Terms of Use, © The MITRE Corporation',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now }) {
    const d = readAttack(
      await get('https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/ics-attack/ics-attack.json', {
        max: 40e6,
        ms: 60e3,
      }),
      now,
    );
    if (d.tech.length < 40) throw new Error('catalogue looks truncated');
    return { data: d, n: d.tech.length };
  },
};
export const attackmobile = {
  id: 'attackmobile',
  name: 'MITRE ATT&CK for Mobile',
  kind: 'actor',
  parent: 'attack',
  home: 'https://attack.mitre.org/matrices/mobile/',
  licence: 'ATT&CK Terms of Use, © The MITRE Corporation',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now }) {
    const d = readAttack(
      await get(
        'https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/mobile-attack/mobile-attack.json',
        { max: 40e6, ms: 60e3 },
      ),
      now,
    );
    if (d.tech.length < 40) throw new Error('catalogue looks truncated');
    return { data: d, n: d.tech.length };
  },
};
export function readMisp(json) {
  return list(json?.values, 5000)
    .map((v) => {
      const m = v.meta ?? {},
        arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
      return {
        name: text(v.value, 60),
        alias: arr(m.synonyms)
          .map((a) => text(a, 50))
          .slice(0, 40),
        from: country(m.country) ?? named(m['cfr-suspected-state-sponsor']),
        state: !!m['cfr-suspected-state-sponsor'],
        conf: Number(m['attribution-confidence']) || null,
        to: [...new Set(arr(m['cfr-suspected-victims']).map(named).filter(Boolean))],
        what: md(v.description, 500),
        type: text(arr(m['cfr-type-of-incident'])[0], 40) || null,
        sectors: arr(m['cfr-target-category'])
          .map((s) => text(s, 40))
          .slice(0, 6),
        refs: arr(m.refs).map(link).filter(Boolean).slice(0, 4),
      };
    })
    .filter((x) => x.name);
}
export const misp = {
  id: 'misp',
  name: 'MISP Galaxy',
  kind: 'actor',
  home: 'https://github.com/MISP/misp-galaxy',
  licence: 'CC0 1.0',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get }) {
    const d = readMisp(
      await get('https://raw.githubusercontent.com/MISP/misp-galaxy/main/clusters/threat-actor.json', { max: 12e6 }),
    );
    if (d.length < 200) throw new Error('catalogue looks truncated');
    return { data: d, n: d.length };
  },
};
