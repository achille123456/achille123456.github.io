// Runs before each build: stores the state of the world so every page ships real,
// readable content (for search engines, slow networks and visitors without JavaScript).
// A feed that fails keeps its previous copy; the build never breaks because an agency is down.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getCyber } from '../src/lib/cyber.mjs';
import { getCams } from '../src/lib/cams.mjs';
import ip4 from '../src/data/ip4.mjs';
import { buildEarth } from './earth.mjs';
import { FEEDS, getNews } from '../src/lib/news.mjs';
import { URLS, parseEonet, parseKp, parseQuakes, getJSON } from '../src/lib/feeds.ts';

const FILE = 'src/data/snapshot.json';
let old = { at: null, quakes: [], events: [], kp: [], news: {}, cyber: null };
try {
  old = { ...old, ...JSON.parse(readFileSync(FILE, 'utf8')) };
} catch {
  /* first run */
}
const next = { ...old };
const why = (e) => e?.cause?.message ?? e?.message ?? e;

let cams = [];
try {
  cams = JSON.parse(readFileSync('public/data/cams.json', 'utf8'));
} catch {
  /* first run */
}
await Promise.all([
  buildEarth(),
  getCams(cams, (s, r) => console.log(`cameras · ${s}: ${r}`)).then((c) => {
    mkdirSync('public/data', { recursive: true });
    writeFileSync('public/data/cams.json', JSON.stringify(c));
  }),
  ...[
    ['quakes', URLS.quakes, parseQuakes],
    ['events', URLS.events, parseEonet],
    ['kp', URLS.kp, (j) => parseKp(j).slice(-1)],
  ].map(async ([k, url, parse]) => {
    try {
      next[k] = parse(await getJSON(url, 30000));
      next.at = Date.now();
      console.log(`${k}: ${next[k].length}`);
    } catch (e) {
      console.warn(`${k}: kept previous copy (${why(e)})`);
    }
  }),
  getCyber({
    bin: Buffer.from(ip4, 'base64'),
    token: process.env.CLOUDFLARE_RADAR_TOKEN,
    log: (s, r) => console.log(`cyber · ${s}: ${r}`),
  }).then((c) => {
    if (c.origins.length + c.victims.length + c.pairs.length)
      next.cyber = {
        at: c.at,
        ...Object.fromEntries(
          ['origins', 'victims', 'pairs'].map((k) => [k, c[k].length ? c[k] : (old.cyber?.[k] ?? [])]),
        ),
      };
  }),
  ...Object.keys(FEEDS).map(async (l) => {
    const n = await getNews(l, { log: (s, r) => console.log(`news ${l} · ${s}: ${r}`) });
    if (n.ok) next.news = { ...next.news, [l]: n };
  }),
]);
mkdirSync('public/data/news', { recursive: true });
for (const l of Object.keys(FEEDS))
  writeFileSync(`public/data/news/${l}.json`, JSON.stringify(next.news[l] ?? { at: null, items: [] }));
writeFileSync(FILE, JSON.stringify(next));
writeFileSync(
  'public/data/cyber.json',
  JSON.stringify(next.cyber ?? { at: null, origins: [], victims: [], pairs: [] }),
);
writeFileSync(
  'public/data/snapshot.json',
  JSON.stringify({ at: next.at, quakes: next.quakes, events: next.events, kp: next.kp }),
);
