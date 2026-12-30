/** Outline of a small curve in a 120 × 40 frame. A day without a figure is skipped, not drawn as zero. */
export function spark(y: (number | null)[]) {
  const n = y.length - 1,
    l = y.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  if (l.length < 2) return { line: '', area: '' };
  const top = Math.max(...l.map((p) => p[1]), 1),
    low = Math.min(...l.map((p) => p[1])) > top / 2 ? Math.min(...l.map((p) => p[1])) * 0.98 : 0,
    pts = l.map(([i, v]) => [(i / n) * 120, 37 - ((v - low) / (top - low || 1)) * 31]);
  // Half-way points keep the curve inside the values: it never invents a peak.
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]],
      m = (a[0] + b[0]) / 2;
    d += `C${m.toFixed(1)} ${a[1].toFixed(1)} ${m.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return { line: d, area: `${d}V40H${pts[0][0].toFixed(1)}Z` };
}
/** Change from one week to the next, or nothing when there is nothing to compare with. */
export const change = (now: number, before: number | null | undefined) =>
  before ? Math.round((now / before - 1) * 100) : null;
