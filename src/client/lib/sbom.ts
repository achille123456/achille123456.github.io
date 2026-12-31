/**
 * Lists of components: CycloneDX and SPDX in JSON, package-lock.json, requirements.txt. Read as text, never run; nothing is
 * fetched and nothing leaves the browser. Whatever the file holds is treated as hostile.
 */
import { within } from './versions.ts';

export interface Part {
  name: string;
  version: string | null;
  /** npm, PyPI, Maven… as OSV names them, when the file says so. */
  eco: string | null;
  purl: string | null;
  licence: string[];
  supplier: string | null;
  cpe: string | null;
}
export interface Bom {
  kind: 'CycloneDX' | 'SPDX' | 'package-lock' | 'requirements';
  spec: string | null;
  /** The program described, who wrote the list and when. */
  subject: string | null;
  author: string | null;
  at: string | null;
  links: number;
  parts: Part[];
  /** Flaws the file itself declares. */
  cves: string[];
  /** Components past the limit, not read. */
  left: number;
}
export type Fault = 'big' | 'text' | 'kind' | 'empty';
export const LIMIT = { bytes: 30e6, parts: 20000 };
const ECO: Record<string, string> = {
  npm: 'npm',
  pypi: 'PyPI',
  gem: 'RubyGems',
  cargo: 'crates.io',
  maven: 'Maven',
  nuget: 'NuGet',
  golang: 'Go',
  composer: 'Packagist',
  deb: 'Debian',
  rpm: 'RPM',
  apk: 'Alpine',
  docker: 'Docker',
};
type Any = Record<string, unknown>;
const obj = (x: unknown): Any => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Any) : {}),
  arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []),
  str = (x: unknown, n = 300) => {
    if (typeof x !== 'string') return null;
    // eslint-disable-next-line no-control-regex
    const s = x.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim();
    return s && !/^(NOASSERTION|NONE)$/i.test(s) ? s.slice(0, n) : null;
  };
const undo = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** pkg:npm/%40scope/name@1.2.3?x=y#z */
export function purl(p: string | null) {
  const m = p?.match(/^pkg:(?:\/\/)?([a-z][a-z\d.+-]{0,40})\/([^?#]{1,400})/i);
  if (!m) return null;
  const type = m[1].toLowerCase(),
    at = m[2].lastIndexOf('@'),
    path = at > 0 ? m[2].slice(0, at) : m[2],
    bits = path.split('/').filter(Boolean).map(undo),
    name =
      type === 'maven'
        ? bits.at(-1)!
        : type === 'deb' || type === 'rpm' || type === 'apk'
          ? bits.at(-1)!
          : bits.join('/');
  return name ? { eco: ECO[type] ?? type, name, version: at > 0 ? undo(m[2].slice(at + 1)) : null } : null;
}
function licences(x: unknown): string[] {
  return arr(x)
    .slice(0, 20)
    .map((l) => str(obj(l).expression, 120) ?? str(obj(obj(l).license).id, 120) ?? str(obj(obj(l).license).name, 120))
    .filter((l) => !!l) as string[];
}
const from = (o: Omit<Partial<Part>, 'name'> & { name: string | null }): Part | null => {
  const p = purl(o.purl ?? null),
    name = p?.name ?? o.name;
  return name
    ? {
        name,
        version: o.version ?? str(p?.version, 100),
        eco: p?.eco ?? o.eco ?? null,
        purl: o.purl ?? null,
        licence: o.licence ?? [],
        supplier: o.supplier ?? null,
        cpe: o.cpe ?? null,
      }
    : null;
};
const CVE = /^CVE-\d{4}-\d{4,7}$/i;
function cyclone(d: Any): Bom {
  const parts: Part[] = [],
    meta = obj(d.metadata),
    head = obj(meta.component),
    // Components can hold components: walked with a list, so that no depth can exhaust the browser.
    queue = arr(d.components).slice();
  let left = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = obj(queue[i]);
    if (parts.length >= LIMIT.parts) {
      left++;
      continue;
    }
    for (const x of arr(c.components)) queue.push(x);
    const group = str(c.group, 200),
      name = str(c.name),
      p = from({
        name: name && group && /^@/.test(group) ? `${group}/${name}` : name,
        version: str(c.version, 100),
        purl: str(c.purl, 500),
        licence: licences(c.licenses),
        supplier: str(obj(c.supplier).name) ?? str(c.publisher) ?? str(c.author),
        cpe: str(c.cpe, 300),
      });
    if (p) parts.push(p);
  }
  return {
    kind: 'CycloneDX',
    spec: str(d.specVersion, 20),
    subject: [str(head.name), str(head.version, 100)].filter(Boolean).join(' ') || null,
    author:
      str(obj(arr(meta.authors)[0]).name) ??
      str(obj(arr(meta.tools)[0]).name) ??
      str(obj(arr(obj(meta.tools).components)[0]).name),
    at: str(meta.timestamp, 40),
    links: arr(d.dependencies).length,
    parts,
    cves: [
      ...new Set(
        arr(d.vulnerabilities)
          .slice(0, LIMIT.parts)
          .map((v) => str(obj(v).id, 40)?.toUpperCase() ?? '')
          .filter((v) => CVE.test(v)),
      ),
    ],
    left,
  };
}
function spdx(d: Any): Bom {
  const all = arr(d.packages),
    who = arr(obj(d.creationInfo).creators).map((x) => str(x)),
    about = new Set(arr(d.documentDescribes).map((x) => str(x)));
  let subject: string | null = null;
  for (const r of arr(d.relationships))
    if (obj(r).relationshipType === 'DESCRIBES') about.add(str(obj(r).relatedSpdxElement));
  const parts: Part[] = [],
    cves = new Set<string>();
  for (const x of all.slice(0, LIMIT.parts)) {
    const c = obj(x),
      name = str(c.name),
      refs = arr(c.externalRefs).map(obj),
      ref = (t: RegExp) => str(refs.find((r) => t.test(String(r.referenceType)))?.referenceLocator, 500);
    for (const r of refs)
      for (const m of String(r.referenceLocator)
        .slice(0, 500)
        .match(/CVE-\d{4}-\d{4,7}/gi) ?? [])
        cves.add(m.toUpperCase());
    if (about.has(str(c.SPDXID)) && all.length > 1) {
      subject ??= [name, str(c.versionInfo, 100)].filter(Boolean).join(' ') || null;
      continue;
    }
    const lic = str(c.licenseConcluded, 120) ?? str(c.licenseDeclared, 120),
      p = from({
        name,
        version: str(c.versionInfo, 100),
        purl: ref(/purl$/i),
        cpe: ref(/^cpe2[23]Type$/i),
        licence: lic ? [lic] : [],
        supplier: str(c.supplier)?.replace(/^(Organization|Person): /, '') ?? null,
      });
    if (p) parts.push(p);
  }
  return {
    kind: 'SPDX',
    spec: str(d.spdxVersion, 20),
    subject: subject ?? str(d.name),
    author:
      who
        .find((x) => x?.startsWith('Tool:'))
        ?.slice(5)
        .trim() ??
      who.find((x) => !!x) ??
      null,
    at: str(obj(d.creationInfo).created, 40),
    links: arr(d.relationships).length,
    parts,
    cves: [...cves],
    left: Math.max(0, all.length - LIMIT.parts),
  };
}
function lock(d: Any): Bom {
  const all = Object.entries(obj(d.packages)).filter(([k]) => k.includes('node_modules/')),
    parts = all.slice(0, LIMIT.parts).map(([k, v]) => {
      const o = obj(v),
        lic = str(o.license, 120);
      return from({
        name: str(o.name) ?? str(k.slice(k.lastIndexOf('node_modules/') + 13)),
        version: str(o.version, 100),
        eco: 'npm',
        licence: lic ? [lic] : [],
      });
    });
  return {
    kind: 'package-lock',
    spec: String(d.lockfileVersion ?? '').slice(0, 5) || null,
    subject: [str(d.name), str(d.version, 100)].filter(Boolean).join(' ') || null,
    author: null,
    at: null,
    links: all.reduce((n, [, v]) => n + Object.keys(obj(obj(v).dependencies)).length, 0),
    parts: parts.filter((p) => !!p) as Part[],
    cves: [],
    left: Math.max(0, all.length - LIMIT.parts),
  };
}
function pip(text: string): Bom | null {
  const parts: Part[] = [];
  let odd = 0;
  for (const raw of text.split('\n', LIMIT.parts)) {
    const l = raw.replace(/(^|\s)#.*/, '').trim();
    if (!l || l.startsWith('-')) continue;
    const m = l.match(/^([a-z\d][\w.-]{0,100})(?:\[[\w ,.-]{0,100}\])?\s*(?:(===?|[<>~!]=?)\s*([\w.*+!-]{1,60}))?/i);
    if (!m) odd++;
    else
      parts.push({
        name: m[1],
        version: m[2]?.startsWith('==') && !m[3].includes('*') ? m[3] : null,
        eco: 'PyPI',
        purl: null,
        licence: [],
        supplier: null,
        cpe: null,
      });
  }
  return parts.length && odd <= parts.length / 10
    ? { kind: 'requirements', spec: null, subject: null, author: null, at: null, links: 0, parts, cves: [], left: 0 }
    : null;
}
export function read(text: string, name = ''): Bom | Fault {
  if (text.length > LIMIT.bytes) return 'big';
  let b: Bom | null = null;
  if (/^\s*\{/.test(text)) {
    let d: Any;
    try {
      d = obj(JSON.parse(text));
    } catch {
      return 'text';
    }
    b =
      d.bomFormat === 'CycloneDX'
        ? cyclone(d)
        : typeof d.spdxVersion === 'string'
          ? spdx(d)
          : d.lockfileVersion
            ? lock(d)
            : null;
  } else if (/\.txt$/i.test(name) || !/^\s*[<[]/.test(text)) b = pip(text);
  if (!b) return 'kind';
  return b.parts.length ? b : 'empty';
}

export const key = (eco: string, name: string) =>
  // PyPI holds "My_Package" and "my-package" for one and the same.
  `${eco}|${eco === 'PyPI' ? name.toLowerCase().replace(/[-_.]+/g, '-') : name.toLowerCase()}`;
type Pack = [id: string, name: string, eco: string, day: string, n: number, by: string[], versions: string[]];
export interface Bad {
  part: Part;
  pack: Pack;
  /** The very version reported, or only the same name. */
  exact: boolean;
}
export function malicious(parts: Part[], packs: Pack[]): Bad[] {
  const by = new Map<string, Pack[]>();
  for (const p of packs) {
    const k = key(p[2], p[1]);
    by.set(k, [...(by.get(k) ?? []), p]);
  }
  return parts.flatMap((part) =>
    (part.eco ? (by.get(key(part.eco, part.name)) ?? []) : []).map((pack) => ({
      part,
      pack,
      // No version listed: the whole package is malicious.
      exact: !pack[6].length || (!!part.version && pack[6].includes(part.version)),
    })),
  );
}
interface Flaw {
  c: string;
  ve: string;
  p: string;
  k?: 1;
  ver?: string[];
}
/** A few libraries do not bear the name of their product. Each pair was read in the CISA list and in the registries. */
const ALIAS: Record<string, string> = {
  'log4j-core': 'log4j2',
  'log4j-api': 'log4j2',
  'spring-webmvc': 'springframework',
  'spring-webflux': 'springframework',
  'spring-beans': 'springframework',
  'spring-core': 'springframework',
  'spring-cloud-gateway-server': 'springcloudgateway',
  'spring-cloud-config-server': 'springcloudconfigurationconfigserver',
  'spring-data-commons': 'springdatacommons',
  'struts2-core': 'struts2',
  'tomcat-embed-core': 'tomcat',
  'tomcat-catalina': 'tomcat',
  'activemq-broker': 'activemq',
  'shiro-core': 'shiro',
  'laravel/framework': 'laravelframework',
  'livewire/livewire': 'livewire',
  'facade/ignition': 'ignition',
  'spatie/laravel-ignition': 'ignition',
  'phpunit/phpunit': 'phpunit',
  'phpmailer/phpmailer': 'phpmailer',
  'drupal/core': 'drupalcore',
  'craftcms/cms': 'craftcms',
  'react-server-dom-webpack': 'reactservercomponents',
  'react-server-dom-turbopack': 'reactservercomponents',
  'react-server-dom-parcel': 'reactservercomponents',
  next: 'nextjs',
  rails: 'rubyonrails',
  'apache-airflow': 'airflow',
  'apache-superset': 'superset',
};
const flat = (s: string) => s.toLowerCase().replace(/[^a-z\d]+/g, '');
export interface Hit<F> {
  part: Part;
  flaw: F;
  /** The version is in a range published by NVD. When not, only the product is known to match. */
  inside: boolean;
}
export function exploited<F extends Flaw>(parts: Part[], flaws: F[]): Hit<F>[] {
  const by = new Map<string, F[]>(),
    put = (k: string, f: F) => {
      if (k.length > 1) by.set(k, [...(by.get(k) ?? []), f]);
    };
  for (const f of flaws) {
    if (!f.k) continue;
    for (const k of new Set([flat(f.p), flat(`${f.ve} ${f.p}`)])) put(k, f);
  }
  return parts.flatMap((part) => {
    const cpe = part.cpe?.match(/^cpe:(?:2\.3:|\/)[aoh]:([^:]+):([^:]+)/i),
      names = new Set([
        ALIAS[part.name.toLowerCase()] ?? flat(part.name),
        ...(cpe ? [flat(cpe[2]), flat(`${cpe[1]} ${cpe[2]}`)] : []),
      ]),
      found = new Map<string, F>();
    for (const n of names) for (const f of by.get(n) ?? []) found.set(f.c, f);
    return [...found.values()].map((flaw) => ({
      part,
      flaw,
      inside: !!part.version && within(part.version, flaw.ver),
    }));
  });
}
/** Licences that ask to share source code. A reminder to read them, not legal advice. */
export const shares = (l: string) => /\b(A?GPL|SSPL|EUPL|OSL|CC-BY-SA)\b/i.test(l) && !/\bLGPL\b/i.test(l);
