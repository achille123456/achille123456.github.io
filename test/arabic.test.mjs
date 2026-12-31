/** The Arabic version leaves nothing in English by accident, and keeps every value of the sentences. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { phrases } from '../scripts/phrases.mjs';
import WORLD from '../src/world/i18n/ar.ts';
import EN from '../src/world/i18n/en.ts';

const BOOK = JSON.parse(readFileSync(new URL('../src/i18n/ar.json', import.meta.url), 'utf8')),
  slots = (s) => [...new Set([...s.matchAll(/\{\w+\}/g)].map(String))].sort().join(),
  all = phrases();
test('every sentence of the site has its Arabic one, with the same values', () => {
  assert.ok(all.length > 2000);
  for (const [file, key, en] of all) {
    if (!en) continue;
    const ar = BOOK[`${key}|${en}`] ?? BOOK[en];
    assert.ok(ar, `${file} ${key}: no Arabic for "${en}"`);
    assert.equal(slots(ar), slots(en), `${file} ${key}: ${ar}`);
  }
});
test('a noun counted in Arabic has its four forms', () => {
  for (const [k, ar] of Object.entries(BOOK))
    for (const [, forms] of ar.matchAll(/\[([^\]]*\|[^\]]*)\]/g)) assert.equal(forms.split('|').length, 4, k);
});
test('no translation is kept for a sentence that has gone', () => {
  const known = new Set(all.flatMap(([, key, en]) => [en, `${key}|${en}`]));
  assert.deepEqual(
    Object.keys(BOOK).filter((k) => !known.has(k)),
    [],
  );
});
test('the world pages say in Arabic all that they say in English', () => {
  const shape = (o) =>
    typeof o === 'string'
      ? slots(o)
      : typeof o === 'object' && o
        ? Object.keys(o).map((k) => [k, shape(o[k])])
        : typeof o;
  assert.deepEqual(shape(WORLD), shape(EN));
});
