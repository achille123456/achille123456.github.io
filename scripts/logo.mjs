/** The logo: a globe whose continents are replaced by a T, and the Algerian crescent and star in orbit. Writes icon.svg and the PNG icons. */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const R = 222,
  CX = 236,
  CY = 276,
  MOON = [414, 98, 92],
  GAP = 16,
  TILT = 24,
  ROLL = -14,
  rad = (d) => (d * Math.PI) / 180;
const seen = (lat, lon) => {
  const a = rad(lat),
    o = rad(lon),
    t = rad(TILT),
    r = rad(ROLL),
    x = Math.cos(a) * Math.sin(o),
    y0 = Math.sin(a),
    z0 = Math.cos(a) * Math.cos(o),
    y = y0 * Math.cos(t) - z0 * Math.sin(t);
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r), y0 * Math.sin(t) + z0 * Math.cos(t)];
};
const front = (l) => l.filter((p) => p[2] > 0);
// Where a strip leaves the visible face it is carried on outwards, so that nothing is left at the edge.
const out = (p) => [p[0] * 1.2, p[1] * 1.2];
const strip = (a, b, both) => {
  const l = [
    ...(both ? [out(a[0])] : []),
    ...a,
    out(a.at(-1)),
    out(b.at(-1)),
    ...b.reverse(),
    ...(both ? [out(b.at(-1))] : []),
  ];
  return `M${l.map(([x, y]) => `${(CX + R * x).toFixed(1)} ${(CY - R * y).toFixed(1)}`).join('L')}Z`;
};
const lons = Array.from({ length: 73 }, (_, i) => -180 + i * 5),
  lats = Array.from({ length: 25 }, (_, i) => 32 - i * 5);
const across = strip(front(lons.map((l) => seen(40, l))), front(lons.map((l) => seen(24, l))), true),
  down = strip(front(lats.map((l) => seen(l, -14))), front(lats.map((l) => seen(l, 6))), false);
const [mx, my, mr] = MOON;
// Crescent and star, with the proportions of the flag.
const at = (x, y) => `${(mx + x * mr).toFixed(1)} ${(my + y * mr).toFixed(1)}`,
  star = [0, 2, 4, 1, 3].map((k) => {
    const a = Math.PI + (k * 2 * Math.PI) / 5;
    return at(0.4045 + 0.5 * Math.cos(a), 0.5 * Math.sin(a));
  }),
  emblem = `M${at(0.866, -0.5)}A${mr} ${mr} 0 1 0 ${at(0.866, 0.5)}A${mr * 0.8} ${mr * 0.8} 0 1 1 ${at(0.866, -0.5)}ZM${star.join('L')}Z`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="lg" x1=".1" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#7df3ff"/><stop offset=".4" stop-color="#1fa2ff"/><stop offset="1" stop-color="#4b2bff"/></linearGradient><radialGradient id="lv" cx=".32" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#02040f" stop-opacity="0"/><stop offset="1" stop-color="#02040f" stop-opacity=".42"/></radialGradient><mask id="lm"><path fill="#fff" d="M0 0h512v512H0z"/><path fill="#000" d="${across}"/><path fill="#000" d="${down}"/><circle fill="#000" class="moon" cx="${mx}" cy="${my}" r="${mr + GAP}"/></mask></defs><g mask="url(#lm)"><circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#lg)"/><circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#lv)"/></g><path class="moon" fill="#ff3b4e" d="${emblem}"/></svg>`;
await writeFile('public/icon.svg', svg);
const png = async (size, share, file) => {
  const n = Math.round(size * share),
    d = Math.round((size - n) / 2);
  await sharp({ create: { width: size, height: size, channels: 4, background: '#07090d' } })
    .composite([
      { input: await sharp(Buffer.from(svg), { density: 300 }).resize(n, n).png().toBuffer(), left: d, top: d },
    ])
    .png({ compressionLevel: 9 })
    .toFile(file);
};
await png(192, 0.8, 'public/icon-192.png');
await png(512, 0.78, 'public/icon-512.png');
await png(180, 0.76, 'public/apple-touch-icon.png');
console.log(`icon.svg ${svg.length} bytes`);
