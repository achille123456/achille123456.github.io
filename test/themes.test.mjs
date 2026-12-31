import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flawsOf, newsOf, techOf, THEMES } from '../src/client/lib/themes.ts';

const of = (id) => THEMES.find((T) => T.id === id),
  flaw = (ve, p) => ({ ve, p }),
  hit = (id, ve, p) => flawsOf(of(id), [flaw(ve, p)]).length === 1,
  told = (id, title, off) => newsOf(of(id), [{ title, off }]).length === 1;
test('a flaw belongs to a platform by the name of its product, and Cisco IOS is not an iPhone', () => {
  assert.ok(hit('ios', 'Apple', 'iOS and iPadOS') && !hit('ios', 'Cisco', 'IOS and IOS XE Software'));
  assert.ok(hit('edge', 'Cisco', 'IOS and IOS XE Software') && hit('edge', 'Fortinet', 'FortiOS'));
  assert.ok(
    hit('m365', 'Microsoft', 'Exchange Server') &&
      !hit('m365', 'Microsoft', 'Internet Key Exchange (IKE) Service Extensions'),
  );
  assert.ok(!hit('m365', 'Microsoft', 'Windows') && !hit('android', 'Google', 'Chromium V8'));
  assert.ok(
    hit('camera', 'Reolink', 'RLC-410W IP Camera') &&
      !hit('edge', 'Zyxel', 'Multiple Network-Attached Storage (NAS) Devices'),
  );
});
test('an article belongs by whole words of its title, and one that is off topic never does', () => {
  assert.ok(told('ai', 'Hackers exploit AI agent') && !told('ai', 'Airline said it was hit'));
  assert.ok(!told('ios', 'Cisco patches IOS XE flaw') && told('ios', 'Zero-day hits iPhones'));
  assert.ok(!told('ai', 'New AI phone', 1));
});
test('a technique belongs by its platforms or its name; every theme has an answer to give', () => {
  const l = [
    ['T1', 'Phishing', [], '', 0, 0, 0, ['SaaS']],
    ['T2', 'System Firmware', [], '', 0, 0, 0, ['Windows']],
  ];
  assert.deepEqual(
    techOf(of('saas'), l).map((x) => x[0]),
    ['T1'],
  );
  assert.deepEqual(
    techOf(of('firmware'), l).map((x) => x[0]),
    ['T2'],
  );
  assert.equal(new Set(THEMES.map((T) => T.id)).size, THEMES.length);
  for (const T of THEMES) assert.ok(T.on.length || T.tech, T.id);
});
