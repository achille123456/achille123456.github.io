/** Versions as NVD writes their ranges: "< 2.17.1", "9.0 → < 9.0.13", "≤ 10.0.5", "1.9.3". */
const NUM = /^v?\d+(?:\.\d+)*$/i;
/** Negative, zero or positive; null when one of the two is not made of numbers alone, so that nobody guesses. */
export function compare(a: string, b: string): number | null {
  if (!NUM.test(a) || !NUM.test(b) || a.length > 60 || b.length > 60) return null;
  const x = a.replace(/^v/i, '').split('.').map(Number),
    y = b.replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
/** True when the version is inside one of the ranges. False says only "not in those we can read": it is never a clean bill. */
export function within(version: string, ranges: string[] | undefined) {
  const one = (range: string) =>
    range.split('→').every((part) => {
      const m = part.trim().match(/^(<|≤)?\s*(\S+)$/);
      if (!m) return false;
      const c = compare(version, m[2]);
      if (c === null) return false;
      // Alone, a bare number is that version; before an arrow, it is where the range starts.
      return m[1] === '<' ? c < 0 : m[1] === '≤' ? c <= 0 : range.includes('→') ? c >= 0 : c === 0;
    });
  return !!ranges?.some(one);
}
