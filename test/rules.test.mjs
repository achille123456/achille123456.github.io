import assert from 'node:assert/strict';
import test from 'node:test';
import { blank, clean, hit, join, match, unread } from '../src/client/lib/rules.ts';

const beat = (o) => ({
  id: 'e1',
  k: 'claim',
  at: '2026-12-30T10:00:00.000Z',
  sev: 'high',
  st: 'claimed',
  u: '/x',
  ...o,
});
const rule = (k, v, o = {}) => ({
  id: `${k}:${v}`,
  k,
  v,
  n: v,
  min: 0,
  on: true,
  at: '2026-12-29T00:00:00.000Z',
  ...o,
});

test('a keyword rings for the whole word only, whatever its accents', () => {
  const r = rule('word', 'Énergie');
  assert.ok(hit(r, beat({ x: 'Attaque contre Energie du Nord' })));
  assert.ok(!hit(r, beat({ x: 'synergies' })));
  assert.ok(!hit(rule('word', 'ion'), beat({ x: 'one million' })));
  assert.ok(!hit(rule('word', 'a'), beat({ x: 'a b c' })), 'one letter follows nothing');
});
test('two groups with close names stay two groups', () => {
  assert.ok(hit(rule('g', 'lockbit3'), beat({ g: 'lockbit3' })));
  assert.ok(!hit(rule('g', 'lockbit3'), beat({ g: 'lockbit' })));
});
test('one event, one alert, even when several rules answer; the level of a rule is respected', () => {
  const e = beat({ g: 'qilin', cc: 'FR', sev: 'medium' }),
    m = match(
      [
        rule('g', 'qilin'),
        rule('cc', 'FR'),
        rule('cc', 'FR', { id: 'x', min: 3 }),
        rule('g', 'qilin', { id: 'y', on: false }),
      ],
      [e],
    );
  assert.equal(m.length, 1);
  assert.equal(m[0].r.length, 2);
});
test('what is acknowledged, or older than the rule, is not announced', () => {
  const m = match(
    [rule('cc', 'FR')],
    [beat({ cc: 'FR' }), beat({ id: 'e0', cc: 'FR', at: '2026-12-01T00:00:00.000Z' })],
  );
  assert.deepEqual(
    unread(m, []).map((x) => x.b.id),
    ['e1'],
  );
  assert.deepEqual(unread(m, [{ id: 'e1' }]), []);
});
test('an imported file from a stranger cannot carry a dangerous link, a huge text or an unknown rule', () => {
  const s = clean({
    rules: [{ k: 'cc', v: 'DZ' }, { k: '__proto__', v: 'x' }, { k: 'g' }, null, 4],
    files: [
      {
        n: 'a',
        note: 'x'.repeat(1e6),
        items: [
          { id: '1', t: 'ok', u: '/fr/' },
          { id: '2', t: 'no', u: 'javascript:alert(1)' },
          { id: '3', t: 'no', u: '//evil.example' },
          { id: '4', t: 'no', u: '/\\evil.example' },
          { id: '5', t: 'no', u: 'http://plain.example/' },
        ],
      },
    ],
    done: 'no',
  });
  assert.deepEqual(
    s.rules.map((r) => r.k),
    ['cc'],
  );
  assert.equal(s.files[0].note.length, 20000);
  assert.deepEqual(
    s.files[0].items.map((i) => i.id),
    ['1'],
  );
  assert.deepEqual(clean('rubbish'), blank());
});
test('two shelves joined keep everything once', () => {
  const a = clean({ rules: [{ id: '1', k: 'cc', v: 'DZ' }], asked: ['q'] }),
    b = clean({
      rules: [
        { id: '1', k: 'cc', v: 'DZ' },
        { id: '2', k: 'cc', v: 'MA' },
      ],
      asked: ['q', 'r'],
    }),
    j = join(a, b);
  assert.equal(j.rules.length, 2);
  assert.deepEqual(j.asked, ['q', 'r']);
});
