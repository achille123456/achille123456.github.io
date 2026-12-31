/** The reader's choices. They stay in the browser; without storage the defaults apply. */
type Name =
  | 'calm'
  | 'view'
  | 'keys'
  | 'notify'
  | 'home'
  | 'mode'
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
