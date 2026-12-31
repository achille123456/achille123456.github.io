import assert from 'node:assert/strict';
import test from 'node:test';
import { claim, front, look, paris, post, withdrawn } from '../pipeline/connectors/crime.mjs';
import { spoken } from '../pipeline/connectors/crime.mjs';
import { atom, gather, key, leaks, LEVELS, nature, NATURES, severity, STATUS, volume } from '../pipeline/leaks.mjs';
import { LEVELS as L2, NATURE, STATE } from '../src/lib/leaks.ts';

const NOW = Date.parse('2026-12-28T12:00:00Z'),
  DAY = 864e5,
  ago = (d) => new Date(NOW - d * DAY).toISOString();
const raw = (o = {}) => ({
  victim: 'Acme Hospital',
  group: 'qilin',
  discovered: '2026-12-27 10:00:00',
  attackdate: '2026-12-26 10:00:00',
  country: 'FR',
  activity: 'Healthcare',
  domain: 'acme-hospital.example',
  description: 'We stole 1.5 TB of data: patients files, passports and passwords.',
  url: 'https://www.ransomware.live/id/abc',
  ...o,
});
const line = (o = {}) => ({
  id: 'rw-1',
  g: 'qilin',
  pub: ago(1),
  at: null,
  cc: 'FR',
  sector: 'Healthcare',
  url: 'https://www.ransomware.live/id/abc',
  press: null,
  v: 'Acme Hospital',
  d: 'acme.example',
  k: 'k1',
  z: null,
  n: [],
  ...o,
});
const go = (o = {}) => leaks({ now: NOW, rlive: [line()], rlook: [], press: [], spoken, read: {}, ...o });
const row = (r, i = 0) => r.main.rows[i];

test('the page and the collection use the same words in the same order', () => {
  assert.deepEqual([...STATE], STATUS);
  assert.deepEqual([...L2], LEVELS);
  assert.deepEqual([...NATURE], NATURES);
});
test('volume: the largest figure, in capitals only', () => {
  assert.equal(volume('about 1.5 TB of data'), 1.5e12);
  assert.equal(volume('300GB'), 3e11);
  assert.equal(volume('1,500 GB'), 1.5e12);
  assert.equal(volume('1,5 TB'), 1.5e12);
  assert.equal(volume('20 GB of mail, 80 GB in all'), 8e10);
  for (const s of ['from 27 to 30 people', '12 to', 'founded in 1998', '9999999 PB', '', null, undefined, {}])
    assert.equal(volume(s), null);
});
test('kinds of data are read in sentences about data, not in the presentation of the company', () => {
  assert.deepEqual(nature('A hospital that cares for patients in three cities.'), []);
  const n = nature('We have files with patients records and passports.').map((i) => NATURES[i]);
  assert.ok(n.includes('health') && n.includes('identity'));
});
test('hostile text gives neither markup, address nor endless work', () => {
  const t0 = performance.now();
  nature('data '.repeat(1e5));
  volume('9'.repeat(1e5));
  volume('1,111'.repeat(2e4));
  key('a.'.repeat(5e4));
  assert.ok(performance.now() - t0 < 500);
  const c = claim(raw({ victim: '<img src=x onerror=alert(1)>', url: 'javascript:alert(1)' }), NOW);
  assert.ok(!c || !/[<>]/.test(JSON.stringify(c)));
  assert.ok(!c || !c.url);
});
test('nothing of the text of a claim, no criminal address, no sample goes further', () => {
  const bad = {
      description: 'We stole 2 TB of data. Password of the boss: hunter2. http://abcdefghijklmnop.onion/leak',
      magnet: 'magnet:?xt=urn:btih:0000',
      screenshot: 'https://images.example/shot.png',
      link: 'http://abcdefghijklmnop.onion/x',
    },
    s = JSON.stringify([
      claim(raw(bad), NOW),
      post({ post_title: 'Acme', group_name: 'qilin', discovered: '2026-12-27 10:00:00', ...bad }, NOW),
    ]);
  assert.doesNotMatch(s, /hunter2|onion|magnet|shot\.png|We stole/);
  assert.equal(claim(raw({ victim: 'abcdefghijklmnop.onion' }), NOW), null);
  assert.equal(post({ post_title: 'x.onion', group_name: 'a', discovered: '2026-12-27 10:00:00' }, NOW), null);
});
test('the clock of the second tracker is put back to universal time, summer and winter', () => {
  assert.equal(paris('2026-12-30 23:15:00.123'), '2026-12-30T22:15:00.000Z');
  assert.equal(paris('2026-07-01 02:00:00'), '2026-07-01T00:00:00.000Z');
  assert.equal(paris('yesterday'), null);
});
test('the second tracker: first visit, daily visit, then only the latest posts', async () => {
  const asked = [],
    get = async (u) => (
      asked.push(u.split('/api/')[1]),
      [{ post_title: 'Acme', group_name: 'qilin', discovered: '2026-12-27 10:00:00', description: '' }]
    );
  const one = await look.run({ get, now: NOW, state: {} });
  const two = await look.run({ get, now: NOW + 36e5, state: { rlook: one } });
  await look.run({ get, now: NOW + 2 * DAY, state: { rlook: two } });
  assert.deepEqual(asked, ['last/70', 'recent/100', 'last/7']);
  assert.equal(two.n, 1);
  await assert.rejects(look.run({ get: async () => ({ error: 1 }), now: NOW, state: {} }));
});
test('two trackers, one claim; two groups, two claims that know each other', () => {
  const b = { ...line({ id: 'rk-1', v: 'ACME Hospital, Inc.', d: null, pub: ago(1.2) }) };
  assert.equal(gather([line()], [b]).length, 1);
  assert.equal(gather([line()], [{ ...b, pub: ago(80) }]).length, 2);
  const r = go({ rlook: [{ ...b, g: 'akira' }] });
  assert.equal(r.main.d30.n, 2);
  assert.equal(row(r)[21].length, 1);
  assert.equal(row(go({ rlook: [b] }))[16].length, 2);
  assert.deepEqual(row(go({ rlook: [b] }))[15], ['criminals', 'two']);
});
test('a claim stays a claim until someone else speaks', () => {
  const p = (o) => ({ k: 'k1', at: ago(0.5), url: 'https://news.example/a', title: 'Acme Hospital hit', ...o });
  const st = (press, l) => row(go({ press, ...(l ? { rlive: [l] } : {}) }))[11];
  assert.equal(st([]), 0);
  assert.equal(st([p()]), 1);
  assert.equal(st([p({ url: 'https://acme.example/news/incident' })]), 2);
  assert.equal(st([p({ title: 'Acme Hospital denies any breach' })]), 3);
  // An article of last year speaks of something else.
  assert.equal(st([p({ at: ago(300) })]), 0);
  // The front page of its website says nothing, nor does a notice without a date.
  assert.equal(st([], line({ press: 'https://acme.example/' })), 1);
  assert.equal(st([], line({ press: 'https://www.sec.gov/Archives/x' })), 1);
  assert.ok(front('https://acme.example/') && !front('https://acme.example/?p=12') && !front('https://acme.example/x'));
});
test('claims and confirmed incidents are counted apart', () => {
  const r = go({
    rlive: [line(), line({ id: 'rw-2', v: 'Other', d: 'other.example', k: 'k2' })],
    press: [{ k: 'k2', at: ago(1), url: 'https://other.example/notice', title: 'Notice' }],
  });
  assert.deepEqual(r.main.d30.st, [1, 0, 1, 0, 0]);
  assert.equal(r.main.d30.n, 2);
});
test('no date of detection is invented for what was already there', () => {
  const a = go();
  assert.equal(row(a)[8], null);
  const b = go({ book: a.book, rlive: [line(), line({ id: 'rw-2', v: 'New one', d: null, k: null, pub: ago(0.1) })] });
  assert.equal(b.main.rows.find((x) => x[0] === 'rw-1')[8], null);
  assert.equal(b.main.rows.find((x) => x[0] === 'rw-2')[8], ago(0));
  assert.equal(b.main.since, a.main.since);
});
test('each change of status is dated and kept', () => {
  const press = [{ k: 'k1', at: ago(0.5), url: 'https://acme.example/news/x', title: 'Notice' }],
    a = go(),
    b = go({ book: a.book, press }),
    c = go({ book: b.book, press, now: NOW + DAY });
  assert.deepEqual(row(b)[19], [[ago(0), 0, 2]]);
  assert.deepEqual(row(c)[19], [[ago(0), 0, 2]]);
  assert.ok(b.main.alerts.some((x) => x[0].includes('confirmed')));
});
test('what a source takes down loses its name; a list cut short concludes nothing', () => {
  const l = Array.from({ length: 200 }, (_, i) =>
    line({ id: `rw-${i}`, v: `Firm ${i}`, d: null, k: null, pub: ago(3) }),
  );
  const g = withdrawn(l, l.slice(1), NOW);
  assert.equal(g.length, 1);
  assert.doesNotMatch(JSON.stringify(g), /Firm/);
  assert.deepEqual(withdrawn(l, l.slice(100), NOW), []);
  const r = go({ rlive: l.slice(1), gone: g }),
    x = r.main.rows.find((q) => q[0] === 'rw-0');
  assert.equal(x[11], 4);
  assert.equal(x[2], null);
  assert.equal(r.main.d30.n, 199);
});
test('severity follows written rules', () => {
  const sev = (o) => row(go({ rlive: [line(o)] }))[13];
  assert.equal(sev({ sector: null, v: 'Zorg', d: null }), 0);
  assert.equal(sev({ sector: 'Manufacturing' }), 1);
  assert.equal(sev({}), 2);
  // Serious on paper, but only criminals say so: never critical until somebody else speaks.
  assert.equal(sev({ z: 2e12 }), 2);
  assert.equal(severity({ sector: 'Healthcare', z: 2e12, status: 0 })[0], 2);
  assert.equal(severity({ sector: 'Healthcare', z: 2e12, status: 1 })[0], 3);
});
test('the feeds are well-formed whatever the names contain', () => {
  const r = go({ rlive: [line({ v: `A & B <script> "x" ]]>` })] }),
    x = atom({
      rows: r.rows ?? [line({ v: 'A & B <script>' })],
      now: NOW,
      site: 'https://a.example',
      self: 'l.atom',
      title: 'T',
      keep: () => true,
    });
  assert.doesNotMatch(x, /<script/i);
  assert.doesNotMatch(x, /&(?!amp;|lt;|gt;|quot;|#)/);
});
test('one post read twice counts once: other alphabets, parts, masked names; two organisations stay two', () => {
  const a = (o) => line(o),
    b = (o) => ({ ...line(o), id: 'rk-00000000000001', url: undefined, k: null, ...o });
  assert.notEqual(key('굿닥'), '');
  assert.notEqual(key('굿닥'), key('신영'));
  assert.equal(key('ACME Ltd - part 2'), key('acme'));
  assert.equal(key('Comcast - Sample'), key('Comcast'));
  const t = '2026-12-20T10:00:00.000Z',
    t2 = '2026-12-20T13:00:00.000Z',
    far = '2026-12-23T13:00:00.000Z';
  assert.equal(gather([a({ v: '굿닥', d: null, pub: t })], [b({ v: '굿닥', d: null, pub: t2 })]).length, 1);
  assert.equal(gather([a({ v: 'Acme', pub: t })], [b({ v: null, d: null, pub: t2 })]).length, 1, 'masked, same hours');
  assert.equal(gather([a({ v: 'Acme', pub: t })], [b({ v: null, d: null, pub: far })]).length, 2, 'masked, days later');
  assert.equal(
    gather([a({ v: 'Acme SA', d: 'acme.com', pub: t }), a({ id: 'rw-2', v: 'Acme Chile', d: 'acme.cl', pub: t2 })], [])
      .length,
    2,
  );
});
