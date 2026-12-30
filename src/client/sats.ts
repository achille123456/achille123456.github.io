import { json2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles, type SatRec } from 'satellite.js';
import { RAD, vec, dot, subsolar, type V3 } from '../lib/geo';
import { getJSON, URLS } from '../lib/feeds';

export interface Sat {
  name: string;
  id: number;
  rec: SatRec;
}
export interface Pass {
  start: number;
  peak: number;
  end: number;
  elev: number;
  from: number;
  to: number;
}

/** Orbital elements change slowly and CelesTrak asks clients not to poll: keep them three hours. */
async function elements(url: string, key: string) {
  try {
    const c = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (c && Date.now() - c.at < 108e5) return c.d;
  } catch {
    /* storage unavailable */
  }
  const d = await getJSON(url);
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), d }));
  } catch {
    /* storage unavailable */
  }
  return d;
}
export async function loadSats(): Promise<Sat[]> {
  const parts = await Promise.allSettled([elements(URLS.stations, 'tl-st'), elements(URLS.sats, 'tl-vis')]);
  const seen = new Map<number, Sat>();
  for (const p of parts)
    if (p.status === 'fulfilled')
      for (const o of p.value ?? []) {
        if (seen.has(+o.NORAD_CAT_ID)) continue;
        try {
          seen.set(+o.NORAD_CAT_ID, { name: String(o.OBJECT_NAME), id: +o.NORAD_CAT_ID, rec: json2satrec(o) });
        } catch {
          /* malformed element set */
        }
      }
  if (!seen.size) throw new Error('no elements');
  return [...seen.values()];
}
export function locate(s: Sat, t: number) {
  const d = new Date(t),
    pv = propagate(s.rec, d);
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
  const g = eciToGeodetic(pv.position, gstime(d)),
    v = pv.velocity as { x: number; y: number; z: number };
  const lat = g.latitude / RAD,
    lon = g.longitude / RAD;
  if (!Number.isFinite(lat)) return null;
  return { lat, lon, alt: g.height, speed: Math.hypot(v.x, v.y, v.z) * 3600, p: vec(lat, lon) as V3 };
}
/** Naked-eye passes over a place: station in sunlight, sky dark, at least 10° above the horizon. */
export function passes(s: Sat, lat: number, lon: number, from: number, days = 6, max = 5): Pass[] {
  const obs = { latitude: lat * RAD, longitude: lon * RAD, height: 0 },
    here = vec(lat, lon),
    out: Pass[] = [];
  let cur: Pass | null = null;
  for (let t = from; t < from + days * 864e5 && out.length < max; t += cur ? 1e4 : 3e4) {
    const d = new Date(t),
      pv = propagate(s.rec, d);
    if (!pv?.position || typeof pv.position === 'boolean') continue;
    const ecf = eciToEcf(pv.position, gstime(d)),
      look = ecfToLookAngles(obs, ecf),
      el = look.elevation / RAD,
      az = Math.round(look.azimuth / RAD / 45) % 8;
    let seen = false;
    if (el > 10) {
      const q = subsolar(t),
        sun = vec(q.lat, q.lon),
        p: V3 = [ecf.x, ecf.y, ecf.z],
        along = dot(p, sun);
      // dark enough here, and the station outside Earth's shadow cylinder
      seen = dot(here, sun) < Math.sin(-6 * RAD) && (along > 0 || Math.sqrt(dot(p, p) - along * along) > 6371);
    }
    if (seen) {
      if (!cur) cur = { start: t, peak: t, end: t, elev: el, from: (az + 8) % 8, to: 0 };
      if (el > cur.elev) {
        cur.elev = el;
        cur.peak = t;
      }
      cur.end = t;
      cur.to = (az + 8) % 8;
    } else if (cur) {
      if (cur.elev >= 15) out.push(cur);
      cur = null;
    }
  }
  return out;
}
