/** Verified breaches and outages: what is kept, what is left out, and what never gets through. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { breachTable, build } from '../pipeline/build.mjs';
import ip4 from '../src/data/ip4.mjs';
import { breaches } from '../pipeline/connectors/breach.mjs';
import { radar } from '../pipeline/connectors/network.mjs';
import { door } from '../pipeline/net.mjs';
import { hush } from '../pipeline/quiet.mjs';
import { EVIL, NOW, fake, quick } from './helpers.mjs';

const B = (Name, o = {}) => ({
  Name,
  Title: Name,
  Domain: `${Name.toLowerCase()}.com`,
  BreachDate: '2026-11-02',
  AddedDate: '2026-12-20T08:00:00Z',
  PwnCount: 1200,
  Description: 'In November 2026, a <a href="https://x.example">forum</a> was breached.',
  DataClasses: ['Email addresses', 'Passwords'],
  IsVerified: true,
  IsFabricated: false,
  IsSensitive: false,
  IsRetired: false,
  IsSpamList: false,
  IsMalware: false,
  IsStealerLog: false,
  ...o,
});
const read = async (l) =>
  (
    await breaches.run({
      get: door(breaches.hosts, { fetch: fake({ 'https://haveibeenpwned.com/api/v3/breaches': l }) }),
      now: NOW,
    })
  ).data;
test('a breach keeps its name, dates, size and kinds of data, never its description', async () => {
  const { items, apart } = await read([
    B('Alpha', { Domain: 'alpha.fr' }),
    B('Fake', { IsFabricated: true }),
    B('Gone', { IsRetired: true }),
    B('Mailing', { IsSpamList: true }),
    B('Private', { IsSensitive: true }),
    B('Logs', { Domain: '', IsStealerLog: true, AddedDate: '2026-12-21T08:00:00Z' }),
    B('../../evil', {}),
    B('Hostile', { Title: `${EVIL}Shop`, DataClasses: [EVIL, 'Names', 'Names', 4], Domain: 'javascript:alert(1)' }),
  ]);
  assert.equal(apart, 4);
  assert.deepEqual(
    items.map((x) => x.id),
    ['Logs', 'Alpha', 'Hostile'],
  );
  assert.deepEqual(items[1], {
    id: 'Alpha',
    v: 'Alpha',
    d: 'alpha.fr',
    cc: 'FR',
    day: '2026-11-02',
    pub: '2026-12-20T08:00:00.000Z',
    n: 1200,
    kinds: ['Email addresses', 'Passwords'],
    ok: true,
    log: false,
    url: 'https://haveibeenpwned.com/Breach/Alpha',
  });
  assert.equal(items[2].d, null);
  assert.doesNotMatch(JSON.stringify(items), /[<>]|alert\(1\)|forum/);
  await assert.rejects(read([]), /empty/);
});
test('an organisation in Algeria is not kept here either', async () => {
  const data = await read([
    B('One', { Domain: 'one.dz' }),
    B('Two', { Description: 'The Algerian retailer was breached.' }),
    B('Three'),
  ]);
  const s = hush({ hibp: { at: NOW, data } });
  assert.deepEqual(
    s.hibp.data.items.map((x) => x.id),
    ['Three'],
  );
});
test('figures count services broken into, not lists gathered on infected computers', async () => {
  const data = await read([
      B('New'),
      B('Old', { AddedDate: '2020-01-01T00:00:00Z', PwnCount: 9 }),
      B('Logs', { IsMalware: true, PwnCount: 5e6 }),
      B('Doubt', { IsVerified: false }),
    ]),
    k = breachTable(data, new Date(NOW).toISOString(), (d) => new Date(NOW - d * 864e5).toISOString());
  assert.deepEqual([k.n30, k.n365, k.a365, k.all, k.rows.length], [1, 1, 1200, 2, 4]);
  assert.deepEqual(k.top, [
    ['Email addresses', 1],
    ['Passwords', 1],
  ]);
  assert.equal(k.rows.find((r) => r[0] === 'Logs')[9], 1);
});
test('the whole build writes them, and nothing when they were never read', async () => {
  const opts = { now: NOW, bin: Buffer.from(ip4, 'base64'), days: {}, counts: {} },
    { files } = build({ hibp: { at: NOW, data: await read([B('New')]) } }, opts);
  assert.equal(files['breaches.json'].rows.length, 1);
  assert.equal(files['breaches.json'].at, new Date(NOW).toISOString());
  assert.equal(build({}, opts).files['breaches.json'], undefined);
});
test('outages come with the attack figures, and their absence does not stop those', async () => {
  const top = { result: { top_0: [{ originCountryAlpha2: 'US', targetCountryAlpha2: 'FR', value: '3.2' }] } },
    base = 'https://api.cloudflare.com/client/v4/radar/',
    run = (routes) =>
      radar.run({
        get: door(radar.hosts, { fetch: fake(routes) }),
        env: { CLOUDFLARE_RADAR_TOKEN: 'k' },
        now: NOW,
        state: {},
        wait: quick,
      });
  const { data } = await run({
    [`${base}annotations/outages`]: {
      result: {
        annotations: [
          {
            locations: ['IQ', 'zz'],
            startDate: '2026-12-28T03:00:00Z',
            endDate: null,
            scope: EVIL,
            linkedUrl: 'javascript:alert(1)',
            outage: { outageCause: 'CABLE_CUT', outageType: 'NATIONWIDE' },
          },
          { locations: ['FR'] },
        ],
      },
    },
    [`${base}attacks/`]: top,
  });
  assert.equal(data.cuts.length, 1);
  const { where, ...c } = data.cuts[0];
  assert.deepEqual(c, {
    cc: 'IQ',
    from: '2026-12-28T03:00:00.000Z',
    to: null,
    why: 'cable_cut',
    wide: 'nationwide',
    url: null,
  });
  assert.doesNotMatch(where ?? '', /[<>]/);
  assert.deepEqual((await run({ [`${base}attacks/`]: top })).data.cuts, []);
});
