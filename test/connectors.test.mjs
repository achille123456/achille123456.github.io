import assert from 'node:assert/strict';
import test from 'node:test';
import { claim, host, organisation, report } from '../pipeline/connectors/crime.mjs';
import { CONNECTORS, REFUSED } from '../pipeline/connectors/index.mjs';
import { blocklist, feodo, radar, tweetfeed } from '../pipeline/connectors/network.mjs';
import { PRESS, subjects } from '../pipeline/connectors/press.mjs';
import { threatfox, otx } from '../pipeline/connectors/ready.mjs';
import { door } from '../pipeline/net.mjs';
import { collect, off, report as health, safeError } from '../pipeline/run.mjs';
import { EVIL, fake, NOW, quick } from './helpers.mjs';

const V = {
  victim: 'Acme Industries',
  domain: 'www.acme.com',
  group: 'Qilin',
  country: 'FR',
  activity: 'Manufacturing',
  discovered: '2026-12-29 10:00:00',
  attackdate: '2026-12-28 00:00:00',
  url: 'https://www.ransomware.live/id/x',
  description: 'threat text',
  claim_url: 'http://x.onion/',
  screenshot: 'https://x/s.png',
};
test('a claim names the organisation and drops what criminals wrote', () => {
  const c = claim(V, NOW);
  assert.deepEqual([c.v, c.d, c.g, c.cc, c.sector], ['Acme Industries', 'acme.com', 'qilin', 'FR', 'Manufacturing']);
  assert.doesNotMatch(JSON.stringify(c), /onion|threat text|s\.png/);
  assert.equal(claim({ ...V, discovered: 'never' }, NOW), null);
  assert.equal(claim({ ...V, victim: 'Become Affiliate', domain: `${'a'.repeat(56)}.onion` }, NOW), null);
});
test('masked names and possible private persons are not shown', () => {
  for (const v of [
    { victim: 'S___ L__' },
    { victim: 'Company #11 **b*' },
    { victim: 'RJ-007 Redacted' },
    { victim: 'Company #435' },
    { victim: 'Unknown - France' },
    { victim: '[Suspended] #2036' },
    { victim: 'John Smith' },
    { victim: '' },
  ])
    assert.equal(organisation(v), null, v.victim);
  assert.equal(organisation({ victim: 'John Smith', activity: 'Construction' }), 'John Smith');
  assert.equal(organisation({ victim: 'Sanofi' }), 'Sanofi');
  assert.equal(host('https://www.A.com/x'), 'a.com');
  assert.equal(host(EVIL), null);
});
test('hostile text in a claim or an article comes out harmless', () => {
  for (const x of [
    claim({ ...V, victim: EVIL + 'Acme', group: EVIL + 'g', activity: EVIL }, NOW),
    report(
      {
        title: EVIL + 'T',
        victim: EVIL + 'A',
        url: 'https://a.com/',
        link: 'https://www.ransomware.live/',
        date: '2026-12-20',
        added: '2026-12-21',
        country: 'FR',
      },
      NOW,
    ),
  ])
    assert.doesNotMatch(JSON.stringify(x), /[<>\u202e]/);
});
test('research scanners are not attackers, private addresses are ignored', async () => {
  const r = await blocklist.run({
    get: door(blocklist.hosts, {
      fetch: fake({ 'https://api.blocklist.de/': '45.9.1.2\n10.0.0.1\n162.142.125.9\nnot an ip\n' }),
    }),
    now: NOW,
    state: {},
    wait: quick,
  });
  assert.deepEqual(Object.keys(r.data), ['45.9.1.2']);
});
test('TweetFeed: values are checked, handles and post links are not kept', async () => {
  const csv = `2026-12-30 01:00:00,someone,ip,45.9.1.2,#phishing,https://x.com/someone/status/1\r\n2026-12-30 01:00:00,someone,url,https://a.com/x,y,#c2 #CobaltStrike,https://x.com/someone/status/1\r\n2026-12-30 01:00:00,b,domain,${EVIL},#x,https://x.com/b/1\n`;
  const { data } = await tweetfeed.run({
    get: door(tweetfeed.hosts, { fetch: fake({ 'https://raw.githubusercontent.com/': csv }) }),
    now: NOW,
    state: {},
  });
  assert.deepEqual(
    data.map((x) => [x.x, x.tag]),
    [
      ['45.9.1.2', 'phishing'],
      ['a.com/x,y', 'c2 CobaltStrike'],
    ],
  );
  assert.doesNotMatch(JSON.stringify(data), /someone/);
});
test('connectors that need a key: right header, real shape, and nothing without it', async () => {
  const f = fake({
    'https://threatfox-api.abuse.ch/': {
      query_status: 'ok',
      data: [
        {
          ioc: '45.9.1.2:443',
          malware_printable: 'Sliver',
          threat_type: 'botnet_cc',
          first_seen: '2026-12-30 01:00:00 UTC',
        },
        { ioc: EVIL },
      ],
    },
    'https://otx.alienvault.com/': {
      results: [
        {
          id: 'a1',
          name: EVIL + 'P',
          created: '2026-12-29T00:00:00',
          attack_ids: [{ id: 'T1059' }, { id: 'x' }],
          indicators: [{ indicator: 'evil.com' }, { indicator: '10.0.0.1' }],
        },
      ],
    },
    'https://api.cloudflare.com/': {
      result: {
        top_0: [
          { originCountryAlpha2: 'US', targetCountryAlpha2: 'FR', value: '3.2' },
          { originCountryAlpha2: 'usa', targetCountryAlpha2: 'FR', value: '9' },
          { originCountryAlpha2: 'DE', targetCountryAlpha2: 'FR', value: '-1' },
        ],
      },
    },
  });
  const env = { ABUSECH_AUTH_KEY: 'k-abuse-1', OTX_API_KEY: 'k-otx-1', CLOUDFLARE_RADAR_TOKEN: 'k-cf-1' },
    run = (c) => c.run({ get: door(c.hosts, { fetch: f }), env, now: NOW, state: {}, wait: quick });
  assert.deepEqual((await run(threatfox)).data, [
    { x: '45.9.1.2', tag: 'Sliver', at: '2026-12-30T01:00:00.000Z', c2: true, ip: '45.9.1.2' },
  ]);
  const p = (await run(otx)).data[0];
  assert.deepEqual([p.ioc, p.ttp], [['evil.com'], ['T1059']]);
  assert.deepEqual((await run(radar)).data.web, [['US', 'FR', 3.2]]);
  assert.equal(f.seen[0].headers['auth-key'], 'k-abuse-1');
  for (const c of [threatfox, otx, radar]) assert.equal(off(c, {}), 'key');
});
test('one source down, slow or silent never stops the others, and keeps its last good answer', async () => {
  const mk = (id, run) => ({ id, name: id, kind: 'x', home: '', every: 10, hosts: [`${id}.example`], run });
  const list = [
    mk('ok', async () => ({ data: [1], n: 1 })),
    mk('down', async () => {
      throw new Error('HTTP 500');
    }),
    mk('slow', () => new Promise(() => {})),
    mk('empty', async () => ({})),
  ];
  const state = {
    down: { at: 1, data: ['old'] },
    health: { down: { ok: NOW - 6e5, tried: NOW - 6e5, err: '', fails: 0, runs: '1' } },
  };
  await collect(state, { now: NOW, env: {}, connectors: list, limit: 40, pause: quick });
  assert.deepEqual(state.ok.data, [1]);
  assert.deepEqual(state.down.data, ['old']);
  const s = Object.fromEntries(health(state, NOW, {}, list).sources.map((x) => [x.id, x]));
  assert.deepEqual([s.ok.status, s.down.status, s.slow.status, s.empty.status], ['ok', 'degraded', 'error', 'error']);
  assert.equal(s.slow.err, 'took too long');
});
test('a list that suddenly shrinks is not believed at once', async () => {
  let n = 10000;
  const c = {
    id: 'big',
    name: 'big',
    kind: 'x',
    home: '',
    every: 10,
    hosts: ['big.example'],
    run: async () => ({ data: [n], n }),
  };
  const state = {},
    go = () => collect(state, { now: NOW, env: {}, connectors: [c], force: true, pause: quick });
  await go();
  n = 12;
  for (let i = 0; i < 5; i++) {
    await go();
    assert.deepEqual(state.big.data, [10000]);
  }
  assert.match(state.health.big.err, /suspiciously short/);
  await go();
  assert.deepEqual([state.big.data, state.health.big.err], [[12], '']);
  // A short list may shrink, but not vanish at once.
  n = 3;
  await go();
  n = 0;
  await go();
  assert.deepEqual(state.big.data, [3]);
});
test('a source is read again at once when its connector starts to keep more', async () => {
  let calls = 0;
  const c = {
      id: 'grown',
      name: 'g',
      kind: 'x',
      home: '',
      every: 10080,
      hosts: ['g.example'],
      run: async () => ({ data: [++calls], n: 1 }),
    },
    state = {},
    go = (o) => collect(state, { now: NOW, env: {}, connectors: [{ ...c, ...o }], pause: quick });
  await go();
  await go();
  assert.equal(calls, 1);
  await go({ shape: 2 });
  await go({ shape: 2 });
  assert.equal(calls, 2);
});
test('keys and addresses never reach a public error message', () => {
  const env = { CLOUDFLARE_RADAR_TOKEN: 'super-secret-token', NVD_API_KEY: 'another-secret' };
  assert.doesNotMatch(
    safeError(new Error('GET https://api.x/?k=another-secret failed super-secret-token'), env),
    /secret|https/,
  );
});
test('sources are described honestly', () => {
  assert.equal(new Set(CONNECTORS.map((c) => c.id)).size, CONNECTORS.length);
  const r = health({}, NOW, {});
  for (const c of CONNECTORS) assert.ok(c.home.startsWith('https://') && c.licence && c.hosts.length, c.id);
  assert.ok(r.sources.filter((s) => s.key).every((s) => s.status === 'off'));
  assert.ok(!r.sources.some((s) => s.status === 'ok'));
  for (const id of ['socradar', 'kaspersky', 'greynoise']) assert.ok(REFUSED.some((x) => x.id === id));
});
test('cyber news: title and link of the paper itself, nothing else', async () => {
  const item = (t, u, d = 'Wed, 30 Dec 2026 09:00:00 +0000') =>
      `<item><title><![CDATA[${t}]]></title><link>${u}</link><pubDate>${d}</pubDate><description>secret body</description></item>`,
    xml = [
      item('Ransomware gang hits hospital in Algeria', 'https://therecord.media/a?utm=1'),
      item(`${EVIL} harmless words`, 'https://therecord.media/b'),
      item('Elsewhere is refused', 'https://evil.example/c'),
      item('Too old to be kept', 'https://therecord.media/d', 'Wed, 01 Jan 2025 09:00:00 +0000'),
    ].join('');
  const c = PRESS.find((x) => x.id === 'record'),
    { data, n } = await c.run({
      get: door(c.hosts, { fetch: fake({ 'https://therecord.media/feed': xml }) }),
      now: NOW,
      state: {},
    });
  assert.equal(n, 3);
  assert.equal(data.length, 2);
  const a = data.find((x) => x.url === 'https://therecord.media/a');
  assert.deepEqual([a.cat, a.cc], [['ransomware', 'infra'], 'DZ']);
  assert.doesNotMatch(JSON.stringify(data), /secret body|<|>|alert\(1\)<|evil/);
  assert.deepEqual(subjects('Une fuite de données chez un opérateur'), ['breach']);
});
test('Feodo Tracker and IPv6 addresses', async () => {
  const { data } = await feodo.run({
    get: async () => [
      {
        ip_address: '45.9.1.2',
        port: 443,
        status: 'online',
        first_seen: '2026-12-01 10:00:00',
        last_online: '2026-12-29',
        malware: 'QakBot',
      },
      { ip_address: '10.0.0.1', port: 443, malware: 'x' },
      { ip_address: '2001:4860:4860:0:0:0:0:8888', port: 99999, malware: EVIL },
    ],
    now: NOW,
  });
  assert.deepEqual(
    data.map((x) => x.v),
    ['45.9.1.2', '2001:4860:4860::8888'],
  );
  assert.equal(data[1].port, null);
  assert.doesNotMatch(data[1].tool, /[<>]/);
});
