/** What a reader keeps: rules, files and notes. One record in the browser, never sent; other open tabs follow it. */
import { h, s } from './dom';
import { lang } from './fmt';
import { blank, clean, KINDS, type Kind, type Mark, type Shelf } from './rules';
import { words } from './words';

const KEY = 'tellurion.shelf',
  seen = new Set<() => void>();
export const w = words({
  follow: ['Follow', 'Suivre'],
  followed: ['Followed', 'Suivi'],
  keep: ['Keep', 'Garder'],
  kept: ['Kept', 'Gardé'],
  fav: ['Favourites', 'Favoris'],
  full: [
    'This browser refuses to keep anything: nothing was saved.',
    'Ce navigateur refuse de conserver des données : rien n’a été enregistré.',
  ],
});
let now: Shelf | null = null;
export function shelf(): Shelf {
  if (now) return now;
  try {
    now = clean(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? blank());
  } catch {
    now = blank();
  }
  return now;
}
export function put(change: (s: Shelf) => void) {
  const s = structuredClone(shelf());
  change(s);
  now = clean(s);
  let ok = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    ok = false;
  }
  for (const f of seen) f();
  return ok;
}
export const onShelf = (f: () => void) => (seen.add(f), f);
addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  now = null;
  for (const f of seen) f();
});
export const following = (k: Kind, v: string) => shelf().rules.find((r) => r.k === k && r.v === v);
export const addRule = (k: Kind, v: string, n: string, min: 0 | 1 | 2 | 3 = 0) =>
  put((s) => {
    if (!s.rules.some((r) => r.k === k && r.v === v))
      s.rules.unshift({ id: `${k}:${v}`.slice(0, 40), k, v, n, min, on: true, at: new Date().toISOString() });
  });
export const dropRule = (k: Kind, v: string) => put((s) => (s.rules = s.rules.filter((r) => r.k !== k || r.v !== v)));
const STAR = 'M12 3.5l2.6 5.3 5.9.9-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.9z';
const toggle = (
  cls: string,
  icon: string,
  is: () => boolean,
  on: () => void,
  off: () => void,
  a: 'follow' | 'keep',
  b: 'followed' | 'kept',
  what: string,
) => {
  const label = h('span', null),
    el = h(
      'button',
      { type: 'button', class: `mini ${cls}` },
      s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: icon })),
      label,
    ),
    draw = () => {
      const x = is();
      label.textContent = w(x ? b : a);
      el.setAttribute('aria-pressed', String(x));
      el.setAttribute('aria-label', `${w(x ? b : a)}${lang === 'fr' ? '\u00a0' : ''}: ${what}`);
    };
  el.addEventListener('click', () => {
    if (is()) off();
    else on();
    draw();
  });
  draw();
  return el;
};
/** The same button everywhere: pressed once it follows, pressed again it stops. */
export const follow = (k: Kind, v: string, n: string) =>
  toggle(
    'star',
    STAR,
    () => !!following(k, v),
    () => addRule(k, v, n),
    () => dropRule(k, v),
    'follow',
    'followed',
    n,
  );
const inFav = (id: string) => shelf().files.some((f) => f.items.some((m) => m.id === id));
export function keepIn(file: string, m: Omit<Mark, 'at'>) {
  return put((x) => {
    let f = x.files.find((y) => y.id === file);
    if (!f)
      x.files.unshift(
        (f = { id: file, n: file === 'fav' ? w('fav') : file, note: '', items: [], at: new Date().toISOString() }),
      );
    if (!f.items.some((y) => y.id === m.id)) f.items.unshift({ ...m, at: new Date().toISOString() });
  });
}
/** Keeps a sheet in the favourites; it can then be moved to a file. */
export const keep = (id: string, t: string, u: string) =>
  toggle(
    'keep',
    'M6.500 4h11v16L12 16l-5.500 4z',
    () => inFav(id),
    () => keepIn('fav', { id, t, u }),
    () => put((x) => x.files.forEach((f) => (f.items = f.items.filter((m) => m.id !== id)))),
    'keep',
    'kept',
    t,
  );
export const isKind = (k: string): k is Kind => (KINDS as readonly string[]).includes(k);
