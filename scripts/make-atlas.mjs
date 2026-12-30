// Builds the two static assets the globe needs:
//   public/data/atlas.webp  distance fields (R: signed coast, G: border, B: open-ocean distance)
//   public/data/cities.json [name, country, lat, lon, population/1000][]
// Run once with `npm run assets`; the results are committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as topo from 'topojson-client';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const W = 3072,
  H = W / 2,
  KM = 6371,
  RAD = Math.PI / 180;
const world = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json')));
const land = topo.feature(world, world.objects.land);
const polys = land.features.flatMap((f) =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates,
);

// 1. land mask
// A ring that crosses the antimeridian is followed without jumping back, then drawn on both sides of the picture.
const follow = (ring) => {
  let turn = 0;
  return ring.map(([x, y], i) => {
    if (i && x - ring[i - 1][0] > 180) turn -= 360;
    if (i && x - ring[i - 1][0] < -180) turn += 360;
    return [x + turn, y];
  });
};
const d = polys
  .flatMap((p) => {
    const rings = p.map(follow),
      far = rings[0].some(([x]) => Math.abs(x) > 180.001);
    return (far ? [-360, 0, 360] : [0]).map((o) =>
      rings
        .map((r) => 'M' + r.map(([x, y]) => `${((x + o + 180) / 360) * W} ${((90 - y) / 180) * H}`).join('L') + 'Z')
        .join(''),
    );
  })
  .join('');
const mask = await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`,
  ),
  { unlimited: true },
)
  .flatten({ background: '#000' })
  .greyscale()
  .raw()
  .toBuffer();

// 2. nearest-seed propagation with a true great-circle metric
const colX = new Float64Array(W),
  colY = new Float64Array(W),
  rowC = new Float64Array(H),
  rowS = new Float64Array(H);
for (let i = 0; i < W; i++) {
  const l = (((i + 0.5) / W) * 360 - 180) * RAD;
  colX[i] = Math.cos(l);
  colY[i] = Math.sin(l);
}
for (let j = 0; j < H; j++) {
  const p = (90 - ((j + 0.5) / H) * 180) * RAD;
  rowC[j] = Math.cos(p);
  rowS[j] = Math.sin(p);
}

function field(lines, keep) {
  const sx = new Float32Array(W * H).fill(NaN),
    sy = new Float32Array(W * H),
    sz = new Float32Array(W * H);
  const best = new Float32Array(W * H).fill(9);
  const chord = (i, j, x, y, z) => {
    const c = rowC[j];
    const a = c * colX[i] - x,
      b = c * colY[i] - y,
      e = rowS[j] - z;
    return a * a + b * b + e * e;
  };
  const seed = (lon, lat) => {
    const i = Math.min(W - 1, Math.max(0, Math.floor(((lon + 180) / 360) * W))),
      j = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)));
    const c = Math.cos(lat * RAD),
      x = c * Math.cos(lon * RAD),
      y = c * Math.sin(lon * RAD),
      z = Math.sin(lat * RAD);
    const k = j * W + i,
      q = chord(i, j, x, y, z);
    if (q < best[k]) {
      best[k] = q;
      sx[k] = x;
      sy[k] = y;
      sz[k] = z;
    }
  };
  for (const line of lines)
    for (let n = 1; n < line.length; n++) {
      const [x0, y0] = line[n - 1],
        [x1, y1] = line[n];
      if (!keep(x0, y0, x1, y1)) continue;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (120 / W)));
      for (let s = 0; s <= steps; s++) seed(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps);
    }
  const pull = (i, j, k, di, dj) => {
    const jj = j + dj;
    if (jj < 0 || jj >= H) return;
    const n = jj * W + ((i + di + W) % W);
    if (sx[n] !== sx[n]) return;
    const q = chord(i, j, sx[n], sy[n], sz[n]);
    if (q < best[k]) {
      best[k] = q;
      sx[k] = sx[n];
      sy[k] = sy[n];
      sz[k] = sz[n];
    }
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        pull(i, j, k, -1, 0);
        pull(i, j, k, 0, -1);
        pull(i, j, k, -1, -1);
        pull(i, j, k, 1, -1);
      }
      for (let i = W - 1; i >= 0; i--) pull(i, j, j * W + i, 1, 0);
    }
    for (let j = H - 1; j >= 0; j--) {
      for (let i = W - 1; i >= 0; i--) {
        const k = j * W + i;
        pull(i, j, k, 1, 0);
        pull(i, j, k, 0, 1);
        pull(i, j, k, 1, 1);
        pull(i, j, k, -1, 1);
      }
      for (let i = 0; i < W; i++) pull(i, j, j * W + i, -1, 0);
    }
  }
  return best.map((q) => 2 * Math.asin(Math.min(1, Math.sqrt(q) / 2)) * KM);
}
// Skip the artificial cut along the antimeridian and the bottom edge of Antarctica.
const real = (x0, y0, x1, y1) =>
  Math.abs(x0 - x1) < 180 && !(Math.abs(x0) > 179.9 && Math.abs(x1) > 179.9) && !(y0 < -89 || y1 < -89);
const coast = field(polys.flat(), real);
const border = field(topo.mesh(world, world.objects.countries, (a, b) => a !== b).coordinates, real);

const out = Buffer.alloc(W * H * 3);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
for (let k = 0; k < W * H; k++) {
  // Below 84° south there is nothing but Antarctica, whose ring does not close on a flat picture.
  const isLand = mask[k] > 127 || k > W * H * (174 / 180),
    km = coast[k];
  out[k * 3] = byte(127.5 + (isLand ? 1 : -1) * Math.min(1, km / 120) * 127.5);
  out[k * 3 + 1] = byte(Math.min(1, border[k] / 120) * 255);
  out[k * 3 + 2] = isLand ? 0 : byte(Math.sqrt(Math.min(1, km / 2000)) * 255);
}
const img = sharp(out, { raw: { width: W, height: H, channels: 3 } });
const info = await img.webp({ nearLossless: true, quality: 40, effort: 5 }).toFile('public/data/atlas.webp');
console.log('atlas', W, H, (info.size / 1024).toFixed(0) + ' KB');

// 3. cities
const cities = require('all-the-cities')
  .filter((c) => c.population >= 40000 && c.featureCode !== 'PPLX')
  .sort((a, b) => b.population - a.population)
  .map((c) => [
    c.name,
    c.country,
    +c.loc.coordinates[1].toFixed(2),
    +c.loc.coordinates[0].toFixed(2),
    Math.round(c.population / 1000),
  ]);
writeFileSync('public/data/cities.json', JSON.stringify(cities));
console.log('cities', cities.length, (JSON.stringify(cities).length / 1024).toFixed(0) + ' KB');

// 4. capitals, used to place headlines on the globe
const cap = {};
for (const c of require('all-the-cities').filter((c) => c.featureCode === 'PPLC'))
  cap[c.country] = [+c.loc.coordinates[1].toFixed(2), +c.loc.coordinates[0].toFixed(2), c.name];
for (const c of cities) cap[c[1]] ??= [c[2], c[3], c[0]];
cap.PS = [31.5, 34.47, 'Gaza'];
cap.IL ??= [31.77, 35.22, 'Jerusalem'];
writeFileSync('src/data/capitals.mjs', 'export default ' + JSON.stringify(cap) + ';\n');
console.log('capitals', Object.keys(cap).length);

// 5. IPv4 → country, merged and packed: [count u32][starts u32 × n][country index u8 × n], 0 = unknown
{
  const rows = readFileSync(
    new URL('../node_modules/@ip-location-db/iptoasn-country/iptoasn-country-ipv4-num.csv', import.meta.url),
    'utf8',
  )
    .trim()
    .split('\n')
    .map((l) => l.split(','));
  const codes = [''],
    ids = new Map([['', 0]]),
    start = [],
    cc = [];
  let end = -1,
    prev = -1;
  const put = (s, c) => {
    if (!ids.has(c)) {
      ids.set(c, codes.length);
      codes.push(c);
    }
    const k = ids.get(c);
    if (k !== prev) {
      start.push(s);
      cc.push(k);
      prev = k;
    }
  };
  // Gaps shorter than a /20 inherit their neighbour: unrouted space sends no traffic.
  for (const [a, b, c] of rows) {
    if (+a - end > 4096) put(end + 1, '');
    put(+a, c);
    end = +b;
  }
  const buf = Buffer.alloc(4 + start.length * 5);
  buf.writeUInt32LE(start.length, 0);
  start.forEach((s, i) => {
    buf.writeUInt32LE(s, 4 + i * 4);
    buf[4 + start.length * 4 + i] = cc[i];
  });
  writeFileSync(
    'src/data/ip4.mjs',
    `// IPv4 ranges → country, made by scripts/make-atlas.mjs\nexport default '${buf.toString('base64')}';\n`,
  );
  writeFileSync('src/data/ip-codes.mjs', `export default ${JSON.stringify(codes.join(' '))}.split(' ');\n`);
  console.log('ip4', start.length, codes.length, (buf.length / 1024).toFixed(0) + ' KB');
}
