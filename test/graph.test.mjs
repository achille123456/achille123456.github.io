import assert from 'node:assert/strict';
import test from 'node:test';
import ip4 from '../src/data/ip4.mjs';
import { build } from '../pipeline/build.mjs';
import { HOW, KINDS, RELS, TRUST } from '../pipeline/graph.mjs';
import { NOW } from './helpers.mjs';

const bin = Buffer.from(ip4, 'base64'),
  T = (id, name) => ({ id, name, what: 'x', tac: ['execution'] });
const group = (o = {}) => ({
  id: 'G0001',
  name: 'Quiet Falcon',
  alias: ['TA-900'],
  what: 'A group.',
  mod: '2026-05-01',
  url: 'https://attack.mitre.org/groups/G0001',
  v: ['CVE-2026-1111'],
  t: ['T1001'],
  s: ['S0001'],
  c: ['C0001'],
  ...o,
});
const report = (id, title, ioc, o = {}) => ({
  id,
  title,
  at: '2026-12-20T00:00:00.000Z',
  url: 'https://lab.example/a',
  cve: [],
  ttp: [],
  ioc,
  ...o,
});
const state = () => ({
  attack: {
    at: NOW,
    data: {
      tactics: [{ id: 'execution', name: 'Execution', n: 'TA0002' }],
      tech: [T('T1001', 'Hidden data'), T('T1002', 'Other')],
      soft: [{ id: 'S0001', name: 'NightOwl', alt: [], kind: 'malware', what: 'A backdoor.', os: [], t: ['T1002'] }],
      groups: [group()],
      camps: [
        {
          id: 'C0001',
          name: 'Long Winter',
          what: 'x',
          from: '2026-01',
          to: '2026-03',
          url: 'https://attack.mitre.org/campaigns/C0001',
          v: [],
          g: ['G0001'],
          t: ['T1001'],
          s: ['S0001'],
        },
      ],
    },
  },
  misp: {
    at: NOW,
    data: [
      {
        name: 'Quiet Falcon',
        alias: [],
        what: '',
        from: 'RU',
        conf: null,
        to: ['DZ'],
        type: null,
        sectors: ['Energy'],
        refs: [],
      },
    ],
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
        due: null,
        ransom: false,
        refs: [],
      },
    ],
  },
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
            sector: 'Healthcare',
            url: '',
            press: null,
            v: 'Org 1',
            d: null,
            k: null,
          },
        ],
      },
    },
  },
  talos: {
    at: NOW,
    data: [
      report('talos:1', 'Quiet Falcon drops NightOwl', ['evil-one.example.org', 'a'.repeat(64)], {
        cve: ['CVE-2026-1111'],
        ttp: ['T1002'],
      }),
      report('talos:2', 'Unrelated title', ['b'.repeat(64)]),
    ],
  },
  eset: { at: NOW, data: [report('eset:1', 'Something else', ['a'.repeat(64), '1.2.3.4'], { ttp: ['T1001'] })] },
  c2intel: {
    at: NOW,
    data: {
      items: [
        { v: '45.9.1.2', k: 'ip', tool: 'NightOwl', port: 443 },
        { v: '1.2.3.4', k: 'ip', tool: 'NightOwl', port: 443 },
      ],
      first: { '45.9.1.2': Math.floor(NOW / 36e5), '1.2.3.4': 0 },
    },
  },
});
const make = (s = state()) => {
  const f = build(s, { now: NOW, bin }).files,
    L = f['links.json'],
    say = L.edges.map(([a, b, r, src, d, conf, how, n]) => ({
      a: L.nodes[a].slice(0, 2).join(':'),
      b: L.nodes[b].slice(0, 2).join(':'),
      rel: L.rels[r],
      src: L.srcs[src],
      date: L.dates[d] ?? null,
      conf,
      how: L.how[how],
      n,
    }));
  return { L, say, f, has: (a, rel, b) => say.find((e) => e.a === a && e.rel === rel && e.b === b) };
};
test('correlation: every link carries a known source, a nature and a confidence, and points to things that exist', () => {
  const { L, say } = make();
  assert.ok(say.length > 10);
  for (const [i, e] of say.entries()) {
    const raw = L.edges[i];
    assert.ok(L.nodes[raw[0]] && L.nodes[raw[1]] && raw[0] !== raw[1]);
    assert.ok(RELS.includes(e.rel) && HOW.includes(e.how) && e.src);
    assert.ok(Number.isInteger(e.conf) && e.conf > 0 && e.conf <= 100);
    assert.ok(e.date === null || /^\d{4}-\d\d(-\d\d)?$/.test(e.date), e.date);
  }
  for (const n of L.nodes) assert.ok(KINDS.includes(n[0]));
  assert.equal(new Set(L.nodes.map((n) => `${n[0]}:${n[1]}`)).size, L.nodes.length, 'a thing appears once');
});
test('correlation: what a source writes, what criminals claim and what is matched here are never confused', () => {
  const { has, say } = make();
  assert.deepEqual(
    [has('a:G0001', 'uses', 'm:NightOwl').how, has('a:G0001', 'uses', 'm:NightOwl').date],
    ['doc', '2026-05-01'],
  );
  assert.equal(has('k:C0001', 'attributed', 'a:G0001').date, '2026-03');
  assert.equal(has('a:G0001', 'exploits', 'v:CVE-2026-1111').how, 'doc');
  // A name read in a title is a match, whatever the reputation of the laboratory.
  const named = has('r:talos:1', 'names', 'a:G0001');
  assert.equal(named.how, 'match');
  assert.ok(named.conf <= TRUST.title);
  assert.equal(has('r:talos:1', 'names', 'v:CVE-2026-1111').how, 'doc');
  assert.ok(say.filter((e) => e.rel === 'claims' || e.a.startsWith('g:')).every((e) => e.how === 'claim'));
  // An attribution without a figure is given as weak.
  assert.equal(has('a:G0001', 'origin', 'c:RU').conf, 40);
});
test('correlation: two investigations are tied by a common indicator only, and a server never to a group', () => {
  const { has, say } = make();
  const s = say.filter((e) => e.rel === 'shares');
  assert.equal(s.length, 1);
  assert.deepEqual([s[0].n, s[0].how, s[0].conf], [1, 'match', TRUST.ioc(1)]);
  assert.ok(has('i:45.9.1.2', 'runs', 'm:NightOwl'));
  assert.ok(say.filter((e) => e.a.startsWith('i:') || e.b.startsWith('i:')).every((e) => e.rel === 'runs'));
});
test('a placeholder address is never an indicator', () => {
  const { say, f } = make();
  assert.ok(!say.some((e) => e.a === 'i:1.2.3.4'));
  assert.ok(!JSON.stringify([f['infra.json'], f['ips.json'], f['campaigns.json']]).includes('1.2.3.4'));
});
test('correlation: nothing in, nothing out; same input, same output', () => {
  assert.deepEqual(make({}).L.edges, []);
  assert.deepEqual(make().L, make().L);
});
