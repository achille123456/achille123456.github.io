/**
 * The only door to the outside. Every provider is treated as hostile: it may be slow, endless,
 * malformed, compromised, or try to send us somewhere else.
 *  - https only, and only hosts declared by a connector (redirects are checked one by one)
 *  - hard limits on time and size
 *  - error messages never carry a URL's query string or a header: that is where keys live
 */
const AGENT = 'Mozilla/5.0 (compatible; Tellurion-CTI/2.0)';

export function door(hosts, { fetch: send = fetch } = {}) {
  const open = new Set(hosts);
  const check = (raw, base) => {
    const u = new URL(raw, base);
    if (u.protocol !== 'https:' || u.port || u.username || u.password) throw new Error('refused address');
    if (!open.has(u.hostname)) throw new Error(`host not allowed: ${u.hostname.slice(0, 80)}`);
    return u;
  };
  return async function get(url, { as = 'json', headers = {}, method = 'GET', body, ms = 30e3, max = 5e6 } = {}) {
    let u = check(url);
    const first = u.hostname,
      signal = AbortSignal.timeout(ms);
    for (let hop = 0; ; hop++) {
      // Keys are for the host they were meant for: a redirect elsewhere never carries them.
      const h = { 'user-agent': AGENT, ...(u.hostname === first ? headers : {}) };
      const r = await send(u, { method, body, headers: h, signal, redirect: 'manual' });
      if (r.status >= 300 && r.status < 400) {
        await r.body?.cancel();
        if (hop >= 3 || method !== 'GET') throw new Error('too many redirects');
        u = check(r.headers.get('location') ?? '', u);
        continue;
      }
      if (!r.ok) {
        await r.body?.cancel();
        throw new Error(`HTTP ${r.status}`);
      }
      if (Number(r.headers.get('content-length')) > max) {
        await r.body?.cancel();
        throw new Error('answer too large');
      }
      const parts = [];
      let size = 0;
      for await (const c of r.body ?? []) {
        if ((size += c.byteLength) > max) throw new Error('answer too large');
        parts.push(c);
      }
      const all = Buffer.concat(parts);
      return as === 'bytes' ? all : as === 'text' ? all.toString('utf8') : JSON.parse(all.toString('utf8'));
    }
  };
}
