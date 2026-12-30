export const RAD = Math.PI / 180;
export type V3 = [number, number, number];
export type City = [name: string, cc: string, lat: number, lon: number, popK: number];

export const vec = (lat: number, lon: number): V3 => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export function km(lat1: number, lon1: number, lat2: number, lon2: number) {
  const s = Math.sin(((lat2 - lat1) * RAD) / 2),
    t = Math.sin(((lon2 - lon1) * RAD) / 2);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * t * t)));
}
/** Compass octant (0 = N, 1 = NE …) of the bearing from point 1 to point 2. */
export function octant(lat1: number, lon1: number, lat2: number, lon2: number) {
  const d = (lon2 - lon1) * RAD,
    a = lat1 * RAD,
    b = lat2 * RAD;
  const deg =
    Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD;
  return Math.round(((deg + 360) % 360) / 45) % 8;
}

/** Point on Earth where the Sun is overhead (NOAA low-precision formulae, good to about 0.02°). */
export function subsolar(t: number) {
  const n = t / 864e5 - 10957.5;
  const L = (280.46 + 0.9856474 * n) % 360,
    g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD,
    eps = (23.439 - 4e-7 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / RAD;
  const eot = wrap(L - ra);
  const utc = (((t / 36e5) % 24) + 24) % 24;
  return { lat: Math.asin(Math.sin(eps) * Math.sin(lam)) / RAD, lon: wrap((12 - utc) * 15 - eot) };
}
export const solarHour = (t: number, lon: number) => ((((lon - subsolar(t).lon) / 15 + 12) % 24) + 24) % 24;

/** Nearest listed city; a small population bonus prefers a known name over the closest suburb. */
export function nearest(cities: City[], lat: number, lon: number) {
  let best: City | null = null,
    score = Infinity,
    dist = 0;
  const cl = Math.cos(lat * RAD);
  for (const c of cities) {
    const dy = (c[2] - lat) * 111.2,
      dx = wrap(c[3] - lon) * 111.2 * cl;
    if (Math.abs(dy) > score + 80) continue;
    const q = Math.abs(lat) > 65 || Math.abs(dy) > 1500 ? km(lat, lon, c[2], c[3]) : Math.hypot(dx, dy);
    const s = q - Math.min(60, Math.log2(c[4] / 40 + 1) * 8);
    if (s < score) {
      score = s;
      best = c;
    }
  }
  if (best) dist = km(lat, lon, best[2], best[3]);
  return best && { city: best, km: dist, dir: octant(best[2], best[3], lat, lon) };
}
