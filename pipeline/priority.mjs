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
