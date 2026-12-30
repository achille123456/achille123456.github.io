import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ip4 from '../src/data/ip4.mjs';
import { locateText, parseRSS } from '../src/lib/news.mjs';
import { ipCountry, parsePairs, parseReports, parseVictims } from '../src/lib/cyber.mjs';
import { HOST, parseLondon } from '../src/lib/cams.mjs';
import { parseAircraft } from '../src/lib/flights.mjs';
import { at, parseEonet, parseKp, parseQuakes, rank } from '../src/lib/feeds.ts';
import { km, nearest, subsolar } from '../src/lib/geo.ts';

const bin = Buffer.from(ip4, 'base64'),
  cities = JSON.parse(readFileSync(new URL('../public/data/cities.json', import.meta.url)));

test('headlines land in the country named first', () => {
  for (const [l, s, cc] of [
    ['en', 'US strikes port as talks stall', 'US'],
    ['en', 'Join us for the finale', null],
    ['en', 'Nigeria floods kill dozens', 'NG'],
    ['en', 'Indian Ocean cyclone nears Madagascar', 'MG'],
    ['fr', 'À Pékin, Macron rencontre Xi Jinping', 'CN'],
    ['fr', 'Tour de France : le parcours', null],
    ['fr', 'Incendies au Chili', 'CL'],
  ])
    assert.equal(locateText(l, s), cc, s);
});
test('RSS: decodes entities, strips tags and tracking, rejects unsafe links and old items', () => {
  const now = Date.now(),
    item = (t, u, d = now) =>
      `<item><title><![CDATA[${t}]]></title><link>${u}</link><pubDate>${new Date(d).toUTCString()}</pubDate></item>`;
  const r = parseRSS(
    item('L&#8217;essai &amp; <b>la suite</b>', 'https://a.b/c?utm=1') +
      item('Bad link here', 'javascript:alert(1)') +
      item('An old headline', 'https://a.b/d', now - 9 * 864e5),
    'X',
    ['a.b'],
    now,
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].title, 'L’essai & la suite');
  assert.equal(r[0].url, 'https://a.b/c');
});
test('IPv4 lookup', () => {
  assert.equal(ipCountry(bin, '8.8.8.8'), 'US');
  assert.equal(ipCountry(bin, '193.0.6.139'), 'NL');
  assert.equal(ipCountry(bin, '10.0.0.1'), '');
  assert.equal(ipCountry(bin, 'x'), '');
});
test('attack reports: one count per machine, research scanners and junk excluded, shares sum to 100', () => {
  const r = parseReports(
    '167.94.145.27\n8.8.8.8\n8.8.4.4\n8.8.8.8\n1.1\n<html>\n193.0.6.139\n2a01:4020:2:b:102::236\n8.8.8.9\n',
    bin,
  );
  assert.deepEqual(r, [
    { cc: 'US', n: 3, share: 75 },
    { cc: 'NL', n: 1, share: 25 },
  ]);
  assert.deepEqual(parseReports('', bin), []);
});
test('ransomware victims keep no name', () => {
  const [v] = parseVictims([
    {
      victim: 'Secret Corp',
      domain: 'secret.example',
      country: 'FR',
      group: 'g',
      activity: 'Not Found',
      discovered: new Date(Date.now() - 36e5).toISOString(),
    },
  ]);
  assert.deepEqual(Object.keys(v).sort(), ['cc', 'group', 'sector', 't']);
  assert.equal(v.sector, null);
});
test('attack ranking prefers measured pairs', () => {
  const pairs = parsePairs({
    result: {
      top_0: [
        { originCountryAlpha2: 'US', targetCountryAlpha2: 'FR', value: '30' },
        { originCountryAlpha2: 'CN', targetCountryAlpha2: 'FR', value: '10' },
      ],
    },
  });
  assert.deepEqual(rank({ at: 1, pairs, origins: [], victims: [] }, 'from'), [
    { cc: 'US', share: 75 },
    { cc: 'CN', share: 25 },
  ]);
});
test('malformed agency data is skipped, tracks follow time', () => {
  assert.equal(
    parseQuakes({
      features: [null, {}, { id: 'a', properties: { mag: null, time: 1 }, geometry: { coordinates: [0, 0] } }],
    }).length,
    0,
  );
  assert.equal(parseEonet(null).length, 0);
  const [e] = parseEonet({
    events: [
      {
        id: 1,
        title: 'S',
        categories: [{ id: 'severeStorms' }],
        geometry: [
          { date: '2026-01-01T00:00Z', type: 'Point', coordinates: [10, 20] },
          { date: '2026-01-02T00:00Z', type: 'Point', coordinates: [12, 21] },
        ],
      },
    ],
  });
  assert.equal(at(e, Date.parse('2025-12-31')), null);
  assert.equal(at(e, Date.parse('2026-01-01T12:00Z')).lon, 10);
  assert.equal(at(e, Date.parse('2026-02-01')).lon, 12);
});
test('Sun: overhead on the tropic at the June solstice, on the equator at the equinox', () => {
  assert.ok(Math.abs(subsolar(Date.parse('2026-06-21T08:25Z')).lat - 23.44) < 0.05);
  assert.ok(Math.abs(subsolar(Date.parse('2026-03-20T14:46Z')).lat) < 0.05);
  assert.ok(Math.abs(subsolar(Date.parse('2026-04-15T12:00Z')).lon) < 0.3);
});
test('distances and nearest city', () => {
  assert.ok(Math.abs(km(48.85, 2.35, 40.71, -74.01) - 5837) < 20);
  assert.equal(nearest(cities, 48.86, 2.34).city[0], 'Paris');
  assert.equal(nearest(cities, -17.7, 179.5).city[1], 'FJ');
});

test('aircraft: ground traffic, stale positions and broken call signs are left out', () => {
  const ok = {
    hex: 'a',
    flight: 'AFR12  ',
    lat: 48.12345,
    lon: 2,
    gs: 440,
    alt_baro: 35000,
    track: 90,
    t: 'A320',
    dbFlags: 1,
  };
  const r = parseAircraft({
    ac: [
      ok,
      { ...ok, hex: 'b', alt_baro: 'ground' },
      { ...ok, hex: 'c', seen_pos: 300 },
      { ...ok, hex: 'd', flight: '@@@@', r: 'F-ABCD' },
      { hex: 'e' },
    ],
  });
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], ['a', ['AFR12', 48.123, 2, 35000, 440, 90, 'A320', 1]]);
  assert.equal(r[1][1][0], 'F-ABCD');
  assert.deepEqual(parseAircraft(null), []);
});
test('cameras: only those in service, on their official host', () => {
  const p = (available, videoUrl) => ({
    id: 'JamCams_1',
    commonName: 'A_Road',
    lat: 51.5,
    lon: 0,
    additionalProperties: [
      { key: 'available', value: available },
      { key: 'videoUrl', value: videoUrl },
    ],
  });
  assert.deepEqual(
    parseLondon([p('true', HOST.L + '1.mp4'), p('false', HOST.L + '1.mp4'), p('true', 'https://evil.example/1.mp4')]),
    [['L', '1', 'A Road', 51.5, 0, '1.mp4']],
  );
});
test('geomagnetic index: an empty new period does not read as calm', () => {
  const k = (h, v) => ({ time_tag: `2026-12-30T${h}`, estimated_kp: v });
  assert.equal(parseKp([k('11:59:00', 3.7), k('12:00:00', 0), k('12:05:00', 0)]).at(-1).v, 3.7);
  assert.equal(parseKp([k('13:00:00', 0.3), k('14:00:00', 0)]).at(-1).v, 0);
});
