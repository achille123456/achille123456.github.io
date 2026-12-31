import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blockable,
  readCsaf,
  readEuvd,
  readExploitDb,
  readFamilies,
  readMetasploit,
  readPackage,
  readSsvc,
  warn,
} from '../pipeline/connectors/threat.mjs';
import { spoken } from '../pipeline/connectors/crime.mjs';
import { build } from '../pipeline/build.mjs';
import { versions } from '../pipeline/connectors/gov.mjs';
import { eventPriority, fixedIn, priority, ranges, rank } from '../pipeline/priority.mjs';
import { guess } from '../pipeline/sectors.mjs';
import { stateOf } from '../pipeline/state.mjs';
import { EVIL, NOW } from './helpers.mjs';
import ip4 from '../src/data/ip4.mjs';

const bin = Buffer.from(ip4, 'base64'),
  ago = (min) => new Date(NOW - min * 6e4).toISOString();
const advisory = (o = {}) => ({
  document: {
    title: `Pump ${EVIL}`,
    notes: [
      { category: 'summary', text: 'Advisory Summary An attacker could stop the pump.' },
      { title: 'Critical infrastructure sectors', text: 'Energy, Water and Wastewater' },
      { title: 'Countries/areas deployed', text: 'Worldwide' },
      { text: 'No known public exploitation specifically targeting this vulnerability has been reported.' },
    ],
    tracking: {
      id: 'ICSA-26-351-05',
      initial_release_date: '2026-12-17T07:00:00Z',
      current_release_date: '2026-12-18T07:00:00Z',
    },
    ...o,
  },
  product_tree: {
    branches: [{ category: 'vendor', name: 'Acme', branches: [{ category: 'product_name', name: 'P1' }] }],
  },
  vulnerabilities: [
    {
      cve: 'CVE-2026-1111',
      scores: [{ cvss_v3: { baseScore: 9.8, vectorString: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H' } }],
      remediations: [{ category: 'vendor_fix' }],
    },
  ],
});
test('industrial advisory: vendor, sectors, score and fix are read, markup is not', () => {
  const a = readCsaf(advisory(), NOW);
  assert.deepEqual([a.id, a.vendor, a.cvss, a.fix, a.quiet], ['ICSA-26-351-05', 'Acme', 9.8, true, true]);
  assert.deepEqual(a.sectors, ['Energy', 'Water and Wastewater']);
  assert.deepEqual(a.cves, ['CVE-2026-1111']);
  assert.doesNotMatch(JSON.stringify(a), /<script|<img/);
  assert.equal(readCsaf(advisory({ tracking: { id: '../../x' } }), NOW), null);
  assert.equal(readCsaf(null, NOW), null);
});
test('public exploits: numbers and names only, never a link to one', () => {
  const m = readMetasploit({
    a: { type: 'exploit', fullname: 'exploit/linux/http/x', references: ['CVE-2026-1111', 'URL-https://evil.example'] },
    b: { type: 'post', fullname: 'post/x', references: ['CVE-2026-2222'] },
  });
  assert.deepEqual(m.by, { 'CVE-2026-1111': ['exploit/linux/http/x'] });
  const e = readExploitDb('id,file\n51234,exploits/x.py,"T",2026,,,,,CVE-2026-1111;CVE-2026-3333\nx,CVE-2026-4444');
  assert.deepEqual(e.by, { 'CVE-2026-1111': [51234], 'CVE-2026-3333': [51234] });
});
test('SSVC and EUVD: only their own words are accepted', () => {
  const rec = (exploitation) => ({
    containers: {
      adp: [
        {
          metrics: [
            {
              other: {
                type: 'ssvc',
                content: {
                  timestamp: '2026-12-01T00:00:00Z',
                  options: [{ Exploitation: exploitation }, { Automatable: 'yes' }, { 'Technical Impact': 'total' }],
                },
              },
            },
          ],
        },
      ],
    },
  });
  assert.deepEqual(readSsvc(rec('active')), [2, 1, 1, '2026-12-01']);
  assert.equal(readSsvc(rec(EVIL)), null);
  assert.equal(readSsvc({}), null);
  assert.deepEqual(
    readEuvd(
      [
        { id: 'EUVD-2026-1', aliases: 'CVE-2026-1111\nGHSA-x', exploitedSince: 'Dec 16, 2026, 12:00:00 AM' },
        { id: 'EUVD-2026-2', aliases: 'CVE-2026-2222' },
        { id: EVIL, aliases: 'CVE-2026-3333', exploitedSince: 'Dec 16, 2026, 12:00:00 AM' },
      ],
      NOW,
    ),
    { 'CVE-2026-1111': ['EUVD-2026-1', '2026-12-16'] },
  );
});
test('malware families: merged by name, without the addresses of criminal sites', () => {
  const l = readFamilies([
    [
      'ransomware',
      'ransomware',
      {
        values: [
          { value: 'Foo Locker', meta: { links: ['http://abcdefghijklmnop.onion/'], refs: ['https://a.example/r'] } },
          { value: 'abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrstuvwx' },
        ],
      },
    ],
    ['malpedia', '', { values: [{ value: 'FooLocker', description: 'A ransomware seen in 2026.', meta: {} }] }],
  ]);
  assert.equal(l.length, 1);
  assert.equal(l[0].k, 'ransomware');
  assert.equal(l[0].w, 'A ransomware seen in 2026.');
  assert.doesNotMatch(JSON.stringify(l), /onion/);
});
test('malicious packages: odd names and withdrawn notices are dropped', () => {
  const p = (o, name = 'bad-pkg') => ({
    id: 'MAL-2026-12',
    published: '2026-12-29T00:00:00Z',
    modified: '2026-12-29T00:00:00Z',
    affected: [{ package: { ecosystem: 'npm', name }, versions: ['1.0.0'] }],
    ...o,
  });
  assert.equal(readPackage(p(), NOW).name, 'bad-pkg');
  assert.equal(readPackage(p({ withdrawn: '2026-12-29T00:00:00Z' }), NOW), null);
  assert.equal(readPackage(p({}, EVIL), NOW), null);
  assert.equal(readPackage(p({ id: 'GHSA-1' }), NOW), null);
});
test('an incident is confirmed only by the organisation or by a notice filed with an authority', () => {
  assert.equal(spoken('https://www.acme.com/news/incident', 'acme.com'), 'site');
  assert.equal(spoken('https://www.sec.gov/Archives/x', 'acme.com'), 'filed');
  assert.equal(spoken('https://news.example/acme.com', 'acme.com'), undefined);
  assert.equal(spoken('https://notacme.com/', 'acme.com'), undefined);
});
test('priority never rests on the CVSS score alone, and always says why', () => {
  const p = (v) => priority(v, NOW);
  assert.deepEqual(p({ s: 10, e: 0.01 }), [3, ['cvss9']]);
  assert.equal(p({ s: 5, k: 1, a: '2026-12-20', e: 0.02 })[0], 1);
  assert.equal(p({ s: 9.8, k: 1, a: '2022-01-01', e: 0.02 })[0], 2);
  assert.equal(p({ s: 7, x: { m: ['m'] }, e: 0.2 })[0], 2);
  assert.deepEqual(p({ s: 7, e: 0.01 }), [4, []]);
  assert.ok(p({ s: 5, k: 1, a: '2026-12-20' })[1].includes('kev'));
  // A claim is news about somebody else: it is grave, it is not a task for the reader.
  assert.equal(eventPriority({ type: 'ransom', sev: 'high' }), 4);
});
test('a source turns late, then stale, then down: nothing keeps it green', () => {
  const s = (min, o = {}) => stateOf({ status: 'ok', ok: ago(min), every: 60, runs: '1111', ...o }, NOW);
  assert.equal(s(10), 'on');
  assert.equal(s(10, { err: 'timeout' }), 'link');
  assert.equal(s(200), 'late');
  assert.equal(s(3000), 'stale');
  assert.equal(s(10, { err: 'x', runs: '100000' }), 'down');
  assert.equal(stateOf({ status: 'error', ok: null }, NOW), 'down');
  assert.equal(stateOf({ status: 'off' }, NOW), 'key');
  assert.equal(stateOf({ status: 'refused', api: 1 }, NOW), 'key');
  assert.equal(stateOf({ status: 'refused' }, NOW), 'out');
});
test('a sector read in a name is only given when the name is clear', () => {
  assert.equal(guess('Bothwell Regional Health Center'), 'Healthcare');
  assert.equal(guess('Banque de Tunisie'), 'Financial Services');
  assert.equal(guess('Acme'), null);
  assert.equal(guess(null), null);
});
test('industrial, supply chain, regional and search files follow from the sources alone', () => {
  const a = { ...readCsaf(advisory(), NOW), v: '1' };
  const s = {
    csaf: { at: NOW, data: { list: { x: a }, by: {} } },
    osv: {
      at: NOW,
      data: [{ id: 'MAL-2026-12', name: 'bad-pkg', eco: 'npm', at: ago(600), mod: ago(600), ver: 1, v: [], by: [] }],
    },
    news: undefined,
    rlive: {
      at: NOW,
      data: {
        months: {
          '2026-12': [
            {
              id: 'rw-00000000000001',
              g: 'qilin',
              pub: '2026-12-29T10:00:00.000Z',
              at: '2026-12-28T00:00:00.000Z',
              cc: 'DZ',
              sector: 'Manufacturing',
              url: 'https://www.ransomware.live/id/x',
              press: null,
              v: 'Org',
              d: null,
              k: null,
            },
          ],
        },
      },
    },
  };
  const { files: f, stats } = build(s, { now: NOW, bin });
  assert.equal(stats.dropped, 0);
  assert.equal(f['ot.json'].adv.length, 1);
  assert.equal(f['ot.json'].claims30, 1);
  assert.equal(f['supply.json'].pk.length, 1);
  assert.equal(f['africa.json'].claims.length, 1);
  assert.deepEqual(f['africa.json'].table[0].slice(0, 2), ['DZ', 1]);
  assert.ok(f['find.json'].rows.some((r) => r[0] === 'g' && r[1] === 'qilin'));
  const types = f['events.json'].events.map((e) => [e.type, e.status]);
  assert.deepEqual(types.sort(), [
    ['ot', 'official'],
    ['pkg', 'reported'],
    ['ransom', 'claimed'],
  ]);
  for (const e of f['events.json'].events) assert.ok(e.pri >= 1 && e.pri <= 4);
  const none = build({}, { now: NOW, bin }).files;
  assert.deepEqual(
    [none['ot.json'].adv.length, none['supply.json'].pk.length, none['find.json'].rows.length],
    [0, 0, 0],
  );
});

test('a harmless address quoted by a report never becomes an indicator', async () => {
  const lists = await warn.run({
    get: async (u) => ({
      list: u.includes('dns-v4')
        ? Array.from({ length: 1200 }, (_, i) => `9.${i >> 8}.${i & 255}.9`)
        : u.includes('whats-my-ip')
          ? ['.ipecho.net', EVIL]
          : [],
    }),
  });
  assert.deepEqual(lists.data.name, ['ipecho.net']);
  const ioc = ['8.8.8.8', '9.0.7.9', 'ipecho.net', '45.155.205.233', 'bad-thing.example-evil.top'],
    out = build(
      {
        warn: { at: ago(5), data: lists.data },
        unit42: {
          at: ago(5),
          data: [{ id: 'unit42:x', title: 'X', at: ago(60), url: 'https://unit42.example/x', ttp: [], ioc }],
        },
      },
      { now: NOW, bin, days: {} },
    ),
    kept = Object.values(out.ioc).flatMap((f) => Object.values(f));
  assert.equal(kept.length, 2);
  await assert.rejects(warn.run({ get: async () => ({ list: [] }) }), /truncated/);
});
test('score of a flaw: unknown answers are left out, proven use weighs most, the reader can change it', () => {
  const bare = rank({ s: 9.8, e: null });
  assert.equal(bare.known, 50);
  assert.equal(bare.score, 20, 'a high CVSS alone does not make a high score');
  const used = { s: 7.5, e: 0.6, k: 1 };
  assert.ok(rank(used).score > rank({ s: 10, e: 0.6 }).score);
  assert.ok(rank({ ...used, r: 1 }).score > rank(used).score);
  const near = rank(used, { open: 'internet', asset: 'vital' }),
    far = rank(used, { open: 'apart', asset: 'minor' });
  assert.equal(near.known, 100);
  assert.ok(near.score > rank(used).score && far.score < rank(used).score);
  // Anything else in the browser's memory counts as no answer.
  assert.deepEqual(rank(used, { open: 'constructor', asset: '__proto__' }), rank(used));
  assert.ok(near.score <= 100);
});
test('first version not affected: only read from an open limit, never guessed', () => {
  assert.deepEqual(fixedIn(['11.0 → < 11.4', '< 7.2', '≤ 3.3.5', '14.1', '< 7.2']), ['11.4', '7.2']);
  assert.deepEqual(fixedIn(undefined), []);
});

test('versions: a range is never lent to another product of the same record', () => {
  const m = (of, o) => ({ vulnerable: true, criteria: `cpe:2.3:a:x:${of}:${o.v ?? '*'}:*:*:*:*:*:*:*`, ...o }),
    rec = (...l) => ({ configurations: [{ nodes: [{ cpeMatch: l }] }] });
  // One product: nothing to tell apart.
  assert.deepEqual(versions(rec(m('micollab', { versionEndExcluding: '9.8' }), m('micollab', { v: '10.0' }))), [
    '< 9.8',
    '10.0',
  ]);
  const v = versions(
    rec(
      m('openssl', { versionStartIncluding: '1.0.1', versionEndExcluding: '1.0.1g' }),
      m('filezilla_server', { versionEndExcluding: '0.9.44' }),
      m('splunk\\:x', { v: '6.0' }),
    ),
  );
  assert.deepEqual(v, ['openssl : 1.0.1 → < 1.0.1g', 'filezilla server : < 0.9.44', 'splunk:x : 6.0']);
  const own = ranges(v, 'OpenSSL', 'OpenSSL');
  assert.deepEqual(own, ['1.0.1 → < 1.0.1g', 'filezilla server : < 0.9.44', 'splunk:x : 6.0']);
  assert.deepEqual(fixedIn(own), ['1.0.1g']);
  assert.deepEqual(ranges(['log4j : < 2.15.0', 'vcenter server : 7.0'], 'Apache', 'Log4j2'), [
    '< 2.15.0',
    'vcenter server : 7.0',
  ]);
  assert.deepEqual(
    ranges(['adaptive security appliance software : < 9.16'], 'Cisco', 'Adaptive Security Appliance (ASA)'),
    ['< 9.16'],
  );
  assert.deepEqual(ranges(undefined, 'a', 'b'), []);
});

test('a shared service, a file or a line of code is never handed over as an indicator', () => {
  for (const v of [
    'render.com',
    'pages.dev',
    'nodejs.org',
    'cmd.exe',
    'data.zip',
    'process.env',
    'setup.py',
    'server.host',
  ])
    assert.equal(blockable(v), false, v);
  for (const v of ['trap.pages.dev', 'gofile.io/d/abc', 'evil.example', 'evil.com.py', '45.9.148.1', 'a'.repeat(64)])
    assert.equal(blockable(v), true, v);
});
