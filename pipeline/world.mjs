/**
 * node pipeline/world.mjs <folder>
 * World section: headlines (English, French) and aircraft in flight, written to <folder>/world. A failure keeps the previous file.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { getFlights } from './world/flights.mjs';
import { FEEDS, getNews } from './world/news.mjs';

const dir = `${process.argv[2] ?? 'live'}/world`;
await mkdir(dir, { recursive: true });
const keep = async (name, make) => {
  try {
    const x = await make();
    if (!x.ok) throw new Error('no answer');
    await writeFile(`${dir}/${name}.json`, JSON.stringify(x));
    console.log(`${name}: ${(x.items ?? x.planes).length}`);
  } catch (e) {
    console.warn(`${name}: previous copy kept (${String(e.message).slice(0, 80)})`);
  }
};
await Promise.all([
  ...Object.keys(FEEDS).map((l) =>
    keep(`news-${l}`, () => getNews(l, { log: (s, n) => console.log(`  ${l} ${s}: ${n}`) })),
  ),
  keep('flights', () => getFlights()),
]);
