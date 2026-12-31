import assert from 'node:assert/strict';
import test from 'node:test';
import { fields, FIELDS, IDS } from '../pipeline/fields.mjs';
import { NOW } from './helpers.mjs';

const day = (d) => new Date(NOW - d * 864e5).toISOString(),
  c = (id, sector, v, cc = 'FR', d = 3) => ({
    id,
    pub: day(d),
    at: null,
    g: 'x',
    v,
    d: null,
    cc,
    sector,
    url: '',
    press: null,
  }),
  go = (o = {}) =>
    fields({
      now: NOW,
      claims: [],
      press: [],
      actors: [],
      camps: [],
      adv: [],
      vulns: [],
      news: [],
      alerts: [],
      months: [day(3).slice(0, 7)],
      sectorOf: (p) => p.s,
      ...o,
    });

test('twelve sectors, even with nothing to say', () => {
  const r = go();
  assert.equal(IDS.length, 12);
  for (const k of IDS) assert.deepEqual([r[k].n365, r[k].inc, r[k].vulns.length], [0, 0, 0]);
});
test('claims and incidents stay apart; an organisation counts once among essential services', () => {
  const r = go({
    claims: [
      c('1', 'Healthcare', 'Telecom Hospital'),
      c('2', 'Technology', 'Globe Telecom', 'DZ'),
      c('3', 'Technology', 'Acme', 'DZ'),
    ],
    press: [
      {
        id: 'p',
        at: day(5),
        title: 'T',
        url: 'https://a.example',
        cc: 'FR',
        victim: 'City',
        s: 'Government & Defense',
      },
    ],
  });
  assert.deepEqual([r.health.n365, r.telecom.n365, r.critical.n365], [1, 2, 2]);
  assert.deepEqual([r.government.n365, r.government.inc, r.critical.inc], [0, 1, 1]);
  assert.deepEqual(
    r.telecom.cc.find(([x]) => x === 'DZ'),
    ['DZ', 1],
  );
});
test('a flaw needs a proof of use and a tie to the sector', () => {
  const v = (n, o) => ({ c: n, ve: 'A', p: 'B', a: '2026-10-01', s: 9, ...o }),
    r = go({
      vulns: [v('CVE-1', { k: 1 }), v('CVE-2'), v('CVE-3', { k: 1 }), v('CVE-4', { eu: 1 })],
      adv: [{ id: 'ICSA-1', sectors: ['Energy'], cves: ['CVE-1', 'CVE-2'] }],
      actors: [{ id: 'G1', name: 'Gang', sectors: ['Energy Company'], v: ['CVE-4'] }],
    });
  assert.deepEqual(Object.fromEntries(r.energy.vulns.map((x) => [x[0], x[4]])), {
    'CVE-1': [['eq', 'ICSA-1']],
    'CVE-4': [['act', 'Gang']],
  });
  assert.equal(r.finance.vulns.length, 0);
});
test('words that look alike do not put a story in the wrong sector', () => {
  assert.ok(!FIELDS.telecom.name.test('Orange County Schools'));
  assert.ok(!FIELDS.pharma.name.test('Springfield Pharmacy Bags'));
  assert.ok(!FIELDS.energy.who.test('Las Vegas casinos'));
  assert.ok(FIELDS.telecom.name.test('Ooredoo Algérie'));
  assert.ok(!FIELDS.pharma.name.test('Farmacia / Pharmacie du Centre'));
  assert.ok(FIELDS.defence.name.test('Royal Thai Air Force'));
  assert.ok(!FIELDS.defence.name.test('Smith Criminal Defense Attorneys'));
});
test('pharma and defence leave the wider sector they come from, and only where their name means it', () => {
  const r = go({
    claims: [
      c('1', 'Healthcare', 'Acme Pharmaceuticals'),
      c('2', 'Healthcare', 'City Hospital'),
      c('3', 'Government & Defense', 'Army of X', 'US'),
      c('4', 'Government & Defense', 'City of Y'),
      c('5', 'Retail & E-Commerce', 'Salvation Army'),
      c('6', 'Education', 'A School'),
      c('7', 'Technology', 'A Software'),
    ],
  });
  assert.deepEqual(
    ['health', 'pharma', 'government', 'defence', 'education', 'technology', 'critical'].map((k) => r[k].n365),
    [1, 1, 1, 1, 1, 1, 4],
  );
  assert.deepEqual(r.defence.z.namerica.slice(0, 2), [1, 1]);
  assert.deepEqual([r.health.z.europe[1], r.health.z.maghreb[1]], [1, 0]);
});
