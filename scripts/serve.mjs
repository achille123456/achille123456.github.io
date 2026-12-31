/** Serves dist/ the way GitHub Pages does (folders, 404.html, no special header), to try the real site before it goes out. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};
export const serve = (port = 4321, root = 'dist') =>
  new Promise((done) => {
    const s = createServer(async (q, r) => {
      const send = (code, body, type) => {
        const zip = /text|json|xml|svg|javascript/.test(type);
        r.writeHead(code, { 'content-type': type, ...(zip ? { 'content-encoding': 'gzip' } : {}) });
        r.end(q.method === 'HEAD' ? undefined : zip ? gzipSync(body, { level: 1 }) : body);
      };
      try {
        const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
        const file = path.endsWith('/') ? `${path}index.html` : path;
        send(200, await readFile(join(root, file)), TYPES[extname(file)] ?? 'application/octet-stream');
      } catch {
        send(404, await readFile(join(root, '404.html')).catch(() => 'Not found'), TYPES['.html']);
      }
    });
    s.listen(port, '127.0.0.1', () => done(s));
  });
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  (await serve(Number(process.env.PORT ?? 4321)), console.log('http://localhost:4321/'));
