/** Live channels and cameras published by their owners on YouTube, embedding allowed (checked 30 Dec 2026), plus space imagery.
 *  [kind, reference, name, country, lat, lon, language or theme]  ·  tv: channel id, cam: video id */
export type Kind = 'tv' | 'cam' | 'L' | 'C' | 'F' | 'S' | 'G' | 'sun';
export interface Cam {
  k: Kind;
  ref: string;
  name: string;
  cc: string;
  lat: number;
  lon: number;
  tag: string;
}
const c = (k: Kind, ref: string, name: string, cc: string, lat: number, lon: number, tag: string): Cam => ({
  k,
  ref,
  name,
  cc,
  lat,
  lon,
  tag,
});

export const TV: Cam[] = [
  c('tv', 'UCCCPCZNChQdGa9EkATeye4g', 'France 24', 'FR', 48.83, 2.26, 'fr'),
  c('tv', 'UCQfwfsi5VrQ8yKZ-UWmAEFg', 'France 24 English', 'FR', 48.83, 2.26, 'en'),

  c('tv', 'UCNye-wNBqNL5ZzHSJj3l8Bg', 'Al Jazeera English', 'QA', 25.31, 51.49, 'en'),
  c('tv', 'UCknLrEdhRCp1aegoMqRaCZg', 'DW News', 'DE', 52.54, 13.38, 'en'),
  c('tv', 'UCW2QcKZiU8aUGg4yxCIditg', 'Euronews', 'FR', 45.74, 4.82, 'fr'),
  c('tv', 'UCSPEjw8F2nQDtmUKPFNF7_A', 'NHK World', 'JP', 35.67, 139.7, 'en'),
  c('tv', 'UC83jt4dlz1Gjl58fzQrrKZg', 'CNA', 'SG', 1.3, 103.79, 'en'),
  c('tv', 'UC-PHIZjV-oX8H7zD1cCN2NQ', 'Arirang', 'KR', 37.48, 127.01, 'en'),
  c('tv', 'UC7fWeaHhqgM4Ry-RMpM2YYw', 'TRT World', 'TR', 41.06, 29.01, 'en'),
  c('tv', 'UC1_E8NeF5QHY2dtdLRBCCLA', 'Africanews', 'CG', -4.78, 11.86, 'en'),
  c('tv', 'UCVgO39Bk5sMo66-6o6Spn6Q', 'ABC News Australia', 'AU', -33.88, 151.2, 'en'),
  c('tv', 'UCeY0bbntWzzVIaj2z3QigXg', 'NBC News NOW', 'US', 40.76, -73.98, 'en'),
  c('tv', 'UCIALMKvObZNtJ6AmdCLP7Lg', 'Bloomberg', 'US', 40.76, -73.97, 'en'),
];
export const CAMS: Cam[] = [
  c('cam', 'dfVK7ld38Ys', 'Shibuya Crossing, Tokyo', 'JP', 35.6595, 139.7005, 'city'),
  c('cam', 'ydYDqZQpim8', 'Namib Desert waterhole', 'NA', -24.5, 15.8, 'wild'),
  c('cam', 'ZxCeWQ3Lcig', 'Times Square, New York', 'US', 40.758, -73.9855, 'city'),
  c('cam', 'IsJTAdC3-Jw', 'Makkah', 'SA', 21.4225, 39.8262, 'city'),
  c('cam', 'HggWKlZv9yk', 'Kīlauea volcano', 'US', 19.405, -155.286, 'wild'),
  c('cam', 'r8N6IsoIkTk', 'Grand Canal, Venezia', 'IT', 45.438, 12.335, 'city'),
  c('cam', '1wHvXwpc1Kk', 'Copacabana, Rio de Janeiro', 'BR', -22.985, -43.187, 'city'),
  c('cam', 'XsOU8JnEpNM', 'ol Donyo, Chyulu Hills', 'KE', -2.65, 37.75, 'wild'),
  c('cam', '5uZa3-RMFos', 'Sydney Harbour', 'AU', -33.852, 151.21, 'city'),
  c('cam', 'qkSvU9j4kqM', 'Reykjanes volcanoes', 'IS', 63.88, -22.4, 'wild'),
  c('cam', 'mrSFjdir0cM', 'Galata, İstanbul', 'TR', 41.026, 28.974, 'city'),
  c('cam', 'xytHO8TgCBE', 'Popocatépetl', 'MX', 19.02, -98.63, 'wild'),
  c('cam', 'RVvYQghFCXk', 'Han River, Seoul', 'KR', 37.512, 126.996, 'city'),
  c('cam', 'bdUbACCWmoY', 'Mount Fuji', 'JP', 35.523, 138.744, 'wild'),
  c('cam', 'LMHUcDktP-w', 'Western Wall, Jerusalem', '', 31.7767, 35.2345, 'city'),
  c('cam', 'UemFRPrl1hk', 'Sukhumvit, Bangkok', 'TH', 13.742, 100.555, 'city'),
  c('cam', 'UW_FLGAy6sY', 'Muizenberg Beach, Cape Town', 'ZA', -34.108, 18.47, 'wild'),
  c('cam', '3nyPER2kzqk', 'Temple Bar, Dublin', 'IE', 53.3455, -6.264, 'city'),
  c('cam', 'QI-PPEW2Bgc', 'Paris', 'FR', 48.85, 2.33, 'city'),
  c('cam', 'tn07-5zWlug', 'Victoria Peak, Hong Kong', 'HK', 22.271, 114.15, 'city'),
  c('cam', 'z_fY1pj1VBw', 'Xiangshan, Taipei', 'TW', 25.027, 121.576, 'city'),
  c('cam', 'xqdukYhcGEU', 'Bourbon Street, New Orleans', 'US', 29.9584, -90.0654, 'city'),
  c('cam', 'zMCea32gpmg', 'Abbey Road, London', 'GB', 51.532, -0.1773, 'city'),
  c('cam', 'EO_1LWqsCNE', 'Venice Beach, Los Angeles', 'US', 33.985, -118.472, 'city'),
  c('cam', 'cmkAbDUEoyA', 'Hollywood Beach, Florida', 'US', 26.011, -80.115, 'wild'),
  c('cam', 'oxx7MqjhOpw', 'Dublin Bay', 'IE', 53.342, -6.19, 'city'),
];
export const SPACE: Cam[] = [
  c('G', 'GOES19', 'GOES-19, 75° W', '', 0, -75.2, 'space'),
  c('G', 'GOES18', 'GOES-18, 137° W', '', 0, -137.2, 'space'),
  c('cam', 'fO9e9jnhYK8', 'Sen SpaceTV-1', '', NaN, NaN, 'space'),
  c('sun', '0304', 'SDO', '', NaN, NaN, 'space'),
];
/** Road cameras come from the daily index (data/cams.json). */
export const ROAD_CC: Partial<Record<Kind, string>> = { L: 'GB', C: 'US', F: 'FI', S: 'SG' };
export const HOSTS = {
  L: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/',
  C: 'https://wzmedia.dot.ca.gov/',
  F: 'https://weathercam.digitraffic.fi/',
} as const;
/** Is it a continuous stream, a short recent clip, a photo or a loop of the last hours? */
export const FORM: Record<Kind, 'live' | 'clip' | 'photo' | 'loop'> = {
  tv: 'live',
  cam: 'live',
  C: 'live',
  L: 'clip',
  F: 'photo',
  S: 'photo',
  G: 'loop',
  sun: 'photo',
};
export const uid = (c: Cam) => `${c.k}.${c.ref}`;
type Road = [Kind, string, string, number, number, string];
export const road = ([k, id, name, lat, lon, ref]: Road): Cam => ({
  k,
  ref,
  name,
  cc: ROAD_CC[k] ?? '',
  lat,
  lon,
  tag: id,
});
