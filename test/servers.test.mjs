import assert from 'node:assert/strict';
import test from 'node:test';
import { serverFile, servers } from '../pipeline/servers.mjs';
import { NOW } from './helpers.mjs';

const H = 36e5,
  x = (v, o = {}) => ({ v, k: 'ip', tool: 'Beacon', port: 443, first: null, src: 'c2intel', ...o });

test('command servers: the first reading makes nothing new, a later one tells who came, left and came back', () => {
  const a = servers([x('9.9.9.1'), x('9.9.9.2')], null, NOW);
  assert.deepEqual(Object.values(a.days), [[2, 0, 0, 0]]);
  assert.equal(a.seen['9.9.9.1'][3], 0, 'no date is made up for what was already there');
  const b = servers([x('9.9.9.2'), x('9.9.9.3')], a, NOW + H);
  assert.deepEqual(Object.values(b.days), [[2, 1, 1, 0]]);
  assert.ok(b.seen['9.9.9.1'][5] > 0);
  const c = servers([x('9.9.9.1'), x('9.9.9.2'), x('9.9.9.3')], b, NOW + 2 * H);
  assert.deepEqual(Object.values(c.days), [[3, 1, 1, 1]]);
  assert.equal(c.seen['9.9.9.1'][5], 0);
});
test('command servers: a source that answers nothing empties nothing', () => {
  const a = servers([x('9.9.9.1')], null, NOW),
    b = servers([], a, NOW + 30 * 24 * H);
  assert.equal(b.seen['9.9.9.1'][5], 0);
  assert.deepEqual(b.days, a.days);
});
test('command servers: a year after it left, an address is forgotten', () => {
  const a = servers([x('9.9.9.1'), x('9.9.9.2')], null, NOW),
    b = servers([x('9.9.9.2')], a, NOW + H);
  assert.ok(servers([x('9.9.9.2')], b, NOW + 300 * 24 * H).seen['9.9.9.1']);
  assert.ok(!servers([x('9.9.9.2')], b, NOW + 380 * 24 * H).seen['9.9.9.1']);
});
test('command servers: the public file gives the country of the host, and none for a name', () => {
  const a = servers([x('9.9.9.1', { first: '2026-10-01T10Z' }), x('evil.example', { k: 'domain' })], null, NOW),
    f = serverFile(a, { at: '', where: () => 'FR', who: () => [64500, 'Host'], softOf: () => 'S0154' });
  const by = Object.fromEntries(f.rows.map((r) => [r[0], r]));
  assert.deepEqual(by['9.9.9.1'].slice(4, 7), ['FR', 64500, '2026-10-01T10Z']);
  assert.deepEqual(by['evil.example'].slice(4, 7), [null, 0, null]);
  assert.deepEqual(f.nets, { 64500: 'Host' });
});
