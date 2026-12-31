import assert from 'node:assert/strict';
import test from 'node:test';
import { gangs, kin } from '../pipeline/lineage.mjs';
import { NOW } from './helpers.mjs';

const f = (n, w, a = []) => ({ n, w, a }),
  all = [f('Mirai', 'An IoT botnet.'), f('Zeus', 'A banking trojan.'), f('Hidden Tear', '', ['HiddenTear'])],
  of = (n, w) => kin([...all, f(n, w)]).map(([a, b, r, , unsure]) => `${a} ${r} ${b}${unsure ? ' ?' : ''}`);

test('two families are tied only by a sentence that says so, and the sentence is kept', () => {
  assert.deepEqual(of('Owari', 'Owari is a variant of the Mirai botnet.'), ['Owari variant Mirai']);
  assert.deepEqual(of('Citadel', 'Citadel is an offspring of the Zeus banking trojan.'), ['Citadel from Zeus']);
  assert.deepEqual(of('Fakben', 'Ransomware Based on Hidden Tear'), ['Fakben from Hidden Tear']);
  assert.deepEqual(of('Nova', 'Nova is believed to be derived from Mirai.'), ['Nova from Mirai ?']);
  assert.equal(kin([...all, f('Owari', 'Owari is a variant of Mirai.')])[0][3], 'Owari is a variant of Mirai.');
});
test('two names the catalogue holds for one family are not a tie', () => {
  const l = [f('Mirai', ''), f('Owari', 'Owari is a variant of Mirai.')];
  assert.equal(kin(l).length, 1);
  assert.deepEqual(
    kin(l, () => 'Mirai'),
    [],
  );
});
test('nothing is tied by a resemblance, a denial, a doubt about everything or a common word', () => {
  for (const w of [
    'ZeusX is a loader.',
    'ZeusX is not a variant of Zeus.',
    'ZeusX is unrelated to and not based on Mirai.',
    'It is unclear if ZeusX is a successor of Zeus.',
    'ZeusX is based on Windows PowerShell.',
    'ZeusX is a variant of spyware in the Mirai campaign.',
  ])
    assert.deepEqual(of('ZeusX', w), [], w);
});
test('the life of a gang: years counted from its claims, new and silent told apart', () => {
  const c = (g, days, cc) => ({ g, pub: new Date(NOW - days * 864e5).toISOString(), cc }),
    { years, rows } = gangs(
      [c('old', 800, 'FR'), c('old', 400, 'FR'), c('new', 5, 'DZ'), c('on', 300), c('on', 2)],
      NOW,
    ),
    by = Object.fromEntries(rows.map((r) => [r[0], r]));
  assert.equal(by.old[6], 2);
  assert.equal(by.new[6], 1);
  assert.equal(by.on[6], 0);
  assert.ok(rows.every((r) => r[4].length === years.length && r[4].reduce((a, b) => a + b) === r[1]));
  assert.deepEqual(by.old[5], [['FR', 2]]);
});

test('a gang and a spyware of the same name stay two families', () => {
  const gang = { ...f('Exodus', ''), k: 'ransomware' },
    spy = { ...f('Exodus (S0405)', ''), k: 'spyware' },
    child = (k) => ({ ...f('Nova', 'Nova is a variant of Exodus.'), k });
  assert.equal(kin([gang, spy, child('ransomware')])[0][1], 'Exodus');
  assert.equal(kin([gang, spy, child('spyware')])[0][1], 'Exodus (S0405)');
  assert.deepEqual(kin([gang, spy, child('loader')]), []);
});
