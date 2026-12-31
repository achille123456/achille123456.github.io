/**
 * node scripts/rebuild.mjs <folder>
 * Rebuilds the public files from what was already collected, without asking any source anything. The tests of a new version
 * then read files made by that version, and not by the one online.
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from '../pipeline/build.mjs';
import { interop } from '../pipeline/interop.mjs';
import { report } from '../pipeline/run.mjs';
import ip4 from '../src/data/ip4.mjs';

const dir = process.argv[2],
  state = {};
if (!dir) throw new Error('Which folder?');
for (const f of await readdir(`${dir}/state`))
  if (f.endsWith('.json')) state[f.slice(0, -5)] = JSON.parse(await readFile(`${dir}/state/${f}`, 'utf8'));
// The clock is that of the last answer received: nothing looks more recent, or later, than it was.
const now = Math.max(...Object.values(state.health).map((h) => h.ok ?? 0)) + 1000,
  { files, ioc, seen, stats } = build(state, {
    now,
    bin: Buffer.from(ip4, 'base64'),
    net: await readFile(new URL('../src/data/net.bin.gz', import.meta.url)),
    days: state.days ?? {},
    counts: state.counts ?? {},
    book: state.leaks ?? {},
    memory: state.ledger,
    hosts: state.servers,
  });
await rm(`${dir}/v1`, { recursive: true, force: true });
const put = async (f, x) => {
  await mkdir(dirname(`${dir}/v1/${f}`), { recursive: true });
  await writeFile(`${dir}/v1/${f}`, typeof x === 'string' ? x : JSON.stringify(x));
};
Object.assign(files, await interop(files));
for (const [f, x] of Object.entries(files)) await put(f, x);
await put('health.json', { ...report(state, now, {}), stats });
for (const [k, l] of Object.entries({ ioc, seen }))
  for (const [i, x] of l.entries()) await put(`${k}/${i.toString(16).padStart(2, '0')}.json`, x);
console.log(`${Object.keys(files).length} files`, stats);
