/** Where each country stands, for everything that puts one on a globe. */
import LIST from '../data/countries.json';
import { vec } from '../lib/geo';

type C4 = [cc: string, lat: number, lon: number, size: number];
export const COUNTRIES = LIST as C4[];
export const spot = new Map(
  COUNTRIES.map(([cc, lat, lon, size], i) => [cc, { i: i + 1, cc, lat, lon, size, p: vec(lat, lon) }]),
);
