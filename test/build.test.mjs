import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import codes from '../src/data/ip-codes.mjs';
import ip4 from '../src/data/ip4.mjs';
import { build, merge, motive } from '../pipeline/build.mjs';
import { networks } from '../pipeline/networks.mjs';
import { reports, week } from '../pipeline/reports.mjs';
import { readFileSync } from 'node:fs';
import { problem } from '../pipeline/schema.mjs';
import { confidence, freshness, risk } from '../pipeline/score.mjs';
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
test('the curves of the figures count the last thirty days, and a day never collected stays empty', () => {
  const { files, counts } = build(state(), { now: NOW, bin, counts: { '2026-12-01': 12 } }),
    { kpi, pulse } = files['summary.json'];
  for (const k of ['days', 'inc', 'claims', 'kev', 'ips']) assert.equal(pulse[k].length, 30, k);
  assert.equal(
    pulse.claims.reduce((a, b) => a + b),
    kpi.claims30,
  );
  assert.equal(pulse.ips.at(-1), kpi.ips);
  assert.ok(pulse.ips.slice(0, -1).every((n) => n === null || n === 12));
  assert.equal(counts[pulse.days.at(-1)], kpi.ips);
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
test('the national domain of a victim corrects the country, even for months read long ago', () => {
  const s = state();
  s.rlive.data.months['2026-10'] = [
    C(7, { pub: '2026-10-09T01:00:00.000Z', cc: 'PT', d: 'office.cl' }),
    C(8, { pub: '2026-10-09T02:00:00.000Z', cc: 'PT', d: 'office.com', v: 'Another one' }),
  ];
  const rows = build(s, { now: NOW, bin, days: {} }).files['victims/2026-10.json'];
  assert.match(JSON.stringify(rows), /office\.cl","CL"/);
  assert.match(JSON.stringify(rows), /office\.com","PT"/);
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
  const { where: w, who } = networks(bin, readFileSync(new URL('../src/data/net.bin.gz', import.meta.url)));
  assert.equal(w('8.8.8.8'), 'US');
  assert.equal(w('193.0.6.139'), 'NL');
  assert.equal(w('41.96.0.1'), 'DZ');
  assert.equal(w('2001:4860:4860::8888'), 'US');
  assert.equal(who('8.8.8.8')[0], 15169);
  // An operator of a quiet country is not named, by its name or by its number.
  assert.equal(who('41.96.0.1'), null);
  assert.equal(who('2606:4700::1')[0], 13335);
  assert.equal(who('192.0.2.1'), null);
  assert.ok(codes.length > 200);
});
test('weeks follow ISO 8601, across years too', () => {
  for (const [d, w] of [
    ['2026-12-30', '2026-W53'],
    ['2027-01-03', '2026-W53'],
    ['2027-01-04', '2027-W01'],
    ['2024-12-30', '2025-W01'],
  ])
    assert.equal(week(Date.parse(`${d}T12:00:00Z`)), w, d);
});
test('reports: an open period is compared with the same length of the one before', () => {
  const claims = [];
  // One claim a day for 200 days, at 06:00.
  for (let i = 0; i < 200; i++)
    claims.push(C(i, { pub: new Date(NOW - i * 864e5 - 6 * 36e5).toISOString(), g: i < 2 ? 'newcomer' : 'qilin' }));
  const l = reports({ now: NOW, claims, press: [], vulns: [], news: [], groups: [], attack: {} }),
    open = l[0],
    full = l[1];
  assert.equal(open.open, 1);
  assert.deepEqual(open.claims, [3, 3]);
  assert.deepEqual(full.claims, [7, 7]);
  assert.deepEqual(open.fresh, ['newcomer']);
  assert.equal(l.find((x) => x.k === '2026-11').claims[0], 30);
});
test('the same story from two papers is one item with two sources', () => {
  const n = (src, title, at, url = `https://${src}.example/${at}`) => ({ src, title, at, url, lang: 'en' }),
    l = merge([
      n('a', 'Slovakia confirms cyberattack on government systems', '2026-12-30T10:00:00Z'),
      n('b', 'Slovakia confirms major cyberattack on government systems', '2026-12-30T12:00:00Z'),
      n('b', 'Slovakia elects a new parliament', '2026-12-30T12:00:00Z', 'https://b.example/x'),
    ]);
  assert.equal(l.length, 2);
  assert.deepEqual(l.find((x) => x.src === 'a').also.length, 1);
});
test('a motive is taken from the source, and says when it was read in the text', () => {
  assert.deepEqual(motive('Espionage', ''), ['espionage']);
  assert.deepEqual(motive(null, 'a financially motivated group'), ['money', 1]);
  assert.equal(motive(null, 'a group'), undefined);
});
test('time windows never overlap in meaning: an hour is inside a day, a day inside a month', () => {
  const w = build(state(), { now: NOW, bin }).files['summary.json'].windows;
  assert.equal(w.h1.all.a, 1);
  assert.equal(w.d1.all.a, 1);
  assert.equal(w.d7.all.a, 2);
  assert.equal(w.d30.all.rwAll, 3);
});
test('risk: one source that checks nothing is never enough, whatever its score', () => {
  const r = (...src) => src.map((x) => ({ src: x }));
  assert.equal(risk([], 0).level, 'none');
  for (const x of ['blocklist', 'dshield', 'ipsum', 'c2intel', 'phishdb', 'tweetfeed', 'otx', 'someone-new'])
    assert.equal(risk(r(x), 99).level, 'check', x);
  assert.equal(risk(r('blocklist', 'blocklist'), 99).level, 'check');
  assert.equal(risk(r('blocklist', 'ipsum'), 90).level, 'medium');
  assert.equal(risk(r('c2intel', 'ipsum'), 80).level, 'high');
  assert.equal(risk(r('talos'), 90).level, 'medium');
  assert.equal(risk(r('talos', 'eset'), 20).level, 'check');
});
test('freshness: an address ages, a file does not, and a missing date is said', () => {
  const at = (d) => new Date(NOW - d * 864e5).toISOString();
  assert.deepEqual(
    [1, 10, 60, 400].map((d) => freshness(at(d), 'ip', NOW)),
    ['fresh', 'recent', 'old', 'past'],
  );
  assert.equal(freshness(at(400), 'sha256', NOW), 'still');
  assert.equal(freshness(null, 'domain', NOW), 'undated');
});
