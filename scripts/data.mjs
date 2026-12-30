/** Puts the last collected files next to the pages: read when building, and by browsers when the live copy cannot be reached. */
import { cp, readFile, rm } from 'node:fs/promises';
const dir = process.env.DATA_DIR ?? 'live';
const at = await readFile(`${dir}/v1/summary.json`, 'utf8').then(
  (s) => JSON.parse(s).at,
  () => null,
);
if (!at) {
  console.error(`No collected data in ${dir}. Run "npm run collect" first.`);
  process.exit(1);
}
for (const [from, to] of [
  ['v1', 'public/v1'],
  ['world', 'public/data/world'],
]) {
  await rm(to, { recursive: true, force: true });
  await cp(`${dir}/${from}`, to, { recursive: true }).catch((e) => {
    if (from === 'v1') throw e;
    console.warn('No world data yet: run "node pipeline/world.mjs live".');
  });
}
console.log(`Data collected at ${at}`);
