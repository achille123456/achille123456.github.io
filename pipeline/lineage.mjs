/**
 * How malware changes with time. Two things are read here, and nothing is guessed:
 *   kin    a tie between two families, only when a published description writes it; the sentence is kept as the proof
 *   gangs  the life of each ransomware group, year by year, in the claims of the open archive
 * Two families that only look alike by their name are never tied.
 */
const flat = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
/** Names of families that are first of all something else: a description that says "based on Windows" ties nothing. */
const NOT = new Set(
  'windows linux android macos python powershell office chrome telegram discord github tor http https dns java golang rust delphi microsoft google cisco talos kaspersky eset symantec proofpoint team group ransomware backdoor trojan malware botnet stealer loader rat bot worm the this that these new china russia iran north korea russian chinese iranian korean cobalt open source net dll exe api aes rsa indrik wizard spider panda kitten bear tool toolkit panel nsa cia ddos iot p2p us uk eu'.split(
    ' ',
  ),
);
const RELS = [
  // [relation, what is written before the other name]
  [
    'after',
    /\b(?:successors? (?:of|to)|rebrand(?:ed|ing)?(?: (?:version|name))? (?:of|from|or evolution of)|evolution of|evolved from|renamed from|replacement (?:for|of)|formerly (?:known as|called))\b/gi,
  ],
  [
    'from',
    /\b(?:based (?:up)?on|derived from|built (?:up)?(?:on|from)|forked from|fork of|reus(?:es|ing|ed) (?:the )?(?:source )?code (?:of|from)|(?:leaked )?source code of|borrow(?:s|ed) code from|offspring of|descendant of)\b/gi,
  ],
  [
    'variant',
    /\b(?:variants?|modified version|custom(?:i[sz]ed)? version|new(?:er)? version|updated version|mobile version|linux version|port) of\b/gi,
  ],
  [
    'alike',
    /\b(?:shares? (?:[a-z-]+ ){0,3}code (?:[a-z]+ ){0,2}with|code (?:overlaps?|similarit(?:y|ies)) (?:with|to)|(?:shares? |has |have |shows? )?(?:[a-z]+ )?(?:code )?similarit(?:y|ies) (?:to|with))\b/gi,
  ],
];
const NO = /\b(?:not|no|unlike|unrelated|never|incorrectly|mistaken\w*|differs?|different)\b/i,
  MAYBE =
    /\b(?:believed|possibl[ey]|might|may|likely|unknown|unclear|suspect\w*|tentatively|probabl[ey]|apparently|seems?|appears?|could|reportedly|allegedly|assessed|think)\b/i;
/** The first family named right after the words of the relation. */
function after(rest, names) {
  const words = rest
    .replace(/^[\s:,'"“”‘’(-]+/, '')
    .split(/\s+/)
    .slice(0, 9);
  for (let i = 0; i < Math.min(words.length, 6); i++) {
    for (let n = 3; n > 0; n--) {
      const said = words.slice(i, i + n).join(' '),
        k = flat(said.replace(/[’']s\b/g, ''));
      // A name bears a capital or a figure; "a new family" does not.
      if (k.length < 3 || NOT.has(k) || !/[A-Z\d]/.test(words[i] ?? '')) continue;
      const short = k.replace(/(ransomware|malware|trojan|backdoor|rat|botnet|worm)$/, ''),
        x = names.get(k) ?? (NOT.has(short) ? undefined : names.get(short));
      if (x) return x;
    }
    // Past the end of the clause, the next name is another subject.
    if (/[.;:)]$/.test(words[i]) || /^(in|by|used|that|which|for|with|and|written|on)$/i.test(words[i])) return null;
  }
  return null;
}
/** families: [{ n, a, w, s }] with the description w. Returns [from, to, relation, sentence, unsure, ATT&CK number or 0]. */
export function kin(families, called = (n) => n) {
  // A name can belong to two families, a gang and a spyware for instance: the one of the same kind is meant, or nobody.
  const list = new Map(),
    call = (n, f) => {
      const k = flat(n),
        l = list.get(k) ?? list.set(k, []).get(k);
      if (!l.includes(f)) l.push(f);
    };
  for (const f of families) if (flat(f.n).length > 2) call(f.n.replace(/ \((?:ransomware|S\d+|other)\)$/, ''), f);
  for (const f of families) for (const n of f.a ?? []) if (flat(n).length > 3 && !list.has(flat(n))) call(n, f);
  const of = (child) => ({
    has: (k) => !!pick(k, child),
    get: (k) => pick(k, child),
  });
  function pick(k, child) {
    const l = list.get(k);
    return l && (l.length === 1 ? l[0] : l.find((x) => x !== child && x.k && x.k === child.k));
  }
  const out = new Map();
  for (const f of families) {
    const names = of(f);
    for (const said of String(f.w ?? '').split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      // A description often tells of its relatives: the sentence must be about the family itself.
      const first = said.split(/\s+/).slice(0, 14).join(' '),
        about =
          [f.n, ...(f.a ?? [])].some((n) => flat(first).includes(flat(n))) ||
          /^(It|This|The (?:malware|ransomware|family|trojan|backdoor|RAT|botnet|bot)|A[n]? |Ransomware|Based|Successor|Variant|Custom|Banking|Modified)\b/.test(
            said,
          );
      if (!about || /\bunclear\b|\bunknown (if|whether)\b/i.test(said)) continue;
      const put = (to, rel) => {
        if (!to || to === f || flat(to.n) === flat(f.n)) return;
        const k = `${f.n}\n${to.n}`;
        if (!out.has(k)) out.set(k, [f.n, to.n, rel, said.slice(0, 260), MAYBE.test(said) ? 1 : 0, f.s ?? 0]);
      };
      for (const [rel, re] of RELS)
        for (const m of said.matchAll(re)) {
          if (NO.test(said.slice(Math.max(0, m.index - 40), m.index))) continue;
          put(after(said.slice(m.index + m[0].length), names), rel);
        }
      // "Mirai variant", "a CryptoWire variant"
      for (const m of said.matchAll(/\b([A-Z][\w.-]*(?: [A-Z][\w.-]*)?)(?: ransomware| malware)?[ -]variant\b/g)) {
        if (NO.test(said.slice(Math.max(0, m.index - 40), m.index))) continue;
        const k = [flat(m[1]), flat(m[1].split(' ').at(-1))].find((x) => names.has(x) && !NOT.has(x));
        put(names.get(k), 'variant');
      }
    }
  }
  // Two descriptions that each point at the other: one tie is enough.
  const seen = new Set();
  return [...out.values()].filter(([a, b]) => {
    // Two names of one family in the catalogue: not a tie.
    if (called(a) === called(b)) return false;
    const k = [a, b].sort().join('\n');
    return !seen.has(k) && seen.add(k);
  });
}
const DAY = 864e5;
/** claims: every claim known, any order. Years from the first claim to now. */
export function gangs(claims, now) {
  const by = new Map(),
    last = new Date(now).getUTCFullYear();
  let from = last;
  for (const c of claims) {
    const y = Number(c.pub.slice(0, 4)),
      x = by.get(c.g) ?? by.set(c.g, { g: c.g, n: 0, first: c.pub, last: c.pub, y: {}, cc: new Map() }).get(c.g);
    if (!(y > 2000 && y <= last)) continue;
    x.n++;
    x.y[y] = (x.y[y] ?? 0) + 1;
    if (c.pub < x.first) x.first = c.pub;
    if (c.pub > x.last) x.last = c.pub;
    if (c.cc) x.cc.set(c.cc, (x.cc.get(c.cc) ?? 0) + 1);
    from = Math.min(from, y);
  }
  const years = Array.from({ length: last - from + 1 }, (_, i) => from + i);
  return {
    years,
    // group, claims, first, last, one figure a year, three countries most named, 1 new · 2 silent for ninety days
    rows: [...by.values()]
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n || (a.g < b.g ? -1 : 1))
      .map((x) => [
        x.g,
        x.n,
        x.first.slice(0, 10),
        x.last.slice(0, 10),
        years.map((y) => x.y[y] ?? 0),
        [...x.cc].sort((a, b) => b[1] - a[1]).slice(0, 3),
        now - Date.parse(x.first) < 90 * DAY ? 1 : now - Date.parse(x.last) > 90 * DAY ? 2 : 0,
      ]),
  };
}
