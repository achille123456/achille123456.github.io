/**
 * Defences shared by the live endpoints. Every upstream is treated as hostile: it may be
 * slow, endless, malformed or compromised, and visitors may ask for the same thing a thousand times.
 */

/** Reads a remote document, giving up beyond `max` bytes: an endless answer must not fill the server's memory. */
export async function read(url, { as = 'json', headers = {}, ms = 9000, max = 2e6, signal } = {}) {
  const limit = AbortSignal.timeout(ms);
  const r = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; Tellurion/1.0)', ...headers },
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error(`HTTP ${r.status}`);
  }
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.byteLength) > max) {
      await reader.cancel();
      throw new Error('answer too large');
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return as === 'json' ? JSON.parse(out) : out;
}

/** JSON answer, cached by the CDN for `fresh` seconds; failures are never cached. */
export const reply = (data, ok, fresh, stale) =>
  new Response(JSON.stringify(data), {
    status: ok ? 200 : 502,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'cache-control': ok ? `public, max-age=60, s-maxage=${fresh}, stale-while-revalidate=${stale}` : 'no-store',
    },
  });

const RETRY = 20e3,
  KEEP = 30 * 6e4;
const kept = new Map();
/**
 * One upstream call per key and period, whatever the query string says and however many visitors ask at once.
 * When a source fails, the last good answer is served for up to half an hour and the source is left alone for 20 s.
 * For Node hosts only: Cloudflare Workers cannot share a pending promise between requests (they use the edge cache).
 */
export async function once(key, seconds, make) {
  let k = kept.get(key);
  if (!k) kept.set(key, (k = { until: 0, busy: null, last: null, at: 0 }));
  if (Date.now() >= k.until) {
    k.busy ??= (async () => {
      const r = await Promise.resolve()
          .then(make)
          .catch(() => reply(null, false)),
        now = { status: r.status, headers: [...r.headers], body: await r.text() };
      if (r.ok) k.at = Date.now();
      if (r.ok || !k.last || Date.now() - k.at > KEEP) k.last = now;
      k.until = Date.now() + (r.ok ? seconds * 1e3 : RETRY);
    })().finally(() => {
      k.busy = null;
    });
    await k.busy;
  }
  return new Response(k.last.body, { status: k.last.status, headers: k.last.headers });
}
