import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { country, cves, date, feed, indicator, ip4, link, text, untar } from '../pipeline/clean.mjs';
import { claim, host, organisation } from '../pipeline/connectors/crime.mjs';
import { readAttack } from '../pipeline/connectors/knowledge.mjs';
import { NOW } from './helpers.mjs';

test('markup, control and direction-changing characters never survive', () => {
  for (const s of [
    '<script>alert(1)</script>ok',
    '&lt;script&gt;alert(1)&lt;/script&gt;ok',
    '&amp;lt;img src=x onerror=1&amp;gt;ok',
    '<svg/onload=1>ok',
    'o\u202ek\u0000',
    '&#60;b&#62;ok',
  ])
    assert.doesNotMatch(text(s), /[<>\u0000-\u001f\u202a-\u202e]/, s);
  assert.equal(text('a'.repeat(500), 50).length <= 50, true);
  assert.equal(text(`see http://${'a2'.repeat(28)}.onion/x now`), 'see now');
  assert.equal(text({ toString: () => 'x' }), '');
});
test('only plain web links pass, never onion ones', () => {
  for (const s of [
    'javascript:alert(1)',
    'data:text/html,x',
    'file:///etc/passwd',
    'http://u:p@a.com/',
    'http://abc.onion/x',
    '//a.com',
    'https://a.com/' + 'x'.repeat(700),
    null,
  ])
    assert.equal(link(s), '', String(s));
  assert.equal(link('https://a.com/x'), 'https://a.com/x');
});
test('dates are real, and never in the future', () => {
  assert.equal(date('2026-12-30 10:00:00', NOW), '2026-12-30T10:00:00.000Z');
  for (const s of ['2027-06-01', 'hello', '1970-01-01', null, {}]) assert.equal(date(s, NOW), null);
});
test('private and reserved addresses are refused', () => {
  for (const s of [
    '10.0.0.1',
    '127.0.0.1',
    '192.168.1.1',
    '172.16.0.1',
    '169.254.169.254',
    '100.64.0.1',
    '224.0.0.1',
    '0.0.0.0',
    '999.1.1.1',
    '1.1.1',
    '192.0.2.1',
    '198.51.100.7',
    '203.0.113.9',
  ])
    assert.equal(ip4(s), '', s);
  assert.equal(ip4('8.8.8.8'), '8.8.8.8');
});
test('every kind of indicator is recognised, armed or not', () => {
  const k = (s) => indicator(s) && [indicator(s).kind, indicator(s).value];
  assert.deepEqual(k('hxxps://Evil[.]com/A?b=1'), ['url', 'evil.com/A?b=1']);
  assert.deepEqual(k('evil[.]com'), ['domain', 'evil.com']);
  assert.deepEqual(k('1.2.3[.]4:443'), ['ip', '1.2.3.4']);
  assert.deepEqual(k('cve-2026-12345'), ['cve', 'CVE-2026-12345']);
  assert.deepEqual(k('D41D8CD98F00B204E9800998ECF8427E'), ['md5', 'd41d8cd98f00b204e9800998ecf8427e']);
  for (const s of ['', '10.0.0.1', '<script>', "' OR 1=1", 'javascript:alert(1)', 'x'.repeat(3000), '../../etc/passwd'])
    assert.equal(indicator(s), null, s.slice(0, 30));
});
test('countries and CVE numbers follow their official form', () => {
  assert.equal(country('FR'), 'FR');
  for (const c of ['XX', 'fr', '', '__proto__', null]) assert.equal(country(c), null);
  assert.deepEqual(cves('see CVE-2026-1234 and cve-2026-1234, not CVE-26-1'), ['CVE-2026-1234']);
});
test('an RSS bomb or an external entity does nothing', () => {
  const x =
    '<!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd"><!ENTITY b "&a;&a;">]><rss><item><title>&a;&b;</title><link>https://a.com/</link></item></rss>';
  assert.doesNotMatch(JSON.stringify(feed(x)), /root:/);
  assert.equal(feed('<item></item>'.repeat(5000)).length, 60);
});
test('an archive is read in memory, within limits', () => {
  assert.throws(() => [...untar(gzipSync(Buffer.alloc(5e6)), { max: 1e6 })]);
  assert.deepEqual([...untar(gzipSync(Buffer.alloc(1024)))], []);
});
test('no text can stall the collection: the time taken grows with the length, not with its square', () => {
  const t = performance.now(),
    n = 60000;
  for (const s of [
    'a',
    '<',
    '>',
    '<script',
    '</script',
    '<style>',
    '&amp;',
    'a.',
    '<a ',
    '- ',
    'Aa ',
    'x.onion',
    ' ',
    '[.]',
    '<![CDATA[',
    '\u202e',
  ]) {
    const l = s.repeat(Math.ceil(n / s.length));
    text(l);
    link(l);
    indicator(l);
    date(l);
    cves(l);
    feed(l);
    organisation({ victim: l, domain: l });
    host(l);
  }
  for (const s of ['<item>', '<item ', '<item><title>', '</item>', '<item></item>', '<item><title></title>'])
    feed(s.repeat(3e5));
  assert.ok(performance.now() - t < 6000, `${Math.round(performance.now() - t)} ms`);
});

test('a compromised provider cannot slip code, addresses or traps into the strict fields', () => {
  for (const x of [
    'http://169.254.169.254/latest',
    'http://192.168.1.1/',
    'http://2130706433/',
    'http://[::1]/',
    'http://localhost:8080/',
    'http://router.local/',
    'http://intranet/',
  ])
    assert.equal(link(x), '', x);
  assert.equal(link('https://www.cisa.gov/a'), 'https://www.cisa.gov/a');
  assert.equal(host('169.254.169.254'), null);
  assert.equal(host('https://www.acme.xn--p1ai/x'), 'acme.xn--p1ai');
  const now = Date.parse('2026-12-30T12:00:00Z'),
    v = {
      victim: 'Acme',
      group: 'Qilin',
      discovered: '2026-12-30 10:00:00',
      activity: 'Healthcare',
      url: 'https://www.ransomware.live/id/a',
    };
  for (const x of ['javascript:alert(1)', '../../../etc/passwd', 'https://evil.example/', '${{ secrets.X }}']) {
    assert.equal(claim({ ...v, group: x }, now), null, x);
    assert.equal(claim({ ...v, activity: x }, now).sector, null, x);
  }
  assert.equal(claim({ ...v, group: 'ShadowByt3$' }, now).g, 'shadowbyt3$');
  const g = {
      type: 'intrusion-set',
      id: 'g',
      name: 'G',
      external_references: [{ source_name: 'mitre-attack', external_id: 'G0001' }],
    },
    s = {
      type: 'tool',
      id: 's',
      name: 'S',
      external_references: [{ source_name: 'mitre-attack', external_id: 'S0001<img src=x>' }],
    };
  const a = readAttack(
    { objects: [g, s, { type: 'relationship', relationship_type: 'uses', source_ref: 'g', target_ref: 's' }] },
    now,
  );
  assert.deepEqual([a.groups[0].s, a.soft], [[], []]);
});
