/**
 * A read-only TAXII 2.1 server for the STIX collections of the platform. The public site is made of static files and
 * cannot answer TAXII, so this one is started where it is needed:
 *
 *   node tools/taxii.mjs                                   the public data, on http://127.0.0.1:6100/taxii2/
 *   node tools/taxii.mjs --from ./live/v1 --port 7000      a folder on this machine
 *
 * It needs no package, keeps nothing on disk and never contacts an address found in the data.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const TYPE = 'application/taxii+json;version=2.1';
const PUBLIC = 'https://tellurion-dz.github.io/v1',
  PAGE = 500,
  MOST = 5000,
  FRESH = 6e5,
  BIGGEST = 64e6;

async function read(from, file) {
  if (!/^https?:/.test(from)) return JSON.parse(await readFile(join(from, file), 'utf8'));
  const r = await fetch(`${from}/${file}`, { signal: AbortSignal.timeout(3e4), redirect: 'error' });
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
  const text = await r.text();
  if (text.length > BIGGEST) throw new Error(`${file}: too big`);
  return JSON.parse(text);
}
/** Collections with their objects, read again when they are ten minutes old. The last good ones serve during a fault. */
function store(from) {
  let kept,
    at = 0,
    busy;
  const load = async () => {
    const { at: made, collections } = await read(from, 'stix/index.json');
    return new Map(
      await Promise.all(
        collections.map(async (c) => {
          if (!/^stix\/[\w-]+\.json$/.test(c.file)) throw new Error('unexpected file name');
          const objects = (await read(from, c.file)).objects
            .map((o) => ({ o, added: o.modified ?? o.created ?? made }))
            // TAXII lists the oldest first, so that a client can resume where it stopped.
            .sort((a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : a.o.id < b.o.id ? -1 : 1));
          return [c.id, { ...c, objects }];
        }),
      ),
    );
  };
  return async () => {
    if (kept && Date.now() - at < FRESH) return kept;
    busy ??= load().finally(() => (busy = undefined));
    try {
      kept = await busy;
      at = Date.now();
    } catch (e) {
      if (!kept) throw e;
    }
    return kept;
  };
}
const fault = (status, title) => ({ status, body: { title, http_status: String(status) } });
const list = (q, k) => q.get(`match[${k}]`)?.split(',').filter(Boolean);
/** The objects a request asks for, and where the next page starts. */
function pick(all, q, id) {
  const limit = q.has('limit') ? Number(q.get('limit')) : PAGE,
    next = q.has('next') ? Number(q.get('next')) : 0,
    after = q.get('added_after'),
    ids = id ? [id] : list(q, 'id'),
    types = list(q, 'type'),
    specs = list(q, 'spec_version'),
    versions = list(q, 'version') ?? ['last'];
  if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(next) || next < 0) return null;
  if (after && Number.isNaN(Date.parse(after))) return null;
  // One version of each object is kept: it is the first and the last one.
  const one = versions.some((v) => ['first', 'last', 'all'].includes(v)),
    found = all.filter(
      ({ o, added }) =>
        (!ids || ids.includes(o.id)) &&
        (!types || types.includes(o.type)) &&
        (!specs || specs.includes(o.spec_version ?? '2.0')) &&
        (one || versions.includes(o.modified ?? o.created)) &&
        (!after || Date.parse(added) > Date.parse(after)),
    ),
    size = Math.min(limit, MOST),
    page = found.slice(next, next + size),
    more = next + size < found.length;
  return { page, more, ...(more ? { next: String(next + size) } : {}) };
}
const about = ({ id, title, description }) => ({
  id,
  title,
  description,
  can_read: true,
  can_write: false,
  media_types: ['application/stix+json;version=2.1'],
});

export function taxii(from = PUBLIC) {
  const get = store(from);
  async function answer(req) {
    const { pathname, searchParams: q } = new URL(req.url, 'http://localhost'),
      p = pathname.split('/').filter(Boolean),
      accept = req.headers.accept ?? '*/*';
    if (p[0] !== 'taxii2') return fault(404, 'Not found');
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return fault(p.length > 1 ? 403 : 405, 'This server is read-only');
    if (!/\*\/\*|application\/\*|application\/taxii\+json(?!\s*;\s*version=(?!2\.1))/.test(accept))
      return fault(406, `Accept must allow ${TYPE}`);
    if (p.length === 1)
      return {
        body: {
          title: 'Tellurion',
          description: 'Open sources about cyber threats, read-only.',
          default: '/taxii2/tellurion/',
          api_roots: ['/taxii2/tellurion/'],
        },
      };
    if (p[1] !== 'tellurion') return fault(404, 'Unknown API root');
    if (p.length === 2) return { body: { title: 'Tellurion', versions: [TYPE], max_content_length: 1024 } };
    if (p[2] !== 'collections') return fault(404, 'Not found');
    const all = await get();
    if (p.length === 3) return { body: { collections: [...all.values()].map(about) } };
    const c = all.get(p[3]);
    if (!c) return fault(404, 'Unknown collection');
    if (p.length === 4) return { body: about(c) };
    if ((p[4] !== 'objects' && p[4] !== 'manifest') || p.length > 7 || (p[4] === 'manifest' && p.length > 5))
      return fault(404, 'Not found');
    if (p.length === 7 && p[6] !== 'versions') return fault(404, 'Not found');
    const id = p[5] && decodeURIComponent(p[5]);
    if (id && !c.objects.some((x) => x.o.id === id)) return fault(404, 'Unknown object');
    const r = pick(c.objects, q, id);
    if (!r) return fault(400, 'Wrong filter');
    const { page, more, next } = r,
      rest = more ? { more, next } : { more: false };
    return {
      dates: page.length ? [page[0].added, page.at(-1).added] : null,
      body: !page.length
        ? {}
        : p[6]
          ? { ...rest, versions: page.map((x) => x.o.modified ?? x.o.created) }
          : p[4] === 'manifest'
            ? {
                ...rest,
                objects: page.map(({ o, added }) => ({
                  id: o.id,
                  date_added: added,
                  version: o.modified ?? o.created ?? added,
                  media_type: 'application/stix+json;version=2.1',
                })),
              }
            : { ...rest, objects: page.map((x) => x.o) },
    };
  }
  return createServer(async (req, res) => {
    let r;
    try {
      r = await answer(req);
    } catch (e) {
      console.error(e.message);
      r = fault(e instanceof URIError || e.code === 'ERR_INVALID_URL' ? 400 : 502, 'The data cannot be read now');
    }
    req.resume();
    const body = JSON.stringify(r.body);
    res.writeHead(r.status ?? 200, {
      'Content-Type': TYPE,
      'Content-Length': Buffer.byteLength(body),
      'X-Content-Type-Options': 'nosniff',
      ...(r.dates ? { 'X-TAXII-Date-Added-First': r.dates[0], 'X-TAXII-Date-Added-Last': r.dates[1] } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = (k, or) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : or),
    host = arg('--host', '127.0.0.1'),
    port = Number(arg('--port', 6100));
  taxii(arg('--from', PUBLIC)).listen(port, host, () => console.log(`TAXII 2.1: http://${host}:${port}/taxii2/`));
}
