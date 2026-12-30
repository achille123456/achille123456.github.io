// The planet as NASA satellites saw it on the last complete day (NOAA-20 VIIRS, true colour),
// laid over the cloud-free Blue Marble where no daylight pass exists (polar winter, missing swaths).
//   public/data/earth.webp   colour, rebuilt with every deployment (earth-s.webp: half size, shown first)
//   public/data/night.webp   city lights (Black Marble), built once
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const W = 4096,
  H = 2048,
  LIVE = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';
const wms = (layer, bbox, w, h, time) =>
  `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&STYLES=&FORMAT=image/jpeg&SRS=EPSG:4326&LAYERS=${layer}&BBOX=${bbox}&WIDTH=${w}&HEIGHT=${h}${time ? `&TIME=${time}` : ''}`;
// Asked for in 1024-pixel pieces: the map server sometimes answers a large request with half the picture missing.
const lit = (d, from, to) => {
  let n = 0,
    all = 0;
  for (let y = Math.round(from); y < to; y += 6)
    for (let x = 0; x < 1024; x += 6) {
      const i = (y * 1024 + x) * 3;
      all++;
      if (d[i] + d[i + 1] + d[i + 2] > 14) n++;
    }
  return all ? n / all : 1;
};
async function image(layer, time, whole = false) {
  const tiles = Array.from({ length: 8 }, (_, i) => [i % 4, i >> 2]);
  const parts = [],
    fetchTile = async ([x, y]) => {
      let best = null,
        score = -1;
      for (let n = 0; n < 9 && score < (whole ? 0.93 : 0); n++)
        try {
          const r = await fetch(
              wms(layer, `${-180 + x * 90},${y ? -90 : 0},${-90 + x * 90},${y ? 0 : 90}`, 1024, 1024, time),
              { signal: AbortSignal.timeout(25000) },
            ),
            d = Buffer.from(await r.arrayBuffer());
          if (!r.ok || d.length < 3000) throw new Error(`HTTP ${r.status}, ${d.length} bytes`);
          const raw = await sharp(d).removeAlpha().toColourspace('srgb').raw().toBuffer(),
            s = whole ? (y ? lit(raw, 0, 620) : lit(raw, 520, 1024)) : 1;
          if (s > score) {
            best = raw;
            score = s;
          }
          if (whole && score < 0.93) await new Promise((k) => setTimeout(k, 700));
        } catch (e) {
          if (n > 7 && !best) throw e;
          await new Promise((k) => setTimeout(k, 400 + n * 500));
        }
      if (whole && score < 0.8) throw new Error(`${layer} ${time}: a piece is ${Math.round(score * 100)}% complete`);
      return { input: best, raw: { width: 1024, height: 1024, channels: 3 }, left: x * 1024, top: y * 1024 };
    };
  for (let i = 0; i < 8; i += 4) parts.push(...(await Promise.all(tiles.slice(i, i + 4).map(fetchTile))));
  return sharp({ create: { width: W, height: H, channels: 3, background: '#000' } })
    .composite(parts)
    .removeAlpha()
    .raw()
    .toBuffer();
}

export async function buildEarth(log = console.log) {
  const day = new Date(Date.now() - 30 * 36e5).toISOString().slice(0, 10),
    META = 'src/world/data/earth.json';
  try {
    if (!existsSync('public/data/night.webp'))
      await sharp(await image('VIIRS_Black_Marble', '2016-01-01'), { raw: { width: W, height: H, channels: 3 } })
        .greyscale()
        .webp({ quality: 76 })
        .toFile('public/data/night.webp');
    if (existsSync('public/data/earth-s.webp') && existsSync(META) && JSON.parse(readFileSync(META)).day === day)
      return log(`earth: ${day} (already built)`);
    const [live, twin, base] = [
      await image(LIVE, day, true),
      await image(LIVE.replace('NOAA20', 'NOAA21'), day, true).catch(() => null),
      await image('BlueMarble_ShadedRelief_Bathymetry'),
    ];
    // NOAA-21 flies the same orbit half a turn later: it fills the narrow gaps between NOAA-20 passes.
    if (twin)
      for (let i = 0; i < W * H * 3; i += 3)
        if (live[i] + live[i + 1] + live[i + 2] <= 14) {
          live[i] = twin[i];
          live[i + 1] = twin[i + 1];
          live[i + 2] = twin[i + 2];
        }
    // Feather the edge of missing passes so the seam does not show.
    const gap = Buffer.alloc(W * H);
    for (let i = 0; i < W * H; i++) gap[i] = live[i * 3] + live[i * 3 + 1] + live[i * 3 + 2] > 14 ? 255 : 0;
    const mask = await sharp(
      await sharp(gap, { raw: { width: W, height: H, channels: 1 } })
        .median(5)
        .toColourspace('b-w')
        .raw()
        .toBuffer(),
      { raw: { width: W, height: H, channels: 1 } },
    )
      .blur(9)
      .toColourspace('b-w')
      .raw()
      .toBuffer();
    if (mask.length !== W * H) throw new Error('mask is not single-channel');
    for (let i = 0; i < W * H; i++) {
      const a = gap[i] ? Math.min(1, Math.max(0, mask[i] / 127.5 - 1)) : 0;
      for (let k = 0; k < 3; k++) live[i * 3 + k] = live[i * 3 + k] * a + base[i * 3 + k] * (1 - a);
    }
    await sharp(live, { raw: { width: W, height: H, channels: 3 } })
      .webp({ quality: 62, effort: 6 })
      .toFile('public/data/earth.webp');
    await sharp(live, { raw: { width: W, height: H, channels: 3 } })
      .resize(W / 2)
      .webp({ quality: 58, effort: 6 })
      .toFile('public/data/earth-s.webp');
    writeFileSync(META, JSON.stringify({ day }));
    log(`earth: ${day}`);
  } catch (e) {
    log(`earth: kept previous image (${e.message})`);
  }
}
if (process.argv[1]?.endsWith('earth.mjs')) await buildEarth();
