/** Lists of components and lists of assets: read as hostile text, compared without a guess. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { asset, concerns, inNet, under, wanted } from '../src/client/lib/assets.ts';
import { exploited, LIMIT, malicious, purl, read, shares } from '../src/client/lib/sbom.ts';
import { compare, within } from '../src/client/lib/versions.ts';

test('versions: numbers compared as numbers, anything else is never guessed', () => {
  assert.ok(compare('2.9', '2.10') < 0);
  assert.equal(compare('1.0', '1.0.0'), 0);
  assert.equal(compare('1.0-beta', '1.0'), null);
  assert.ok(within('9.0.5', ['9.0 → < 9.0.13']));
  assert.ok(!within('9.0.13', ['9.0 → < 9.0.13']));
  assert.ok(!within('8.9', ['9.0 → < 9.0.13']));
  assert.ok(within('10.0.5', ['≤ 10.0.5']));
  assert.ok(within('1.9.3', ['< 1.9.3', '1.9.3']));
  assert.ok(!within('1.9.4', ['1.9.3']));
  assert.ok(!within('1.0', ['zurich', 'V… → < V…']));
  // A range that bears the name of another product is never used.
  assert.ok(!within('1.0', ['filezilla server : < 2.0', 'x : 0.1 → < 2.0']));
  assert.ok(!within('1.0', undefined));
});
test('CycloneDX: nested components, purl, licence, flaws declared', () => {
  const b = read(
    JSON.stringify({
      bomFormat: 'CycloneDX',
      specVersion: '1.6',
      metadata: {
        timestamp: '2026-12-01T00:00:00Z',
        component: { name: 'shop', version: '3' },
        tools: { components: [{ name: 'syft' }] },
      },
      components: [
        {
          name: 'core',
          group: '@angular',
          version: '17.0.0',
          purl: 'pkg:npm/%40angular/core@17.0.0',
          licenses: [{ license: { id: 'MIT' } }],
          components: [
            {
              name: 'log4j-core',
              group: 'org.apache.logging.log4j',
              version: '2.14.1',
              purl: 'pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1?type=jar',
            },
          ],
        },
        { name: 'openssl', version: '1.0.1' },
      ],
      dependencies: [{ ref: 'a' }],
      vulnerabilities: [{ id: 'CVE-2021-44228' }, { id: 'GHSA-xxxx' }],
    }),
  );
  assert.equal(b.kind, 'CycloneDX');
  assert.deepEqual([b.subject, b.author, b.links, b.cves], ['shop 3', 'syft', 1, ['CVE-2021-44228']]);
  assert.deepEqual(
    b.parts.map((p) => [p.eco, p.name, p.version]),
    [
      ['npm', '@angular/core', '17.0.0'],
      [null, 'openssl', '1.0.1'],
      ['Maven', 'log4j-core', '2.14.1'],
    ],
  );
  const F = [
    { c: 'CVE-2021-44228', ve: 'Apache', p: 'Log4j2', k: 1, ver: ['2.4 → < 2.12.2', '2.13.0 → < 2.15.0'] },
    { c: 'CVE-1', ve: 'OpenSSL', p: 'OpenSSL', k: 1, ver: ['1.0.2'] },
    { c: 'CVE-2', ve: 'OpenSSL', p: 'OpenSSL' },
  ];
  assert.deepEqual(
    exploited(b.parts, F).map((h) => [h.flaw.c, h.inside]),
    [
      ['CVE-1', false],
      ['CVE-2021-44228', true],
    ],
  );
});
test('SPDX: the program described is not one of its own components, NOASSERTION is an absence', () => {
  const b = read(
    JSON.stringify({
      spdxVersion: 'SPDX-2.3',
      name: 'doc',
      creationInfo: { created: '2026-12-01T00:00:00Z', creators: ['Organization: X', 'Tool: trivy-0.60'] },
      documentDescribes: ['SPDXRef-root'],
      packages: [
        { SPDXID: 'SPDXRef-root', name: 'app', versionInfo: '1' },
        {
          SPDXID: 'SPDXRef-a',
          name: 'x',
          versionInfo: 'NOASSERTION',
          licenseConcluded: 'NOASSERTION',
          licenseDeclared: 'GPL-3.0-only',
          supplier: 'Organization: ACME',
          externalRefs: [{ referenceType: 'purl', referenceLocator: 'pkg:pypi/My_Pack@2.0' }],
        },
      ],
    }),
  );
  assert.deepEqual([b.kind, b.subject, b.author, b.parts.length], ['SPDX', 'app 1', 'trivy-0.60', 1]);
  assert.deepEqual(
    [b.parts[0].name, b.parts[0].version, b.parts[0].licence, b.parts[0].supplier],
    ['My_Pack', '2.0', ['GPL-3.0-only'], 'ACME'],
  );
  // The same package under another spelling is still found, and one version is not another.
  const pack = (v) => [['MAL-1', 'my-pack', 'PyPI', '2026-12-30', v.length, ['x'], v]];
  assert.equal(malicious(b.parts, pack(['2.0']))[0].exact, true);
  assert.equal(malicious(b.parts, pack(['3.0']))[0].exact, false);
  assert.equal(malicious(b.parts, pack([]))[0].exact, true);
  assert.equal(malicious(b.parts, [['MAL-1', 'my-pack', 'npm', '', 0, [], []]]).length, 0);
});
test('package-lock and requirements: scoped names kept, a range is not a version', () => {
  const l = read(
    JSON.stringify({
      name: 'a',
      lockfileVersion: 3,
      packages: {
        '': {},
        'node_modules/@s/b': { version: '1.2.3', license: 'ISC' },
        'node_modules/c/node_modules/d': { version: '2.0.0' },
      },
    }),
  );
  assert.deepEqual(
    l.parts.map((p) => [p.name, p.version]),
    [
      ['@s/b', '1.2.3'],
      ['d', '2.0.0'],
    ],
  );
  const r = read('# x\nDjango==4.2.1\nrequests[socks]>=2.0 # y\n-r other.txt\nnumpy==1.*\n', 'requirements.txt');
  assert.deepEqual(
    r.parts.map((p) => [p.name, p.version]),
    [
      ['Django', '4.2.1'],
      ['requests', null],
      ['numpy', null],
    ],
  );
});
test('hostile lists: no crash, no pollution, no endless work', () => {
  assert.equal(read('{"a":'), 'text');
  assert.equal(read('{"a":1}'), 'kind');
  assert.equal(read('<bom xmlns="x"/>'), 'kind');
  assert.equal(read('[1,2]'), 'kind');
  assert.equal(read('{"bomFormat":"CycloneDX","components":[]}'), 'empty');
  assert.equal(read('{"bomFormat":"CycloneDX","components":{"length":9}}'), 'empty');
  let deep = '{"name":"x"}';
  for (let i = 0; i < 3000; i++) deep = `{"name":"x","components":[${deep}]}`;
  assert.equal(read(`{"bomFormat":"CycloneDX","components":[${deep}]}`).parts.length, 3001);
  const many = read(
    JSON.stringify({
      bomFormat: 'CycloneDX',
      components: Array.from({ length: LIMIT.parts + 7 }, (_, i) => ({ name: `p${i}` })),
    }),
  );
  assert.deepEqual([many.parts.length, many.left], [LIMIT.parts, 7]);
  const odd = read(
    '{"bomFormat":"CycloneDX","__proto__":{"polluted":1},"components":[{"name":{"a":1}},{"name":"<img src=x>\\u202e","version":3,"licenses":"x","purl":"pkg:npm/%E0%A4%A"},null,5]}',
  );
  assert.equal({}.polluted, undefined);
  assert.ok(
    odd.parts.every(
      (p) =>
        typeof p.name === 'string' && (p.version === null || typeof p.version === 'string') && !/\u202e/.test(p.name),
    ),
  );
  const t = Date.now();
  read(`${'a'.repeat(50000)}\n`.repeat(20), 'r.txt');
  read(`-${' '.repeat(90000)}#`, 'r.txt');
  purl(`pkg:npm/${'%'.repeat(90000)}`);
  asset(`${'a-'.repeat(60000)}!`);
  concerns(`${'a.'.repeat(60000)}`, [{ ve: 'a', p: 'b' }]);
  assert.ok(Date.now() - t < 1500, `${Date.now() - t} ms`);
});
test('licences that ask to share the source', () => {
  for (const l of ['GPL-3.0-only', 'AGPL-3.0', 'MIT AND GPL-2.0-or-later', 'SSPL-1.0']) assert.ok(shares(l), l);
  for (const l of ['MIT', 'LGPL-2.1', 'Apache-2.0', 'ISC']) assert.ok(!shares(l), l);
});
test('assets: a range, a network number, a domain; what is none of them is said', () => {
  const n = asset('41.96.0.77/24');
  assert.deepEqual(
    [n.kind, inNet('41.96.0.1', n), inNet('41.96.0.255', n), inNet('41.96.1.0', n)],
    ['net', true, true, false],
  );
  assert.ok(inNet('255.255.255.255', asset('255.255.255.255')));
  assert.deepEqual(asset('AS 36947'), { kind: 'asn', text: 'AS36947', asn: 36947 });
  assert.equal(asset('https://WWW.Exemple.dz/a?b').text, 'www.exemple.dz');
  assert.equal(asset('mail[.]exemple[.]dz').text, 'mail.exemple.dz');
  for (const x of ['', '1.2.3', '1.2.3.4/8', '1.2.3.999', '<script>', 'a b.com', 'localhost'])
    assert.equal(asset(x).kind, 'bad', x);
  assert.ok(under('https://www.exemple.dz/x', 'exemple.dz') && under('a.exemple.dz', 'exemple.dz'));
  assert.ok(!under('mauvais-exemple.dz', 'exemple.dz') && !under(null, 'exemple.dz'));
});
test('products: every word must be there, whole; the version is read apart', () => {
  assert.deepEqual(wanted('Cisco ASA 9.16.2'), { words: ['cisco', 'asa'], version: '9.16.2' });
  const F = [
    { c: 1, ve: 'Cisco', p: 'Adaptive Security Appliance (ASA)', ver: ['9.16 → < 9.16.4'] },
    { c: 2, ve: 'Cisco', p: 'IOS XE' },
    { c: 3, ve: 'Mitel', p: 'MiCollab' },
  ];
  assert.deepEqual(
    concerns('cisco asa 9.16.2', F).hits.map((h) => [h.flaw.c, h.inside]),
    [[1, true]],
  );
  assert.deepEqual(
    concerns('Cisco', F).hits.map((h) => h.flaw.c),
    [1, 2],
  );
  assert.equal(concerns('collab', F).hits.length, 0);
  assert.equal(concerns('io', F).hits.length, 0);
});
