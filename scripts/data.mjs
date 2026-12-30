/** Puts the last collected files next to the pages: read when building, and by browsers when the live copy cannot be reached. */
import { cp, readFile, rm } from 'node:fs/promises';
const from = `${process.env.DATA_DIR ?? 'live'}/v1`,
  to = 'public/v1';
const at = await readFile(`${from}/summary.json`, 'utf8').then(
  (s) => JSON.parse(s).at,
  () => null,
);
if (!at) {
  console.error(`No collected data in ${from}. Run "npm run collect" first.`);
  process.exit(1);
}
await rm(to, { recursive: true, force: true });
await cp(from, to, { recursive: true });
console.log(`Data collected at ${at}`);
