// Index of official public road cameras. Each entry: [kind, id, name, lat, lon, path]
//   L  Transport for London   ten-second clips, renewed every few minutes
//   C  Caltrans, California   continuous HLS video
//   F  Fintraffic, Finland    still image, renewed every ten minutes
export const HOST = {
  L: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/',
  C: 'https://wzmedia.dot.ca.gov/',
  F: 'https://weathercam.digitraffic.fi/',
};
// What a path may look like: no query, no fragment, no way up the tree.
const FILE = { L: /^[\w.-]+\.mp4$/, C: /^(?:[\w-]+\/)+[\w.-]+\.m3u8$/, F: /^[\w-]+$/ };
const get = async (u) => {
  const r = await fetch(u, { headers: { 'user-agent': 'Tellurion/1.0' }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};
const n4 = (x) => +(+x).toFixed(4),
  clean = (s) => s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

export const parseLondon = (j) =>
  j.flatMap((p) => {
    const v = Object.fromEntries(p.additionalProperties.map((a) => [a.key, a.value]));
    return v.available === 'true' && v.videoUrl?.startsWith(HOST.L) && FILE.L.test(v.videoUrl.slice(HOST.L.length))
      ? [
          [
            'L',
            p.id.replace('JamCams_', ''),
            clean(p.commonName),
            n4(p.lat),
            n4(p.lon),
            v.videoUrl.slice(HOST.L.length),
          ],
        ]
      : [];
  });
export const parseCalifornia = (j, d) =>
  j.data.flatMap(({ cctv: c }) => {
    const u = c.imageData.streamingVideoURL;
    return c.inService === 'true' &&
      u?.startsWith(HOST.C) &&
      FILE.C.test(u.slice(HOST.C.length)) &&
      +c.location.latitude
      ? [
          [
            'C',
            `d${d}-${c.index}`,
            clean([c.location.nearbyPlace, c.location.route].filter(Boolean).join(', ')),
            n4(c.location.latitude),
            n4(c.location.longitude),
            u.slice(HOST.C.length),
          ],
        ]
      : [];
  });
export const parseFinland = (j) =>
  j.features.flatMap((f) => {
    const p = f.properties,
      s = p.presets.find((q) => q.inCollection);
    return s && FILE.F.test(s.id) && p.collectionStatus === 'GATHERING'
      ? [
          [
            'F',
            p.id,
            clean(p.name.replace(/^[a-z]+\d+_/i, '')),
            n4(f.geometry.coordinates[1]),
            n4(f.geometry.coordinates[0]),
            `${s.id}.jpg`,
          ],
        ]
      : [];
  });

/** Keeps the previous entries of any network that does not answer. */
export async function getCams(old = [], log) {
  const jobs = {
    L: async () => parseLondon(await get('https://api.tfl.gov.uk/Place/Type/JamCam')),
    F: async () => parseFinland(await get('https://tie.digitraffic.fi/api/weathercam/v1/stations')),
    C: async () =>
      (
        await Promise.all(
          [3, 4, 5, 6, 7, 8, 10, 11, 12].map(async (d) => {
            try {
              return parseCalifornia(
                await get(`https://cwwp2.dot.ca.gov/data/d${d}/cctv/cctvStatusD${String(d).padStart(2, '0')}.json`),
                d,
              );
            } catch {
              return [];
            }
          }),
        )
      ).flat(),
  };
  return (
    await Promise.all(
      Object.entries(jobs).map(async ([k, f]) => {
        let l = [];
        try {
          l = await f();
        } catch (e) {
          log?.(k, e.message);
        }
        log?.(k, l.length);
        return l.length ? l : old.filter((c) => c[0] === k);
      }),
    )
  ).flat();
}
