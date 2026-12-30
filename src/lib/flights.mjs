// Aircraft in flight, from the volunteer network adsb.lol (ODbL). One request per busy region plus the
// worldwide military list; browsers move each aircraft along its heading between two refreshes.
import { read, reply } from './guard.mjs';

const HUBS = [
  [51.5, -1],
  [47.5, 5],
  [52, 13.5],
  [40.5, -4],
  [42, 13],
  [47, 21],
  [41, 30],
  [60, 17],
  [25, 54],
  [31, 35.5],
  [28, 77],
  [18, 74],
  [14, 101],
  [2, 104],
  [23, 114],
  [31, 120],
  [37, 127],
  [35.5, 138],
  [-34, 150],
  [41, -75],
  [41.5, -87],
  [33.5, -84],
  [32.5, -97],
  [39.5, -105],
  [34.5, -118.5],
  [47, -122],
  [26.5, -80.5],
  [19.5, -99],
  [-23, -46.5],
  [-26, 28],
  [-34.5, -58.5],
  [53, -30],
];
const BASE = 'https://api.adsb.lol/v2/';

/** @returns {[string, number, number, number, number, number, string, number][]} call sign, lat, lon, altitude ft, knots, track, type, military */
export function parseAircraft(json) {
  const out = [],
    num = Number.isFinite,
    name = (s) => (typeof s === 'string' && /^[\w-]{2,10}$/.test(s.trim()) ? s.trim() : '');
  for (const a of Array.isArray(json?.ac) ? json.ac : []) {
    if (
      !a ||
      typeof a.hex !== 'string' ||
      !/^~?[\da-f]{1,6}$/i.test(a.hex) ||
      !num(a.lat) ||
      !num(a.lon) ||
      Math.abs(a.lat) > 90 ||
      Math.abs(a.lon) > 180
    )
      continue;
    if (!(a.gs > 60 && a.gs < 2500) || a.alt_baro === 'ground' || a.seen_pos > 60) continue;
    const alt = [a.alt_baro, a.alt_geom].find(num) ?? 0,
      track = [a.track, a.true_heading].find(num) ?? 0;
    out.push([
      a.hex,
      [
        name(a.flight) || name(a.r),
        +a.lat.toFixed(3),
        +a.lon.toFixed(3),
        Math.round(Math.max(0, Math.min(1e5, alt))),
        Math.round(a.gs),
        Math.round(track) % 360,
        name(a.t),
        a.dbFlags & 1,
      ],
    ]);
  }
  return out;
}
export async function getFlights({ log } = {}) {
  const seen = new Map(),
    jobs = ['mil', ...HUBS.map(([a, b]) => `point/${a}/${b}/250`)],
    all = AbortSignal.timeout(25000);
  let ok = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let j; !all.aborted && (j = jobs.shift());)
        try {
          const l = parseAircraft(
            await read(BASE + j, { headers: { 'user-agent': 'Tellurion/1.0 (live world map)' }, signal: all }),
          );
          ok++;
          for (const [k, v] of l) if (seen.size < 15000) seen.set(k, v);
          log?.(j, l.length);
        } catch (e) {
          log?.(j, e.message);
        }
    }),
  );
  return { at: Date.now(), ok, planes: [...seen.values()] };
}
export async function flightsResponse() {
  const { at, ok, planes } = await getFlights();
  return reply({ at, planes }, ok > 0, 120, 300);
}
