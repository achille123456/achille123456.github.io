import assert from 'node:assert/strict';
import test from 'node:test';
import { door } from '../pipeline/net.mjs';
import { fake } from './helpers.mjs';

const open = (routes, hosts = ['good.example']) => {
  const f = fake(routes);
  return [door(hosts, { fetch: f }), f];
};
test('only listed hosts, only over https', async () => {
  const [get, f] = open({ 'https://good.example/': { a: 1 } });
  assert.deepEqual(await get('https://good.example/x'), { a: 1 });
  for (const u of [
    'http://good.example/',
    'https://evil.example/',
    'https://good.example.evil.example/',
    'https://169.254.169.254/',
    'file:///etc/passwd',
    'https://good.example@evil.example/',
  ])
    await assert.rejects(get(u), undefined, u);
  assert.equal(f.seen.length, 1);
});
test('a redirect cannot lead elsewhere', async () => {
  const to = (l) => () => new Response(null, { status: 302, headers: { location: l } });
  const [get, f] = open({
    'https://good.example/meta': to('http://169.254.169.254/latest'),
    'https://good.example/evil': to('https://evil.example/'),
    'https://good.example/loop': to('https://good.example/loop'),
  });
  for (const p of ['meta', 'evil', 'loop']) await assert.rejects(get(`https://good.example/${p}`), undefined, p);
  assert.ok(f.seen.every((s) => s.url.startsWith('https://good.example/')));
});
test('a key is not carried to another host', async () => {
  const [get, f] = open(
    {
      'https://a.example/': () => new Response(null, { status: 302, headers: { location: 'https://b.example/x' } }),
      'https://b.example/': { ok: 1 },
    },
    ['a.example', 'b.example'],
  );
  await get('https://a.example/', { headers: { authorization: 'Bearer secret' } });
  assert.doesNotMatch(JSON.stringify(f.seen[1].headers), /secret/);
});
test('an endless answer is cut, an error is an error', async () => {
  const [get] = open({
    'https://good.example/big': 'x'.repeat(50000),
    'https://good.example/bad': '{not json',
    'https://good.example/500': () => new Response('stack trace', { status: 500 }),
  });
  await assert.rejects(get('https://good.example/big', { as: 'text', max: 1000 }));
  await assert.rejects(get('https://good.example/bad'));
  await assert.rejects(get('https://good.example/500'), (e) => !/stack trace/.test(e.message));
});
