import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from '../pipeline/build.mjs';
import { internetdb, shown } from '../pipeline/connectors/exposed.mjs';
import { door } from '../pipeline/net.mjs';
import { shownFile } from '../pipeline/servers.mjs';
import ip4 from '../src/data/ip4.mjs';
import { EVIL, NOW, fake, quick } from './helpers.mjs';

const HOME = 'https://internetdb.shodan.io/',
  answer = (ip, o = {}) => ({ ip, ports: [443], cpes: [], hostnames: [], tags: [], vulns: [], ...o }),
  server = (o = {}) => Object.assign(['ip', 'Beacon', 443, 0, 1, 0, 'c2intel'], o),
  state = (seen, by) => ({ servers: { seen }, shodan: by && { at: NOW, data: { by } } }),
  ask = (f, st, now = NOW) =>
    internetdb.run({ get: door(internetdb.hosts, { fetch: f }), now, state: st, wait: quick });

test('only the command servers still listed are looked up, never a name nor one that left', async () => {
  const f = fake({ [HOME]: (u) => answer(u.slice(HOME.length)) }),
    { data, n } = await ask(
      f,
      state({ '9.9.9.1': server(), '9.9.9.2': server({ 5: 7 }), 'evil.example': server({ 0: 'domain' }) }),
    );
  assert.deepEqual(
    f.seen.map((x) => x.url),
    [`${HOME}9.9.9.1`],
  );
  assert.equal(n, 1);
  assert.equal(data.all, 1);
});
test('a few at a time, the oldest first, and each one again only after a week', async () => {
  const seen = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`9.9.9.${i}`, server()])),
    f = fake({ [HOME]: (u) => answer(u.slice(HOME.length)) }),
    a = await ask(f, state(seen));
  assert.equal(f.seen.length, 20);
  const b = await ask(f, state(seen, a.data.by), NOW + 6e5);
  assert.equal(f.seen.length, 30);
  await ask(f, state(seen, b.data.by), NOW + 864e5);
  assert.equal(f.seen.length, 30, 'nothing is due the next day');
  await ask(f, state(seen, b.data.by), NOW + 7 * 864e5 + 1);
  assert.equal(f.seen.length, 50);
});
test('"not known" is kept as an answer; "too fast" ends the round and keeps what was read', async () => {
  const seen = { '9.9.9.1': server(), '9.9.9.2': server(), '9.9.9.3': server() },
    slow = () => new Response('{}', { status: 429 }),
    f = fake({ [`${HOME}9.9.9.2`]: slow, [`${HOME}9.9.9.3`]: answer('9.9.9.3') }),
    { data } = await ask(f, state(seen));
  assert.deepEqual(data.by, { '9.9.9.1': { at: NOW, none: 1 } });
  assert.equal(f.seen.length, 2);
  await assert.rejects(ask(fake({ [HOME]: slow }), state(seen)), /429/);
});
test('an answer is hostile until read: nothing passes that is not a port, a product, a name, a label or a flaw', () => {
  const x = shown(
    answer('9.9.9.1', {
      ports: [80, 80, 0, 70000, '22', EVIL, 4.5],
      cpes: ['cpe:/a:f5:nginx:1.18.0', EVIL, 'cpe:/a:x:<b>'],
      hostnames: ['a.example', EVIL, 'www.entreprise.dz', 'nodot'],
      tags: ['cloud', EVIL],
      vulns: ['CVE-2021-44228', 'CVE-1', EVIL],
    }),
    '9.9.9.1',
  );
  assert.deepEqual(x, {
    ports: [80],
    soft: ['cpe:/a:f5:nginx:1.18.0'],
    names: ['a.example'],
    tags: ['cloud'],
    flaws: ['CVE-2021-44228'],
  });
  assert.throws(() => shown(answer('9.9.9.9'), '9.9.9.1'), /another address/);
  assert.deepEqual(shown({ ip: '9.9.9.1', ports: 'x', cpes: null }, '9.9.9.1').ports, []);
});
test('the public file counts a server once for each port, and names no machine hosted in Algeria', () => {
  const one = {
      at: NOW,
      ports: [80, 443],
      soft: ['cpe:/a:f5:nginx:1.18.0', 'cpe:/a:f5:nginx'],
      names: ['a.example'],
      tags: ['cloud'],
      flaws: ['CVE-2021-44228'],
    },
    f = shownFile(
      {
        by: { '9.9.9.1': one, '9.9.9.2': { ...one, ports: [443], flaws: [] }, '9.9.9.3': { at: NOW, none: 1 } },
        all: 5,
      },
      { at: 'now', where: (v) => (v === '9.9.9.2' ? 'DZ' : 'FR') },
    );
  assert.deepEqual([f.all, f.asked, f.known, f.flawed], [5, 3, 2, 1]);
  assert.deepEqual(f.ports, [
    [443, 2],
    [80, 1],
  ]);
  assert.deepEqual(f.soft, [['nginx', 2]]);
  assert.deepEqual(f.tags, [['cloud', 2]]);
  assert.deepEqual(f.rows[0].slice(3, 5), [['nginx 1.18.0', 'nginx'], ['a.example']]);
  assert.deepEqual(f.rows[1][4], []);
});
test('the whole build writes it, empty when it was never read', () => {
  const opts = { now: NOW, bin: Buffer.from(ip4, 'base64'), days: {}, counts: {} },
    data = { by: { '9.9.9.1': { at: NOW, ...shown(answer('9.9.9.1'), '9.9.9.1') } }, all: 1 };
  assert.equal(build({ shodan: { at: NOW, data } }, opts).files['exposed.json'].rows.length, 1);
  const none = build({}, opts).files['exposed.json'];
  assert.deepEqual([none.asked, none.known, none.rows], [0, 0, []]);
});
