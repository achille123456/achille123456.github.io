import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import codes from '../src/data/ip-codes.mjs';
import ip4 from '../src/data/ip4.mjs';
import { build, locator } from '../pipeline/build.mjs';
import { problem } from '../pipeline/schema.mjs';
import { confidence } from '../pipeline/score.mjs';
import { NOW } from './helpers.mjs';

const bin = Buffer.from(ip4, 'base64'),
  H = Math.floor(NOW / 36e5),
  at = new Date(NOW).toISOString();
const C = (n, o = {}) => ({
  id: `rw-${String(n).padStart(14, '0')}`,
  g: 'qilin',
  pub: '2026-12-29T10:00:00.000Z',
  at: '2026-12-28T00:00:00.000Z',
  cc: 'FR',
  sector: 'Healthcare',
  url: 'https://www.ransomware.live/id/x',
  press: null,
  v: `Org ${n}`,
  d: null,
  k: null,
  ...o,
});
const state = () => ({
  rlive: {
    at: NOW,
    data: { months: { '2026-12': [C(1, { k: 'abc' }), C(2, { cc: null, v: null }), C(3, { cc: 'US' })] } },
  },
  rpress: {
    at: NOW,
    data: {
      items: [
        {
          id: 'in-00000000000001',
          title: 'Org 1 hit',
          victim: 'Org 1',
          cc: 'FR',
          at: '2026-12-27T00:00:00.000Z',
          pub: '2026-12-28T00:00:00.000Z',
          url: 'https://news.example/a',
          via: 'https://www.ransomware.live/',
          g: null,
          k: 'abc',
        },
      ],
    },
  },
  kev: {
    at: NOW,
    data: [
      {
        cve: 'CVE-2026-1111',
        vendor: 'V',
        product: 'P',
        name: 'N',
        what: 'W',
        added: '2026-12-29',
        due: '2027-01-10',
        ransom: true,
        refs: [],
      },
    ],
  },
  blocklist: { at: NOW, data: { '45.9.1.2': [1, H - 2, H], '45.9.1.3': [2, H - 100, H - 60] } },
  c2intel: {
    at: NOW,
    data: { items: [{ v: '45.9.1.2', k: 'ip', tool: 'Sliver', port: 443 }], first: { '45.9.1.2': H } },
  },
  ipsum: { at: NOW, data: { at, ips: { '45.9.1.2': 5, '45.9.1.4': 3 } } },
  misp: {
    at: NOW,
    data: [
      { name: 'A', alias: [], what: '', from: 'RU', conf: 50, to: ['FR', 'RU'], type: null, sectors: [], refs: [] },
    ],
  },
});
test('claims, press reports and official facts are never added together', () => {
  const { files, stats } = build(state(), { now: NOW, bin }),
    k = files['summary.json'].kpi;
  assert.deepEqual([k.claims30, k.incidents30, k.kev30], [3, 1, 1]);
  assert.equal(stats.dropped, 0);
  const by = Object.fromEntries(
    ['ransom', 'incident', 'kev'].map((x) => [x, files['events.json'].events.find((e) => e.type === x)]),
  );
  assert.deepEqual([by.ransom.status, by.incident.status, by.kev.status], ['claimed', 'reported', 'official']);
});
test('a claim that the press covered gains confidence and links to the article', () => {
  const e = build(state(), { now: NOW, bin }).files['events.json'].events,
    [a, b] = ['1', '3'].map((n) => e.find((x) => x.who === `Org ${n}`));
  assert.ok(a.conf > b.conf);
  assert.equal(a.press, 'https://news.example/a');
  assert.equal(a.status, 'claimed');
});
test('the list of victims keeps everyone, and says when a name is withheld', () => {
  const v = build(state(), { now: NOW, bin }).files['victims/2026-12.json'].rows;
  assert.equal(v.length, 3);
  assert.deepEqual(v.map((r) => r[4]).sort(), ['Org 1', 'Org 3', null].sort());
});
test('no arc without two published ends, none from a country to itself', () => {
  const f = build(state(), { now: NOW, bin }).files['summary.json'].flows;
  assert.deepEqual(
    f.apt.map((x) => x.slice(0, 3)),
    [['RU', 'FR', 1]],
  );
  assert.equal(f.web, null);
  assert.equal(f.ddos, null);
});
test('malicious addresses: one line each, sources merged, 24 h really means 24 h', () => {
  const { files } = build(state(), { now: NOW, bin }),
    l = files['ips.json'].rows,
    a = l.find((x) => x[0] === '45.9.1.2');
  assert.equal(l.length, 4 - 1);
  assert.equal(a[2], 1 | 4 | 16);
  assert.match(a[3], /ssh/);
  assert.match(a[3], /Sliver/);
  assert.ok(a[6] > l.find((x) => x[0] === '45.9.1.4')[6]);
  assert.equal(files['summary.json'].kpi.obs24, 1);
});
test('an indicator is found by its fingerprint and by nothing else', () => {
  const { ioc, seen } = build(state(), { now: NOW, bin }),
    k = createHash('sha256').update('45.9.1.2').digest('hex');
  const r = [
    ...(ioc[parseInt(k.slice(0, 2), 16)][k.slice(2, 14)] ?? []),
    ...(seen[parseInt(k.slice(0, 2), 16)][k.slice(2, 14)] ?? []),
  ];
  assert.deepEqual(r.map((x) => x[0]).sort(), ['blocklist', 'c2intel', 'ipsum']);
  assert.doesNotMatch(JSON.stringify([ioc, seen]), /45\.9\.1/);
});
test('same input, same output; and an empty world still builds', () => {
  assert.deepEqual(build(state(), { now: NOW, bin }), build(state(), { now: NOW, bin }));
  assert.equal(build({}, { now: NOW, bin }).files['events.json'].events.length, 0);
});
test('ten times the real volume builds in seconds', () => {
  const s = state();
  s.rlive.data.months['2026-12'] = Array.from({ length: 60000 }, (_, i) => C(i + 10));
  s.ipsum.data.ips = Object.fromEntries(
    Array.from({ length: 150000 }, (_, i) => [`45.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`, 3]),
  );
  const t = performance.now();
  build(s, { now: NOW, bin });
  assert.ok(performance.now() - t < 20000);
});
test('the schema refuses whatever breaks the contract', () => {
  const e = build(state(), { now: NOW, bin }).files['events.json'].events[0];
  assert.equal(problem(e), '');
  for (const x of [
    { id: '../x' },
    { type: 'nuclear' },
    { cc: 'XX' },
    { url: 'javascript:alert(1)' },
    { conf: 101 },
    { status: 'true' },
    { title: '<b>' },
    { at: 'x' },
  ])
    assert.notEqual(problem({ ...e, ...x }), '', JSON.stringify(x));
});
test('confidence: more sources raise it, age lowers it, a file does not age', () => {
  const one = confidence([{ src: 'blocklist', last: at }], 'ip', NOW),
    old = confidence([{ src: 'blocklist', last: '2026-12-02T12:00:00Z' }], 'ip', NOW),
    two = confidence(
      [
        { src: 'blocklist', last: at },
        { src: 'phishdb', last: at },
      ],
      'ip',
      NOW,
    );
  assert.ok(two > one && one > old && two <= 99);
  assert.equal(confidence([{ src: 'talos', last: '2020-01-01' }], 'sha256', NOW), 90);
  assert.equal(confidence([], 'ip', NOW), 0);
});
test('an address is placed in its country of registration', () => {
  const w = locator(bin);
  assert.equal(w('8.8.8.8'), 'US');
  assert.equal(w('193.0.6.139'), 'NL');
  assert.ok(codes.length > 200);
});
