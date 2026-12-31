import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { interop } from '../pipeline/interop.mjs';
import { taxii, TYPE } from '../tools/taxii.mjs';

const v1 = {
  'summary.json': { at: '2026-12-30T10:00:00.000Z' },
  'actors.json': {
    actors: [
      { id: 'G0001', name: 'Grp', alias: ['X'], what: 'A group', url: 'https://attack.mitre.org/groups/G0001/' },
    ],
  },
  'vulns.json': {
    vulns: [
      {
        c: 'CVE-2026-1',
        w: 'Flaw',
        pub: '2026-11-01',
        a: '2026-12-01',
        k: 1,
        ve: '=cmd()',
        p: 'a "b", c',
        s: 9.8,
        pr: 1,
      },
      { c: 'CVE-2020-1', w: 'Old', pub: '2020-01-01', a: '2020-02-01', k: 1 },
      { c: 'CVE-2026-2', w: 'Not exploited', pub: '2026-12-01' },
    ],
  },
  'campaigns.json': {
    reports: [
      {
        id: 'talos:1',
        src: 'talos',
        title: 'One',
        at: '2026-12-20',
        url: 'https://t.example/1',
        act: ['G0001'],
        v: ['CVE-2026-1'],
        ioc: ['1.2.3.4', 'evil.example', 'a'.repeat(64), 'not an indicator'],
      },
      { id: 'talos:2', src: 'talos', title: 'Too old', at: '2026-01-01', ioc: ['5.6.7.8'] },
      { id: 'talos:3', src: 'talos', title: 'Nothing to share', at: '2026-12-21', ioc: [] },
    ],
  },
  'infra.json': {
    c2: [
      { v: '1.2.3.4', k: 'ip', tool: 'QakBot', port: 443, first: '2026-12-29T14Z' },
      { v: '9.9.9.1', k: 'ip', tool: 'QakBot', port: 443, first: '2026-12-29T14Z' },
      { v: '9.9.9.2', k: 'ip', tool: 'Emotet', port: 80, first: '2026-12-28T14Z', on: true },
    ],
  },
};
const files = await interop(v1);

test('every STIX reference leads somewhere, inside the bundle and out', () => {
  for (const k of ['reports', 'c2', 'vulnerabilities']) {
    const { objects } = files[`stix/${k}.json`],
      ids = new Set(objects.map((o) => o.id));
    assert.equal(ids.size, objects.length);
    for (const o of objects) {
      for (const id of [...(o.object_refs ?? []), o.source_ref, o.target_ref, o.created_by_ref].filter(Boolean))
        assert.ok(ids.has(id), `${k} ${o.type} ${id}`);
      // The standard refuses a reference with a name alone.
      for (const r of o.external_references ?? []) assert.ok(r.url || r.description || r.external_id, o.type);
    }
  }
  assert.deepEqual(
    files['stix/vulnerabilities.json'].objects.filter((o) => o.type === 'vulnerability').map((o) => o.name),
    ['CVE-2026-1'],
  );
});
test('the same data give the same files', async () => {
  assert.deepEqual(await interop(v1), files);
});
test('one list alone is never enough to call for a detection rule', () => {
  const events = Object.entries(files)
      .filter(([f]) => /^misp\/[\w-]{36}\.json$/.test(f))
      .map(([, x]) => x.Event),
    rows = events.find((e) => /^Command/.test(e.info)).Attribute;
  assert.equal(events.length, 2);
  assert.equal(rows.find((a) => a.value === '9.9.9.1').to_ids, false);
  assert.equal(rows.find((a) => a.value === '9.9.9.2').to_ids, true);
  assert.equal(
    files['stix/c2.json'].objects.find((o) => o.name === '9.9.9.1').indicator_types[0],
    'anomalous-activity',
  );
});
test('the MISP manifest, events and hashes agree', () => {
  const m = files['misp/manifest.json'];
  for (const [u, x] of Object.entries(m)) assert.equal(files[`misp/${u}.json`].Event.info, x.info);
  const md5 = createHash('md5').update('evil.example').digest('hex');
  assert.match(files['misp/hashes.csv'], new RegExp(`^${md5},[\\w-]{36}$`, 'm'));
});
test('the tables for a SIEM: no formula, no double, one JSON object a line', () => {
  const csv = files['siem/indicators.csv'].trim().split('\r\n'),
    lines = files['siem/indicators.ndjson']
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
  assert.equal(csv.length, 6);
  assert.equal(lines.length, 5);
  // Named by a report and by a list: more than either alone.
  assert.match(
    csv.find((l) => l.startsWith('1.2.3.4,')),
    /^1\.2\.3\.4,ip,99,.*Cisco Talos/,
  );
  assert.ok(lines.every((l) => l.threat.indicator.provider && l.threat.indicator.confidence));
  assert.match(files['siem/vulnerabilities.csv'], /CVE-2026-1,'=cmd\(\),"a ""b"", c"/);
});
test('TAXII 2.1: discovery, pages, filters, and nothing can be written', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'taxii-'));
  for (const f of Object.keys(files).filter((f) => f.startsWith('stix/'))) {
    await mkdir(dirname(join(dir, f)), { recursive: true });
    await writeFile(join(dir, f), JSON.stringify(files[f]));
  }
  const server = taxii(dir);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(async () => (server.close(), await rm(dir, { recursive: true })));
  const base = `http://127.0.0.1:${server.address().port}/taxii2/`,
    get = async (p, o) => {
      const r = await fetch(base + p, { headers: { Accept: TYPE }, ...o });
      assert.equal(r.headers.get('content-type'), TYPE);
      return [r.status, await r.json(), r.headers];
    };
  assert.deepEqual((await get(''))[1].api_roots, ['/taxii2/tellurion/']);
  const [, { collections }] = await get('tellurion/collections/');
  assert.equal(collections.length, 3);
  assert.ok(collections.every((c) => c.can_read && !c.can_write));
  const at = `tellurion/collections/${collections[1].id}`,
    whole = files['stix/c2.json'].objects.length,
    seen = [];
  for (let next = ''; ;) {
    const [, b] = await get(`${at}/objects/?limit=2${next && `&next=${next}`}`);
    seen.push(...b.objects.map((o) => o.id));
    if (!b.more) break;
    next = b.next;
  }
  assert.equal(new Set(seen).size, whole);
  assert.equal((await get(`${at}/objects/?match[type]=indicator`))[1].objects.length, 3);
  assert.equal((await get(`${at}/manifest/`))[1].objects.length, whole);
  const [, , head] = await get(`${at}/objects/`);
  assert.deepEqual((await get(`${at}/objects/?added_after=${head.get('x-taxii-date-added-last')}`))[1], {});
  assert.equal((await get(`${at}/objects/${seen[0]}/versions/`))[1].versions.length, 1);
  assert.equal((await get(`${at}/objects/?limit=-1`))[0], 400);
  assert.equal((await get(`${at}/objects/?added_after=yesterday`))[0], 400);
  assert.equal((await get('tellurion/collections/nope/'))[0], 404);
  assert.equal((await get(`${at}/objects/%E0%A4%A/`))[0], 400);
  assert.equal((await get('..%2f..%2fetc/passwd'))[0], 404);
  assert.equal((await get(`${at}/objects/`, { method: 'POST', body: '{}' }))[0], 403);
  assert.equal((await get('', { headers: { Accept: 'application/taxii+json;version=2.0' } }))[0], 406);
});
