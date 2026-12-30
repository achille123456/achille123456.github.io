/**
 * node pipeline/world.mjs <folder>
 * World section: headlines (English, French), aircraft in flight, earthquakes, natural events and the Kp index,
 * written to <folder>/world. When a source does not answer, its previous figures stay, with their own date.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { URLS, parseEonet, parseKp, parseQuakes } from '../src/world/lib/feeds.ts';
import { getFlights } from './world/flights.mjs';
import { FEEDS, getNews } from './world/news.mjs';
import { read } from './world/read.mjs';

const dir = `${process.argv[2] ?? 'live'}/world`;
await mkdir(dir, { recursive: true });
const say = (name, e) => console.warn(`${name}: previous copy kept (${String(e.message).slice(0, 80)})`),
  save = (name, x) => writeFile(`${dir}/${name}.json`, JSON.stringify(x));
const keep = async (name, make) => {
  try {
    const x = await make();
    if (!x.ok) throw new Error('no answer');
    await save(name, x);
    console.log(`${name}: ${(x.items ?? x.planes).length}`);
  } catch (e) {
    say(name, e);
  }
};
async function planet() {
  const old = await readFile(`${dir}/snapshot.json`, 'utf8').then(JSON.parse, () => ({})),
    next = { at: null, quakes: [], events: [], kp: [], ...old };
  await Promise.all(
    [
      ['quakes', URLS.quakes, parseQuakes],
      ['events', URLS.events, parseEonet],
      ['kp', URLS.kp, (j) => parseKp(j).slice(-1)],
    ].map(async ([k, url, parse]) => {
      try {
        const l = parse(await read(url, { ms: 30000, max: 2e7 }));
        if (!l.length) throw new Error('empty answer');
        next[k] = l;
        next.at = Date.now();
        console.log(`${k}: ${l.length}`);
      } catch (e) {
        say(k, e);
      }
    }),
  );
  if (next.at) await save('snapshot', next);
}
await Promise.all([
  planet(),
  ...Object.keys(FEEDS).map((l) =>
    keep(`news-${l}`, () => getNews(l, { log: (s, n) => console.log(`  ${l} ${s}: ${n}`) })),
  ),
  keep('flights', () => getFlights()),
]);
