/** The reader's choices. They stay in the browser; without storage the defaults apply. */
type Name =
  | 'calm'
  | 'view'
  | 'keys'
  | 'notify'
  | 'home'
  | 'mode'
  | 'music'
  | 'rail'
  | 'follow'
  | 'leaks-seen'
  | 'stock'
  | 'warn-seen'
  | 'zone';
export function likes(k: Name) {
  try {
    return localStorage.getItem(`tellurion.${k}`);
  } catch {
    return null;
  }
}
export function prefer(k: Name, v: string) {
  try {
    localStorage.setItem(`tellurion.${k}`, v);
  } catch {}
}
/** Everything the site ever kept in this browser: watch, questions, products, settings, and the orbits read by the world pages. */
export function forget() {
  try {
    for (const k of Object.keys(localStorage)) if (/^(tellurion\.|tl-)/.test(k)) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {}
}
