import assert from 'node:assert/strict';
import { test } from 'node:test';
import { older, once } from '../pipeline/build.mjs';
import { archive, filed } from '../pipeline/connectors/crime.mjs';
import { seat } from '../pipeline/countries.mjs';
import { kinds } from '../src/client/lib/kinds.ts';
import { blows, draw } from '../src/client/volley.ts';

const NOW = Date.parse('2026-12-31T12:00:00Z');
const line = (x) => ({
  post_title: 'Exemple Foods',
  group_name: 'akira',
  discovered: '2025-08-13T12:06:49.482698+00:00',
  published: '2025-07-31T00:00:00+00:00',
  website: 'exemple-foods.com',
  country: 'DZ',
  activity: 'Agriculture and Food Production',
  description: 'We are going to upload company data soon.',
  post_url: 'http://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.onion/blog/1',
  ...x,
});
test('a line of the yearly files becomes a claim, without the address of the criminals', () => {
  const c = filed(line(), NOW);
  assert.deepEqual(
    [c.v, c.g, c.cc, c.d, c.pub.slice(0, 10)],
    ['Exemple Foods', 'akira', 'DZ', 'exemple-foods.com', '2025-08-13'],
  );
  assert.ok(!JSON.stringify(c).includes('onion'));
  assert.equal(atob(c.url.split('/id/')[1]), 'Exemple Foods@akira');
  // The national domain wins, and a name that is a website gives it.
  // The list says one country, the domain another: the domain wins, except for the countries kept quiet.
  assert.equal(filed(line({ post_title: 'Gizmo', website: 'www.gizmo.cl/en/about', country: 'PT' }), NOW).cc, 'CL');
  assert.equal(filed(line({ post_title: 'Gizmo', website: 'www.gizmo.cl/en/about', country: 'DZ' }), NOW).cc, 'DZ');
  assert.equal(filed(line({ post_title: 'depot.exemple.dz sell', website: '', country: '' }), NOW).cc, 'DZ');
});
test('a name that is held back takes its page with it', () => {
  const c = filed(line({ post_title: 'John Smith', website: '', activity: 'Not Found' }), NOW);
  assert.deepEqual([c.v, c.d, c.url], [null, null, null]);
  assert.equal(filed(line({ group_name: '<img src=x>' }), NOW), null);
  assert.equal(filed(line({ discovered: 'never' }), NOW), null);
  assert.equal(filed({}, NOW), null);
});
test('years are read once, a failing year keeps what it had, and nothing recent is kept twice', async () => {
  const asked = [];
  const get = async (u) => {
    const y = u.match(/(\d{4})-victims/)[1];
    asked.push(y);
    if (y === '2016') throw new Error('HTTP 500');
    if (y === '2026')
      return [
        line({ discovered: '2026-01-05T00:00:00Z' }),
        line({ post_title: 'New', discovered: '2026-12-05T00:00:00Z' }),
      ];
    return [line({ discovered: `${y}-05-01T00:00:00Z` })];
  };
  const run = (state, now) => archive.run({ get, now, state, wait: async () => {} });
  const a = await run({}, NOW);
  assert.equal(asked.length, 14);
  assert.equal(a.n, 13);
  assert.deepEqual(
    a.data.years[2026].map((c) => c.v),
    ['Exemple Foods'],
  );
  asked.length = 0;
  await run({ rpast: { data: a.data } }, NOW + 864e5);
  assert.deepEqual(asked, ['2016', '2026', '2027']);
});
test('the yearly files never repeat a month already held, nor a claim told twice', () => {
  const c = (id, pub, d) => ({ id, pub, g: 'funksec', v: d, d, cc: null });
  const l = older(
    {
      2026: [c('a', '2026-01-05', 'a.dz'), c('b', '2026-02-05', 'b.dz')],
      2024: [c('c', '2024-12-28', 'depot.exemple.dz'), c('d', '2024-12-24', 'depot.exemple.dz')],
    },
    [{ id: 'z' }],
    ['2026-02'],
  );
  assert.deepEqual(
    l.map((x) => x.id),
    ['a', 'c', 'd'],
  );
  assert.equal(l[0].cc, 'DZ');
  assert.deepEqual(
    once(l).map((x) => x.id),
    ['a', 'd'],
  );
});
test('a country is read in a text only when it is stated without doubt', () => {
  for (const [s, cc] of [
    ['Construction company based in Algeria', 'DZ'],
    ['headquartered in San Francisco, California, United States, with offices in Spain', 'US'],
    ['with clients based in France and headquartered in Berlin, Germany.', 'DE'],
    ['Its headquarters are located in Milan, Italy and', 'IT'],
    ['located in Jordan, Minnesota', null],
    ['located in Atlanta, Georgia.', null],
    ['with clients based in France', null],
    ['based in France. Its plant is located in Spain.', null],
    ['INAPI commonly refers to a body based in Chile.', null],
    [null, null],
  ])
    assert.equal(seat(s), cc, s);
});
test('missiles only stand for facts of the period and of the layers that are on', () => {
  const now = Date.now(),
    e = (type, cc, h) => ({ type, cc, pub: new Date(now - h * 36e5).toISOString(), who: 'x' }),
    l = [e('ransom', 'FR', 2), e('incident', 'DZ', 1), e('ransom', null, 1), e('kev', 'US', 1), e('ransom', 'US', 99)],
    on = { ransom: true, press: true };
  assert.deepEqual(
    blows(l, now - 24 * 36e5, on).map((b) => b.e.cc),
    ['DZ', 'FR'],
  );
  assert.deepEqual(
    blows(l, now - 24 * 36e5, { ransom: true, press: false }).map((b) => b.e.cc),
    ['FR'],
  );
  assert.deepEqual(blows(l, 0, {}), []);
  const s = { countries: { FR: { a: 30 }, DZ: { a: 10 }, US: {} }, windows: { h1: { cc: { DZ: { a: 1 } } } } };
  assert.equal(draw(s, 'a', 'd30', 0.5), 'FR');
  assert.equal(draw(s, 'a', 'd30', 0.9), 'DZ');
  assert.equal(draw(s, 'a', 'h1', 0.1), 'DZ');
  assert.equal(draw(s, 'c2', 'd30', 0.5), null);
});
test('a category of group always comes with what grounds it, and what is denied does not count', () => {
  const a = (what, x) => ({ name: 'X', alias: [], what, ...x }),
    of = (...p) => kinds(...p).map((r) => r.k);
  assert.deepEqual(of(a('X is a cyber espionage group active since 2012.')), ['spy']);
  assert.deepEqual(of(a('An operation that led to the takedown of a botnet operator.')), []);
  assert.deepEqual(of(a('A company of the energy sector.')), []);
  assert.ok(of(a('Nothing said.'), 12).includes('ransom'));
  for (const r of kinds(a('X is a hacktivist group.'))) assert.match(r.say ?? '', /hacktivist/);
});
