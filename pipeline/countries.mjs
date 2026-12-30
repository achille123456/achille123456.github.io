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
