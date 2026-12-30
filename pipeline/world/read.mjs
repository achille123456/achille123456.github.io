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
