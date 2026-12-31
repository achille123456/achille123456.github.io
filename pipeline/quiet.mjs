/**
 * Countries whose organisations named by criminals, or by the press after an attack, are neither published nor counted:
 * a choice of this site, said in its legal notice. Everything else about them stays: addresses, groups, flaws, laws.
 */
import { readFileSync } from 'node:fs';
import { sha } from './clean.mjs';
import { ofDomain } from './countries.mjs';
import { KNOWN, QUIET } from './quiet-list.mjs';
import { key } from './leaks.mjs';

const FIXED = JSON.parse(readFileSync(new URL('./corrections.json', import.meta.url), 'utf8'));
/** A correction checked by hand, then the national domain, then the country typed in the list. */
export const landOf = (c) => FIXED[c.d]?.cc ?? ofDomain(c.d ?? '') ?? c.cc ?? null;
const quiet = (c) => QUIET.includes(landOf(c)),
  mark = (k) => sha(`quiet ${k}`).slice(0, 16),
  names = (c) => [c.v, c.victim, c.d].filter(Boolean).map((x) => key(x)),
  // A very short name would silence strangers.
  marks = (c) =>
    names(c)
      .filter((k) => k.length > 4)
      .map(mark);
/**
 * Takes them out of what was collected, before anything is worked out or written. Only a fingerprint of each name is
 * kept, so that the same organisation named elsewhere without a country is recognised.
 */
export function hush(state) {
  const live = state.rlive?.data,
    all = [
      ...Object.values(live?.months ?? {}).flat(),
      ...(live?.gone ?? []),
      ...Object.values(state.rpast?.data?.years ?? {}).flat(),
      ...(state.rlook?.data?.items ?? []),
      ...(state.rpress?.data?.items ?? []),
      ...(state.hibp?.data?.items ?? []),
    ],
    known = new Set([...KNOWN, ...(state.quiet?.marks ?? []), ...all.filter(quiet).flatMap(marks)]),
    // The same name with a known seat in another country is another organisation.
    keep = (c) => !quiet(c) && (landOf(c) || !marks(c).some((m) => known.has(m))),
    each = (o) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.filter(keep)])),
    put = (id, data) => (state[id]?.data ? { [id]: { ...state[id], data: { ...state[id].data, ...data() } } } : {});
  return {
    ...state,
    ...put('rlive', () => ({ months: each(live.months ?? {}), gone: (live.gone ?? []).filter(keep) })),
    ...put('rpast', () => ({ years: each(state.rpast.data.years ?? {}) })),
    ...put('rlook', () => ({ items: (state.rlook.data.items ?? []).filter(keep) })),
    ...put('rpress', () => ({ items: (state.rpress.data.items ?? []).filter(keep) })),
    ...put('hibp', () => ({ items: (state.hibp.data.items ?? []).filter(keep) })),
    quiet: { marks: [...known].sort() },
  };
}
/** An article that tells of an attack there, or that names one of these organisations. */
export function told(n, marks = []) {
  if (QUIET.includes(n.cc) && n.cat?.some((k) => ['ransomware', 'breach', 'attack', 'ddos'].includes(k))) return true;
  if (!marks.length) return false;
  const w = n.title.match(/[\p{L}\p{N}.-]+/gu) ?? [];
  return w.some((_, i) =>
    [1, 2, 3].some((k) => {
      const s = key(w.slice(i, i + k).join(' '));
      return s.length > 4 && marks.includes(mark(s));
    }),
  );
}
