import assert from 'node:assert/strict';
import test from 'node:test';
import { ledger, pulse } from '../pipeline/ledger.mjs';
import { rank, REGIONS, timely } from '../pipeline/situation.mjs';
import { ISO } from '../pipeline/countries.mjs';
import { NOW } from './helpers.mjs';

test('the rank of a week is the share of quieter weeks, and is not given without enough past', () => {
  const year = Array.from({ length: 52 }, (_, i) => i + 1);
  assert.equal(rank(year), 100);
  assert.equal(rank([...year.slice(1), 0]), 0);
  assert.equal(rank(new Array(52).fill(4)), 50);
  assert.equal(rank(new Array(52).fill(0)), null);
  assert.equal(rank([...new Array(45).fill(0), 1, 2, 3, 4, 5, 6, 7]), null);
});
test('a press incident counts on the day it was told, unless the paper looks back at an old attack', () => {
  assert.ok(timely({ at: '2026-10-20T00:00:00.000Z', pub: '2026-12-30T00:00:00.000Z' }));
  assert.ok(!timely({ at: '2026-06-01T00:00:00.000Z', pub: '2026-12-30T00:00:00.000Z' }));
  assert.ok(timely({ at: '2026-06-01T00:00:00.000Z' }));
});
test('regions only hold real countries', () => {
  for (const [k, l] of Object.entries(REGIONS)) {
    assert.ok(l.length >= 5, k);
    for (const c of l) assert.ok(ISO.has(c), `${k} ${c}`);
    assert.equal(new Set(l).size, l.length, k);
  }
  assert.ok(REGIONS.maghreb.every((c) => REGIONS.nafrica.includes(c) && REGIONS.africa.includes(c)));
});
test('what was there on the first day is never called new, and a change of status keeps the former one', () => {
  const ev = (id, status) => ({ id, status, type: 'incident', pub: new Date(NOW - 864e5).toISOString() }),
    one = [ev('a', 'reported')],
    first = ledger(one, null, NOW);
  assert.equal(one[0].first, undefined);
  const two = [ev('a', 'confirmed'), ev('b', 'reported')],
    book = ledger(two, first, NOW + 5 * 36e5);
  assert.equal(two[0].first, undefined);
  assert.equal(two[0].was[0], 'reported');
  assert.ok(two[1].first);
  assert.equal(book.since, first.since);
  const three = [ev('a', 'confirmed'), ev('b', 'reported')];
  ledger(three, book, NOW + 9 * 36e5);
  assert.deepEqual(three[0].was, two[0].was);
  assert.equal(three[1].first, two[1].first);
  assert.equal(pulse(three, NOW + 9 * 36e5).length, 2);
});
