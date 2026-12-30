// For hosts without a server (GitHub Pages): collects what browsers may not read directly from
// the publishers, and writes it as plain files. Usage: node scripts/live.mjs <folder>
// A source that fails keeps its previous file, whose "at" tells the page how old it is.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ip4 from '../src/data/ip4.mjs';
import { getCyber } from '../src/lib/cyber.mjs';
import { getFlights } from '../src/lib/flights.mjs';
import { FEEDS, getNews } from '../src/lib/news.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('usage: node scripts/live.mjs <folder>');
mkdirSync(dir, { recursive: true });
const file = (k) => join(dir, `${k}.json`);
const old = (k) => {
  try {
    return JSON.parse(readFileSync(file(k), 'utf8'));
  } catch {
    return null;
  }
};
let saved = 0;
const save = (k, data, count) => {
  console.log(`${k}: ${count || 'kept previous copy'}`);
  if (!count) return;
  writeFileSync(file(k), JSON.stringify(data));
  saved++;
};

await Promise.all([
  ...Object.keys(FEEDS).map(async (l) => {
    const n = await getNews(l, { log: (s, r) => console.log(`news ${l} · ${s}: ${r}`) });
    save(`news-${l}`, n, n.ok && n.items.length);
  }),
  getCyber({
    bin: Buffer.from(ip4, 'base64'),
    token: process.env.CLOUDFLARE_RADAR_TOKEN,
    log: (s, r) => console.log(`cyber · ${s}: ${r}`),
  }).then((c) => {
    const was = old('cyber'),
      parts = ['origins', 'victims', 'pairs'],
      count = parts.reduce((n, k) => n + c[k].length, 0);
    // Half an answer is completed with the previous one, unless that is over six hours old.
    if (was?.at > Date.now() - 216e5) for (const k of parts) if (!c[k].length) c[k] = was[k] ?? [];
    save('cyber', c, count);
  }),
  getFlights().then(({ at, planes }) => save('flights', { at, planes }, planes.length)),
]);
if (!saved) {
  console.error('every source failed');
  process.exitCode = 1;
}
