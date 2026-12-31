import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agree } from '../src/client/lib/agree.ts';
import { index, read, understood } from '../src/client/lib/ask.ts';

const I = index(
  [
    ['g', 'lockbit', '', 12],
    ['g', 'play', '', 9],
    ['g', 'qilin', '', 99],
    ['a', 'G0007', 'APT28', 'Fancy Bear, Forest Blizzard'],
    ['a', 'G0016', 'APT29', 'Cozy Bear'],
    ['a', 'G0032', 'Lazarus Group', 'HIDDEN COBRA'],
    ['m', 'Cobalt Strike', '', 'rat'],
    ['m', 'data', '', 'x'],
    ['m', 'net', '', 'tool'],
    ['t', 'T1566', 'Phishing', ''],
    ['t', 'T1003', 'OS Credential Dumping', ''],
    ['k', 'C0024', 'SolarWinds Compromise', ''],
    ['o', 'rw-1', 'Palm Beach County', 'wasp'],
  ],
  [
    ['DZ', 'Algérie'],
    ['DZ', 'Algeria'],
    ['FR', 'France'],
    ['US', 'États-Unis'],
    ['NE', 'Niger'],
    ['NG', 'Nigeria'],
  ],
);
const ask = (q) => read(q, I),
  names = (q) => ask(q).things.map((x) => `${x.k}:${x.v}`);
test('names are found in plain sentences, by their aliases too, and the longest wins', () => {
  assert.deepEqual(names('Qui est Lazarus Group ?'), ['a:G0032']);
  assert.deepEqual(names('que sait-on de fancy bear'), ['a:G0007']);
  assert.deepEqual(names('Parle-moi de cve-2024-3400'), ['v:CVE-2024-3400']);
  assert.deepEqual(names('Cobalt Strike'), ['m:Cobalt Strike']);
  assert.deepEqual(names('was Palm Beach County hit?'), ['o:rw-1']);
});
test('an ordinary word is not taken for a malware or a group', () => {
  assert.deepEqual(names('quelles data sur le net ?'), []);
  assert.deepEqual(names('what do they play with'), []);
  assert.deepEqual(names('Que fait le groupe Play ?'), ['g:play']);
  assert.deepEqual(names('phishing en Algérie'), ['cc:DZ']);
});
test('the act, the subject, the period and the place', () => {
  const c = ask('Compare APT28 et APT29');
  assert.equal(c.act, 'compare');
  assert.deepEqual(
    c.things.map((x) => x.n),
    ['APT28', 'APT29'],
  );
  assert.deepEqual(
    ask('compare APT29 et APT28').things.map((x) => x.n),
    ['APT29', 'APT28'],
  );
  assert.deepEqual(names('compare Fancy Bear with LockBit'), ['g:lockbit', 'a:G0007'].reverse());
  assert.equal(ask('LockBit vs Qilin').act, 'compare');
  const t = ask('Quels groupes de ransomware sont les plus actifs cette semaine ?');
  assert.deepEqual([t.act, t.on, t.by, t.days], ['top', 'ransom', 'g', 7]);
  const d = ask('Cyberattaques en Algérie ces 30 derniers jours');
  assert.deepEqual([d.on, d.days, d.things[0].v], ['incident', 30, 'DZ']);
  assert.equal(ask('Que faut-il corriger en premier ?').act, 'patch');
  assert.equal(ask('What should we patch first?').act, 'patch');
  assert.equal(ask('Résume la situation du jour').act, 'brief');
  assert.equal(ask('Comment se protéger de T1566 ?').act, 'defend');
  assert.equal(ask('Chronologie de LockBit').act, 'time');
  assert.deepEqual(names('attaques contre les hôpitaux au Maghreb'), ['sec:health', 'zone:maghreb']);
  assert.deepEqual(names('Nigeria'), ['cc:NG']);
});
test('a question it cannot answer is said to be so, whatever is typed', () => {
  for (const q of ['quelle heure est-il', 'bonjour', '???', '<img src=x>', '__proto__', 'constructor'])
    assert.equal(understood(ask(q)), false, q);
  assert.equal(ask('x '.repeat(5000)).things.length, 0);
});
test('a number and its noun agree, in both languages', () => {
  assert.equal(
    agree('0 [faille|failles], 1 [faille|failles], 2 [faille|failles]', true),
    '0 faille, 1 faille, 2 failles',
  );
  assert.equal(agree('0 [flaw|flaws], 1 [flaw|flaws]', false), '0 flaws, 1 flaw');
  assert.equal(
    agree('1 documented [group|groups], 12 known [group|groups]', false),
    '1 documented group, 12 known groups',
  );
  assert.equal(agree('1\u202f359 [victime|victimes] : a…. b', true), '1\u202f359 victimes : a… b');
});
