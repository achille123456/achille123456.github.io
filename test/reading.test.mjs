import assert from 'node:assert/strict';
import test from 'node:test';
import { ledger } from '../pipeline/ledger.mjs';
import { hits, kinds, standing } from '../pipeline/reading.mjs';
import { NOW } from './helpers.mjs';

const said = (title) => kinds({ type: 'incident', title });
test('the kind of attack is read in the headline, in the language it is written in', () => {
  assert.deepEqual(said('SouthGobi Reports Ransomware Incident'), ['ransomware']);
  assert.deepEqual(said('Une rançon exigée, les données des patients dérobées'), ['ransomware', 'leak']);
  assert.deepEqual(said('Fallo en un proveedor: filtración de datos'), ['leak', 'supply']);
  assert.deepEqual(said('ランサムウェア感染、情報漏えいを確認'), ['ransomware', 'leak']);
  assert.deepEqual(said('هجوم فدية يعطل المستشفى'), ['ransomware']);
  assert.deepEqual(said('City hall hit by DDoS'), ['ddos']);
});
test('a headline that says nothing gives nothing', () => {
  for (const s of ['Lion Travel Service Co., Ltd.', 'Moraine investigating cybersecurity incident', '', undefined]) {
    assert.deepEqual(said(s), []);
    assert.deepEqual(hits(s), []);
  }
  assert.deepEqual(kinds({ type: 'cve', title: 'CVE-1 ransomware' }), []);
});
test('effects: stopped, how many people, money', () => {
  assert.deepEqual(hits('Cyberattack disrupts Orange County Fire Authority website'), ['stopped']);
  assert.deepEqual(hits('les données de 500.000 passagers et clients de Ryanair dérobées'), ['people']);
  // Looked into is not found, and absent is not possible.
  assert.deepEqual(hits('ランサムウェア感染 情報漏えいの有無を確認中'), ['maybe']);
  assert.deepEqual(hits('Reports Ransomware Attack And Possible Data Breach'), ['maybe']);
  assert.deepEqual(said('Le ministère touché, pas de vol de données recensé à ce stade'), []);
  assert.deepEqual(hits('Le ministère touché, pas de vol de données recensé à ce stade'), []);
  assert.deepEqual(hits('Hackers stole $40 million in crypto'), ['money']);
});
test('a fact, a doubt and a denial are three different things', () => {
  const is = (s) => standing(s);
  assert.equal(is('Hospital hit by cyber attack'), 'reported');
  assert.equal(is('Suspected cyber incident disrupts patient portal'), 'unverified');
  assert.equal(is('La mairie dément toute fuite de données'), 'disputed');
  assert.equal(is('Bank denies hackers stole customer data'), 'disputed');
  // The doubt bears on the data, not on the attack.
  assert.equal(is('School District Reports Ransomware Attack And Possible Data Breach'), 'reported');
  assert.equal(is('Department Investigates Possible Data Breach After Cyber Incident'), 'reported');
  assert.equal(is('Possible data breach at a clinic'), 'unverified');
});
test('reading a headline more finely is not a change of status, another source is', () => {
  const book = { since: '2026-01-01T00:00:00Z', seen: { a: [0, 'reported'], b: [0, 'unverified'] } },
    e = [
      { id: 'a', status: 'unverified' },
      { id: 'b', status: 'confirmed' },
    ];
  ledger(e, book, NOW);
  assert.equal(e[0].was, undefined);
  assert.equal(e[1].was[0], 'unverified');
});
