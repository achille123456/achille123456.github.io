/** Organisations in Algeria named by criminals or by the press: neither published, nor counted, nor kept. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from '../pipeline/build.mjs';
import ip4 from '../src/data/ip4.mjs';
import { hush, told } from '../pipeline/quiet.mjs';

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
