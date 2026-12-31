import capitals from '../src/data/capitals.mjs';
export const ISO = new Set(Object.keys(capitals));
const names = new Intl.DisplayNames('en', { type: 'region' });
const byName = new Map([...ISO].map((c) => [names.of(c).toLowerCase(), c]));
for (const [n, c] of Object.entries({
  'russian federation': 'RU',
  turkey: 'TR',
  'hong kong': 'HK',
  macao: 'MO',
  myanmar: 'MM',
  palestine: 'PS',
  gaza: 'PS',
  'czech republic': 'CZ',
  'ivory coast': 'CI',
  lebonon: 'LB',
  'the philippines': 'PH',
  'korea, republic of': 'KR',
  'united states of america': 'US',
}))
  byName.set(n, c);
/** Only an exact country name counts: "Middle East" or a company name gives no location. */
export const named = (s) => byName.get(String(s).trim().toLowerCase()) ?? null;
export const nameOf = (c) => names.of(c);
/** Country of a national domain. Endings sold worldwide say nothing about the owner's country. */
const SOLD = new Set([
  'io',
  'co',
  'ai',
  'me',
  'tv',
  'cc',
  'ws',
  'fm',
  'gg',
  'to',
  'sh',
  'ly',
  'la',
  'so',
  'gl',
  'im',
  'vc',
  'ac',
  'st',
  'cx',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'pw',
  'nu',
  'id',
  'is',
  'in',
  'eu',
  'su',
]);
export function ofDomain(d) {
  const t = String(d)
    .toLowerCase()
    .trim()
    .match(/\.([a-z]{2})$/)?.[1];
  if (!t || SOLD.has(t)) return null;
  const c = t === 'uk' ? 'GB' : t.toUpperCase();
  return ISO.has(c) ? c : null;
}

/**
 * The country of a head office, when a sentence states it: "headquartered in Algiers, Algeria". Only a full country
 * name closing the place counts, only when every such sentence agrees, and never when the text itself doubts.
 * Georgia is left out: it is more often the American state.
 */
const DOUBT = /\b(cannot (confirm|verify)|(may|could|commonly) refers? to|not (certain|sure)|insufficient)\b/i;
export function seat(s) {
  const t = String(s ?? '')
    .slice(0, 1500)
    .replace(/\s+/g, ' ');
  if (DOUBT.test(t)) return null;
  const read = (re) => {
    const found = new Set();
    for (const m of t.matchAll(re)) {
      if (/\b(clients?|customers?|partners?|subsidiar(y|ies)|offices?|branch(es)?)\W*$/i.test(t.slice(0, m.index)))
        continue;
      const l = t
        .slice(m.index + m[0].length, m.index + m[0].length + 120)
        .split(/[.;:()]|,? (?:and|with|that|which|who|is|was|has|since|founded|offering|providing|special)/)[0]
        .split(',')
        .map((x) => x.trim().replace(/^the /i, ''))
        .slice(0, 4);
      const k = l.findIndex((x) => named(x)),
        next = l[k + 1];
      // "Jordan, Minnesota": a place that merely shares the name of a country.
      if (k < 0 || named(l[k]) === 'GE' || (next && /^\p{Lu}[\p{L}'’-]*( \p{Lu}[\p{L}'’-]*)?$/u.test(next))) continue;
      found.add(named(l[k]));
    }
    return found;
  };
  const head = read(/\bheadquarter(?:ed|s)(?: (?:is|are))?(?: located)? (?:in|at) /gi),
    all = head.size ? head : read(/(?<!-)\b(?:based|located) in /gi);
  return all.size === 1 ? [...all][0] : null;
}
