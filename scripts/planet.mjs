/** Once a day: the satellite image of the Earth and the list of public road cameras. Previous files stay when a source fails. */
import { readFile, writeFile } from 'node:fs/promises';
import { getCams } from '../pipeline/world/cams.mjs';
import { buildEarth } from './earth.mjs';

const FILE = 'public/data/cams.json',
  old = await readFile(FILE, 'utf8').then(JSON.parse, () => []);
await Promise.all([
  buildEarth(),
  getCams(old, (s, n) => console.log(`cameras ${s}: ${n}`)).then((l) => l.length && writeFile(FILE, JSON.stringify(l))),
]);
