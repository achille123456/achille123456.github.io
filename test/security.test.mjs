// Attacks the site must survive. Upstreams are replaced by hostile stubs: no network.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOST, parseLondon } from '../src/lib/cams.mjs';
import { cyberResponse, parsePairs, parseVictims } from '../src/lib/cyber.mjs';
import { flightsResponse, parseAircraft } from '../src/lib/flights.mjs';
import { once, read, reply } from '../src/lib/guard.mjs';
import { parseEonet, parseKp, parseQuakes } from '../src/lib/feeds.ts';
import { langOf, parseRSS } from '../src/lib/news.mjs';

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});
const item = (title, url) =>
  `<item><title>${title}</title><link>${url}</link><pubDate>${new Date().toUTCString()}</pubDate></item>`;
const timed = (f) => {
  const t = performance.now();
  f();
  return performance.now() - t;
};

test('headlines only link to their own publisher, over https', () => {
  const at = (u) => parseRSS(item('A perfectly normal headline', u), 'BBC', ['bbc.co.uk'])[0]?.url;
  assert.equal(at('http://www.bbc.co.uk/news/1?utm=x#y'), 'https://www.bbc.co.uk/news/1');
  for (const u of [
    'javascript:alert(1)',
    '&#106;avascript:alert(1)',
    'data:text/html,x',
    '//bbc.co.uk/',
    'https://evil.test/',
    'https://bbc.co.uk.evil.test/',
    'https://notbbc.co.uk/',
    'https://bbc.co.uk@evil.test/',
    'https://u:p@bbc.co.uk/',
    'https://bbc.co.uk:8443/',
    'https://evil.test\\@bbc.co.uk/',
    'http://[::1]/',
  ])
    assert.equal(at(u), undefined, u);
});
test('hidden direction overrides and broken characters are removed from headlines', () => {
  assert.equal(
    parseRSS(item('Safe &#x202E;txt.exe&#xD800; headline', 'https://a.b/c'), 'X', ['a.b'])[0].title,
    'Safe txt.exe\ufffd headline',
  );
});
test('a hostile feed cannot stall the parser', () => {
  for (const x of [
    '<item '.repeat(2e5),
    '<item>' + '<title>'.repeat(1e5) + '</item>',
    '<item><title>' + '<![CDATA['.repeat(1e5) + '</title></item>',
    `<item><title>${'<'.repeat(5e5)}</title></item>`,
    '<item><title>x'.repeat(1e5),
    '<items>'.repeat(2e5),
    '<item></item>'.repeat(1e5),
  ])
    assert.ok(timed(() => parseRSS(x, 'X', ['a.b'])) < 400, x.slice(0, 24));
});
test('an endless answer is cut off', async () => {
  let sent = 0;
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        pull(c) {
          sent += 65536;
          c.enqueue(new Uint8Array(65536));
        },
      }),
    );
  await assert.rejects(read('https://a.b/', { max: 1e6 }), /too large/);
  assert.ok(sent < 1.3e6);
});
test('malformed aircraft, victims and pairs are skipped, never fatal', () => {
  const ok = { hex: 'abc123', lat: 1, lon: 1, gs: 100 };
  const r = parseAircraft({
    ac: [
      null,
      1,
      { ...ok, lat: 999 },
      { ...ok, hex: {} },
      { ...ok, gs: 1e308 },
      { ...ok, flight: 12, t: '<img src=x>', track: 'x', alt_baro: {} },
    ],
  });
  assert.deepEqual(r, [['abc123', ['', 1, 1, 0, 100, 0, '', 0]]]);
  assert.deepEqual(parseAircraft({ ac: { a: 1 } }), []);
  const now = new Date().toISOString();
  assert.equal(
    parseVictims([
      null,
      1,
      { country: ['FR'], group: {}, discovered: {} },
      { country: ['FR'], group: 'g', discovered: now },
    ])[0].cc,
    null,
  );
  assert.deepEqual(parseVictims('x'), []);
  assert.deepEqual(
    parsePairs({ result: { top_0: [null, { originCountryAlpha2: ['US'], targetCountryAlpha2: 'FR', value: 5 }] } }),
    [],
  );
});
test('query strings and crowds cause one upstream round, failures keep the last good answer', async () => {
  let n = 0;
  const make = async () => {
    n++;
    return reply({ n }, true, 1, 1);
  };
  await Promise.all(Array.from({ length: 50 }, () => once('t1', 60, make)));
  assert.equal(n, 1);
  let fail = false;
  const flaky = async () => reply({ v: 1 }, !fail, 1, 1);
  await once('t2', -1, flaky);
  fail = true;
  assert.equal((await once('t2', -1, flaky)).status, 200);
  assert.equal(
    (
      await once('t3', 60, () => {
        throw new Error('secret');
      })
    ).status,
    502,
  );
});
test('languages outside the list never create new cache entries', () => {
  for (const l of ['zz', '__proto__', '../x', 'FR', '']) assert.equal(langOf(`https://a.b/?lang=${l}`), 'en');
  assert.equal(langOf('https://a.b/?lang=fr'), 'fr');
});
test('the Radar token goes to Cloudflare only and never into an answer', async () => {
  const seen = [];
  globalThis.fetch = async (u, o) => {
    seen.push([String(u), JSON.stringify(o.headers)]);
    throw new Error(JSON.stringify(o.headers));
  };
  const body = await (await cyberResponse('SECRET')).text();
  assert.ok(!body.includes('SECRET'));
  for (const [u, h] of seen) assert.equal(h.includes('SECRET'), u.startsWith('https://api.cloudflare.com/'), u);
});
test('all sources down: an error, not a crash', async () => {
  globalThis.fetch = async () => {
    throw new Error('down');
  };
  assert.equal((await flightsResponse()).status, 502);
});
test('camera paths cannot leave their folder', () => {
  const cam = (path) =>
    parseLondon([
      {
        id: 'JamCams_1',
        commonName: 'A',
        lat: 1,
        lon: 1,
        additionalProperties: [
          { key: 'available', value: 'true' },
          { key: 'videoUrl', value: HOST.L + path },
        ],
      },
    ]);
  assert.equal(cam('1.2.mp4').length, 1);
  for (const p of ['../other-bucket/x.mp4', 'a/b.mp4', 'x.mp4?y', 'x.mp4#.mp4', 'x.html'])
    assert.equal(cam(p).length, 0, p);
});
test('both hosts receive the same strict policy; only the embed may be framed', () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url))),
    cf = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const policies = vercel.headers.flatMap((h) =>
      h.headers.filter((x) => x.key === 'Content-Security-Policy').map((x) => [h.source, x.value]),
    ),
    base = cf.match(/Content-Security-Policy: (.*)/)[1];
  assert.deepEqual(policies, [
    ['/((?!embed/).*)', `${base}; frame-ancestors 'none'`],
    ['/embed/(.*)', `${base}; frame-ancestors *`],
  ]);
  assert.match(base, /script-src 'self';/);
  assert.doesNotMatch(base, /script-src[^;]*unsafe/);
  assert.match(cf, /X-Frame-Options: DENY[\s\S]*\/embed\/\*\n\s+! X-Frame-Options/);
});
test('compromised agency data stays on the globe and within bounds', () => {
  const q = (o, c = [2, 48, 1]) => ({
    id: 'a',
    properties: { mag: 5, time: 1, url: 'javascript:alert(1)', ...o },
    geometry: { coordinates: c },
  });
  const r = parseQuakes({ features: [null, q({ mag: 1e9 }), q({}, [1e300, 0, 0]), q({}, [0, -91, 0])] });
  assert.equal(r.length, 1);
  assert.equal(r[0].mag, 10);
  assert.equal(r[0].url, '');
  assert.equal(parseQuakes({ features: Array(1e4).fill(q({})) }).length, 3000);
  assert.deepEqual(parseQuakes({ features: { a: 1 } }), []);
  assert.deepEqual(parseEonet({ events: [null, { categories: [{ id: 'wildfires' }], geometry: [null, 1] }] }), []);
  assert.deepEqual(parseKp([null, { estimated_kp: 1e9, time_tag: '2026-01-01T00:00:00' }]), []);
});
