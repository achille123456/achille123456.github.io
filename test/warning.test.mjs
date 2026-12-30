import assert from 'node:assert/strict';
import test from 'node:test';
import { atomFeed, jsonFeed, KINDS, reasons, title, VOICE, warnings } from '../pipeline/warning.mjs';
import { NOW } from './helpers.mjs';

const day = (d) => new Date(NOW - d * 864e5).toISOString(),
  claim = (g, d, sector = 'Technology') => ({ g, pub: day(d), sector, url: 'https://a.example/c' }),
  group = (g, l) => ({
    g,
    n: l.length,
    n7: l.filter((c) => c.pub > day(7)).length,
    n30: l.filter((c) => c.pub > day(30)).length,
    first: l.at(-1).pub,
    last: l[0].pub,
    sec: [['Technology', l.length]],
  }),
  go = (o = {}) => {
    const claims = (o.claims ?? []).toSorted((a, b) => (a.pub < b.pub ? 1 : -1)),
      by = Map.groupBy(claims, (c) => c.g);
    return warnings({
      now: NOW,
      events: [],
      vulns: [],
      news: [],
      supply: null,
      labs: new Set(['lab1']),
      ...o,
      claims,
      groups: [...by].map(([g, l]) => group(g, l)),
    });
  },
  old = claim('old', 300);

test('every alert has a severity, a confidence, a date, a source and at least one reason', () => {
  const l = go({
    claims: [
      old,
      ...[1, 2, 3, 4].map((d) => claim('fresh', d)),
      ...Array.from({ length: 12 }, () => claim('old', 2, 'Healthcare')),
    ],
    vulns: [{ c: 'CVE-2026-1', ve: 'Acme', p: 'Acme Box', a: day(2).slice(0, 10), k: 1, pr: 1, s: 9.8, e: 0.4, u: [] }],
    events: [
      {
        id: 'rep-1',
        type: 'report',
        pub: day(3),
        n: 60,
        conf: 88,
        src: 'unit42',
        url: 'https://a.example/1',
        title: 'X',
      },
      { id: 'ot-1', type: 'ot', pub: day(3), cvss: 9.8, conf: 95, src: 'csaf', url: 'https://a.example/2', title: 'Y' },
    ],
    news: [
      {
        id: 'n1',
        at: day(1),
        cat: ['phishing'],
        title: 'New phishing wave',
        src: 'p',
        url: 'https://a.example/3',
        also: [],
        cves: [],
        cc: null,
      },
    ],
  });
  assert.deepEqual([...new Set(l.map((w) => w.k))].sort(), ['flaw', 'ioc', 'phish', 'ransom', 'vital']);
  for (const w of l) {
    assert.ok(KINDS.includes(w.k) && VOICE.includes(w.by), w.id);
    assert.ok(['critical', 'high', 'medium', 'low'].includes(w.sev), w.id);
    assert.ok(w.conf >= 1 && w.conf <= 99, w.id);
    assert.ok(Date.parse(w.at) <= NOW && w.src.length > 0 && w.why.length > 0, w.id);
    assert.ok(title(w) && reasons(w) && !/undefined/.test(title(w) + reasons(w)), w.id);
  }
  assert.equal(new Set(l.map((w) => w.id)).size, l.length);
});
test('a claim stays a claim: low confidence, and never above "high"', () => {
  for (const w of go({ claims: [old, ...Array.from({ length: 40 }, () => claim('fresh', 2, 'Healthcare'))] })) {
    assert.equal(w.by, 'claim');
    assert.ok(w.conf <= 40 && w.sev !== 'critical');
  }
});
test('nothing is called new without an archive to compare with, and quiet days raise nothing', () => {
  assert.deepEqual(go(), []);
  // The archive itself starts ten days ago: every name in it would look new.
  assert.equal(go({ claims: [10, 5, 4, 3].map((d) => claim('a', d)) }).filter((w) => w.t[0] === 'new').length, 0);
  const steady = [old, ...Array.from({ length: 35 }, (_, i) => claim('old', i))];
  assert.deepEqual(go({ claims: steady }), []);
  assert.equal(go({ supply: { days: Array(60).fill('2026-01-01'), byDay: Array(60).fill(30) } }).length, 0);
});
test('flaws of one vendor listed the same day make one alert; old or unproven ones make none', () => {
  const v = (c, o) => ({ c, ve: 'Acme', p: 'Box', a: day(2).slice(0, 10), k: 1, pr: 1, s: 7, e: null, u: [], ...o });
  const l = go({
    vulns: [
      v('CVE-1'),
      v('CVE-2', { s: 9.1 }),
      v('CVE-3', { a: day(40).slice(0, 10) }),
      v('CVE-4', { a: undefined, k: undefined, s: 10 }),
    ],
  });
  assert.equal(l.length, 1);
  assert.deepEqual([l[0].sev, l[0].t[2], l[0].cve.toSorted()], ['critical', 2, ['CVE-1', 'CVE-2']]);
});
test('feeds: valid JSON Feed and Atom, hostile titles come out as text', () => {
  const l = go({
      news: [
        {
          id: 'n"1',
          at: day(1),
          cat: ['phishing'],
          title: 'Phish <script>alert(1)</script> & "x"',
          src: 'p',
          url: 'https://a.example/?a=1&b=2',
          also: [],
          cves: [],
          cc: null,
        },
      ],
    }),
    j = jsonFeed(l, 'https://t.example'),
    x = atomFeed(l, 'https://t.example', NOW);
  assert.equal(j.version, 'https://jsonfeed.org/version/1.1');
  assert.ok(j.items.every((i) => i.id && i.url && i.content_text && Date.parse(i.date_published)));
  assert.doesNotMatch(x, /<script/i);
  assert.doesNotMatch(x, /&(?!#\d+;)/);
});
