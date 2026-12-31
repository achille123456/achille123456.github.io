/**
 * Three notions, never mixed:
 *   severity    how much damage the thing itself can do (CVSS for a flaw)
 *   confidence  how far the information can be trusted (score.mjs)
 *   priority    how soon a reader should look into it, 1 to 4, always with its reasons
 * What is exposed and how critical the machines are is only known by the reader: the rule says nothing about it.
 */
export function priority(v, now = Date.now()) {
  const why = [],
    add = (c, k) => (c && why.push(k), !!c);
  const used = [add(v.k, 'kev'), add(v.eu, 'eu'), add(v.ss?.[0] === 2, 'act')].some(Boolean),
    ransom = add(v.r, 'ransom'),
    tool = [add(v.x?.m, 'msf'), add(v.x?.e, 'edb'), add(!v.x?.m && !v.x?.e && (v.x?.p || v.ss?.[0] === 1), 'poc')].some(
      Boolean,
    ),
    likely = add(v.e >= 0.5, 'epss50'),
    some = add(v.e >= 0.1 && v.e < 0.5, 'epss10') || likely,
    auto = add(v.ss?.[1], 'auto'),
    // Since when it is known to be exploited, whoever says it first.
    since = [v.a, v.eu?.[1]].filter(Boolean).sort()[0],
    age = since ? (now - Date.parse(since)) / 864e5 : Infinity,
    fresh = add(used && age < 30, 'new'),
    worst = add(v.s >= 9, 'cvss9');
  const level =
    used && (fresh || (age < 365 && (ransom || likely)))
      ? 1
      : used || (tool && some)
        ? 2
        : worst || some || tool
          ? 3
          : 4;
  return [level, why];
}
/** Same question for an event of the feed. A flaw takes the level worked out above. */
export function eventPriority(e, flaw) {
  if (flaw) return flaw;
  if (e.type === 'kev') return 1;
  if (e.type === 'advisory' || e.type === 'ot') return e.sev === 'critical' ? 2 : 3;
  if (e.type === 'cve') return 3;
  // Something to look for at home: addresses, files, package names.
  if (e.type === 'c2' || e.type === 'pkg' || ((e.type === 'report' || e.type === 'apt' || e.type === 'malware') && e.n))
    return 3;
  return 4;
}
/** Share of each question in the score of a flaw. Exposure and assets are known by the reader alone. */
export const WEIGHTS = { used: 40, open: 20, epss: 15, asset: 15, cvss: 10 };
const OPEN = { internet: 1, inside: 0.5, apart: 0.15 },
  ASSET = { vital: 1, major: 0.6, minor: 0.25 };
/**
 * Score out of 100 on several questions. One without an answer is left out and the rest is brought back to 100:
 * not knowing never counts as good or bad news. `known` says what share of the questions was answered.
 */
export function rank(v, mine = {}) {
  const used = v.k || v.eu || v.ss?.[0] === 2,
    n = {
      used: used ? (v.r ? 1 : 0.9) : v.x?.m || v.x?.e ? 0.5 : v.x?.p || v.ss?.[0] === 1 ? 0.35 : 0,
      open: Object.hasOwn(OPEN, mine.open ?? '') ? OPEN[mine.open] : null,
      epss: v.e ?? null,
      asset: Object.hasOwn(ASSET, mine.asset ?? '') ? ASSET[mine.asset] : null,
      cvss: v.s === null || v.s === undefined ? null : v.s / 10,
    },
    parts = Object.entries(WEIGHTS).map(([k, w]) => [k, w, n[k]]),
    known = parts.reduce((a, [, w, x]) => a + (x === null ? 0 : w), 0);
  return { score: Math.round((parts.reduce((a, [, w, x]) => a + w * (x ?? 0), 0) / known) * 100), known, parts };
}
const bits = (s) =>
  String(s ?? '')
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .filter(Boolean);
/** The ranges of the product itself come first, without its name. Those of the other products of the record keep theirs. */
export function ranges(ver, ...names) {
  const has = names.flatMap(bits),
    own = [],
    rest = [];
  for (const x of ver ?? []) {
    const i = x.indexOf(' : ');
    if (i < 0) own.push(x);
    else {
      const w = bits(x.slice(0, i)).filter((y) => !/^(software|firmware)$/.test(y));
      // "log4j" is the product "Log4j2"; "http server" is not "Oracle", whatever else the record says.
      if (w.length && w.every((y) => has.some((z) => z === y || (y.length > 3 && z.replace(/\d+$/, '') === y))))
        own.push(x.slice(i + 3));
      else rest.push(x);
    }
  }
  return [...new Set([...own, ...rest])].slice(0, 6);
}
/**
 * First version that the source does not list as affected, for each branch. Nothing when it only gives affected ones.
 * A range that bears the name of another product says nothing of this one.
 */
export const fixedIn = (ver) => [
  ...new Set(
    (ver ?? [])
      .filter((x) => !x.includes(' : '))
      .map((x) => /(?:^|→ )< (.+)$/.exec(x)?.[1])
      .filter(Boolean),
  ),
];
