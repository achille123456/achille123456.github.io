/** Organisations in Algeria named by criminals or by the press: neither published, nor counted, nor kept. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from '../pipeline/build.mjs';
import ip4 from '../src/data/ip4.mjs';
import { refused } from '../pipeline/connectors/ready.mjs';
import { BRANDS } from '../pipeline/lures.mjs';
import { hush, mute, settle, told } from '../pipeline/quiet.mjs';

const NOW = Date.parse('2026-10-10T12:00:00Z'),
  c = (i, o) => ({
    id: `rw-${String(i).padStart(14, '0')}`,
    g: 'qilin',
    pub: '2026-10-09T10:00:00.000Z',
    at: '2026-10-09T10:00:00.000Z',
    cc: null,
    sector: 'Manufacturing',
    url: `https://www.ransomware.live/id/${i}`,
    press: null,
    v: null,
    d: null,
    k: null,
    z: null,
    n: [],
    ...o,
  }),
  state = () => ({
    rlive: {
      at: NOW,
      data: {
        months: {
          '2026-10': [
            c(1, { v: 'Zellige Motors', cc: 'DZ' }),
            c(2, { v: 'Atlas Works', d: 'atlasworks.dz' }),
            c(3, { v: 'Dupont Industrie', cc: 'FR', d: 'dupont.fr' }),
          ],
        },
        gone: [c(4, { cc: 'DZ' }), c(5, { cc: 'US' })],
      },
    },
    rpast: { at: NOW, data: { years: { 2024: [c(6, { v: 'Old Mill', cc: 'DZ', pub: '2024-05-01T00:00:00.000Z' })] } } },
    // The second tracker gives no country: the name alone tells that it is the same organisation.
    rlook: { at: NOW, data: { items: [c(7, { v: 'Zellige Motors' }), c(8, { v: 'Atlas Works', cc: 'US' })] } },
    rpress: { at: NOW, data: { items: [] } },
  });
test('they leave what was collected, and only a fingerprint of the name stays', () => {
  const s = hush(state());
  assert.deepEqual(
    s.rlive.data.months['2026-10'].map((x) => x.v),
    ['Dupont Industrie'],
  );
  assert.deepEqual(
    s.rlive.data.gone.map((x) => x.cc),
    ['US'],
  );
  assert.deepEqual(s.rpast.data.years[2024], []);
  assert.deepEqual(
    s.rlook.data.items.map((x) => [x.v, x.cc]),
    [['Atlas Works', 'US']],
  );
  assert.doesNotMatch(JSON.stringify(s), /zellige|old mill|atlasworks/i);
  assert.ok(s.quiet.marks.every((m) => /^[\da-f]{16}$/.test(m)));
  // Read again later, when the list with the country no longer holds the line.
  const later = hush({ quiet: s.quiet, rlook: { at: NOW, data: { items: [c(9, { v: 'Zellige Motors' })] } } });
  assert.deepEqual(later.rlook.data.items, []);
  assert.deepEqual(hush(s), s);
});
test('an article that tells of an attack there, or that names one of them, is left out', () => {
  const { marks } = hush(state()).quiet;
  assert.ok(told({ title: 'Une entreprise visée', cc: 'DZ', cat: ['ransomware'] }));
  assert.ok(told({ title: 'Qilin claims Zellige Motors', cc: null, cat: ['ransomware'] }, marks));
  assert.ok(!told({ title: 'New law on personal data', cc: 'DZ', cat: ['law'] }, marks));
  assert.ok(!told({ title: 'Qilin claims a hospital', cc: 'FR', cat: ['ransomware'] }, marks));
});
test('no public file names them, and no figure counts them', () => {
  const { files } = build(state(), { now: NOW, bin: Buffer.from(ip4, 'base64') });
  const all = JSON.stringify(files);
  assert.doesNotMatch(all, /zellige|old mill|atlasworks/i);
  assert.match(all, /Dupont Industrie/);
  assert.equal(files['summary.json'].countries.DZ?.rw365, undefined);
  assert.equal(files['dz.json'].claims.length + files['dz.json'].past.length, 0);
});
test('when the list and the domain disagree about the country, the line stays quiet unless it was checked', () => {
  assert.equal(settle('DZ', 'example.cl'), 'DZ');
  assert.equal(settle('DZ', 'dgcement.com'), 'PK');
  assert.equal(settle('US', 'example.fr'), 'FR');
  assert.equal(settle('US', null), 'US');
  const s = hush({
    rlive: { at: NOW, data: { months: { '2026-10': [c(1, { v: 'Gizmo', cc: 'DZ', d: 'gizmo.cl' })] } } },
  });
  assert.deepEqual(s.rlive.data.months['2026-10'], []);
});
test('a text that names one of them goes, a text about a group of this country stays', () => {
  assert.equal(mute('X claimed a data leak from Algeria’s ministry of things.'), '');
  assert.equal(mute('X broke into an Algerian private bank.'), '');
  for (const t of ['X is an Algerian hacker group.', 'X targets Egypt, Libya, Algeria and Morocco.', '', undefined])
    assert.equal(mute(t), t);
});
test('the list of groups keeps its shape', () => {
  const s = hush({
    misp: {
      at: NOW,
      data: [
        { name: 'A', what: 'X robbed Algeria’s bank.', refs: ['https://a.com/algerias-bank', 'https://b.com/x'] },
        { name: 'B', what: 'Y.' },
      ],
    },
  });
  assert.deepEqual(s.misp.data, [
    { name: 'A', what: '', refs: ['https://b.com/x'] },
    { name: 'B', what: 'Y.' },
  ]);
});
test('a site of this country found in a list of traps is not named', () => {
  const s = hush({
    phishdom: {
      at: NOW,
      data: { list: 'a.com\nmail.shop.dz\nshop.dz\nx.dz.evil.net', added: { 'shop.dz': 1, 'a.com': 2 } },
    },
  });
  assert.equal(s.phishdom.data.list, 'a.com\nx.dz.evil.net');
  assert.deepEqual(s.phishdom.data.added, { 'a.com': 2 });
});
test('no operator, no brand and no address of a company of this country is written in the tables of the site', () => {
  for (const [name, , , own] of BRANDS) {
    assert.doesNotMatch(name, /alg[eé]ri|djezzy|mobilis/i);
    assert.ok(!own.some((d) => d.endsWith('.dz')), name);
  }
  assert.ok(!refused.some((x) => /\.dz|alg[eé]ri/i.test(`${x.name} ${x.home}`)));
});
