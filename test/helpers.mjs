/** A provider that says exactly what a test wants, and remembers what it was asked. */
export function fake(routes) {
  const seen = [];
  const f = async (url, o = {}) => {
    seen.push({ url: String(url), headers: o.headers ?? {} });
    const hit = Object.entries(routes).find(([k]) => String(url).startsWith(k));
    if (!hit) return new Response('no', { status: 404 });
    const v = typeof hit[1] === 'function' ? hit[1](String(url), o) : hit[1];
    return v instanceof Response ? v : new Response(typeof v === 'string' ? v : JSON.stringify(v));
  };
  f.seen = seen;
  return f;
}
export const NOW = Date.parse('2026-12-30T12:00:00Z');
export const quick = async () => {};
/** A state with one item of every kind, and hostile text wherever a provider could put some. */
export const EVIL = '<img src=x onerror=alert(1)>"\'><script>alert(1)</script>\u202e';
