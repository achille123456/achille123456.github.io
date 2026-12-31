/**
 * node pipeline/run.mjs <folder>
 * Reads every source that is due, keeps the last good answer of those that fail, then rebuilds the public files.
 *   <folder>/state/*.json   what each source last said, plus health and daily history (private format, may change)
 *   <folder>/v1/*           the public read-only API
 */
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import ip4 from '../src/data/ip4.mjs';
import { build } from './build.mjs';
import { interop } from './interop.mjs';
import { hush } from './quiet.mjs';
import { stateOf } from './state.mjs';
import { text } from './clean.mjs';
import { CONNECTORS, REFUSED } from './connectors/index.mjs';
import { door } from './net.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Why a source is not read, or '' when it is. */
export function off(c, env) {
  if (c.key && !env[c.key]) return 'key';
  if (c.untested && env.EXTRA_FEEDS !== '1') return 'untested';
  return '';
}
const secrets = (env) => CONNECTORS.flatMap((c) => [env[c.key], env[c.optionalKey]]).filter((s) => s && s.length > 5);
/** An error message fit for a public page: one line, no address details, and never a key. */
export function safeError(e, env = {}) {
  let m = e?.name === 'TimeoutError' ? 'timeout' : String(e?.message ?? e);
  if (e?.cause?.code) m = `${m} (${e.cause.code})`;
  if (e instanceof SyntaxError) m = 'answer is not valid JSON';
  for (const s of secrets(env)) m = m.replaceAll(s, '***');
  return text(m.replace(/https?:\/\/\S+/g, '[url]').replace(/\?\S+/g, ''), 120) || 'error';
}

export async function collect(
  state,
  {
    now = Date.now(),
    env = process.env,
    connectors = CONNECTORS,
    fetch,
    force = false,
    log = () => {},
    limit = 150e3,
    pause = wait,
  } = {},
) {
  const health = state.health ?? {},
    done = new Map(),
    todo = connectors.filter((c) => !off(c, env));
  const one = async (c) => {
    for (const a of c.after ?? []) await done.get(a);
    const h = (health[c.id] ??= { ok: null, tried: null, err: '', fails: 0, runs: '' });
    // What was kept by an older version of the connector no longer has the right fields: read again now.
    const old = state[c.id] && (state[c.id].shape ?? 1) !== (c.shape ?? 1);
    // A minute of tolerance, so that a source due at :00 is not skipped by a run starting at :59.
    if (!force && !old && h.tried && h.err === '' && now - h.ok < c.every * 6e4 - 6e4) return;
    if (!force && !old && h.err && now - h.tried < Math.min(c.every, 15 * h.fails) * 6e4 - 6e4) return;
    const t0 = performance.now(),
      open = door(c.hosts, { fetch });
    let calls = 0,
      timer;
    const get = (...a) => (calls++, open(...a));
    try {
      const r = await Promise.race([
        c.run({ get, now, env, state, wait: pause }),
        new Promise((_, no) => {
          timer = setTimeout(() => no(new Error('took too long')), limit);
        }),
      ]);
      if (!r?.data) throw new Error('no data');
      // A list that suddenly loses most of its lines, or all of them, is more often cut or tampered with than right.
      // The last good answer stays; if the source insists five times in a row, it is believed.
      const cut = h.n > 500 ? r.n < h.n * 0.3 : h.n > 0 && !r.n;
      if (state[c.id] && cut && (h.low ?? 0) < 5) {
        h.low = (h.low ?? 0) + 1;
        throw new Error(`suspiciously short answer: ${r.n} instead of ${h.n}`);
      }
      state[c.id] = { at: now, shape: c.shape, data: r.data };
      Object.assign(h, { ok: now, err: '', fails: 0, low: 0, n: r.n });
      h.runs = (h.runs + '1').slice(-60);
    } catch (e) {
      Object.assign(h, { err: safeError(e, env), fails: h.fails + 1 });
      h.runs = (h.runs + '0').slice(-60);
    } finally {
      clearTimeout(timer);
    }
    Object.assign(h, { tried: now, ms: Math.round(performance.now() - t0), calls });
    log(`${c.id.padEnd(10)} ${h.err ? `FAILED ${h.err}` : `ok ${h.n}`} · ${calls} calls · ${h.ms} ms`);
  };
  // One failure never stops the others. Same provider: one after the other.
  const last = new Map();
  for (const c of todo) {
    const before = last.get(c.hosts[0]),
      p = (async () => {
        await before;
        await one(c);
      })();
    done.set(c.id, p);
    last.set(c.hosts[0], p);
  }
  await Promise.all(done.values());
  state.health = health;
  return state;
}

export function report(state, now, env, connectors = CONNECTORS) {
  return {
    at: new Date(now).toISOString(),
    sources: [
      ...connectors.map((c) => {
        const why = off(c, env),
          h = why ? {} : (state.health?.[c.id] ?? {}),
          iso = (t) => (t ? new Date(t).toISOString() : null);
        const status = why
          ? 'off'
          : !h.ok
            ? 'error'
            : now - h.ok > Math.max(3 * c.every, 180) * 6e4
              ? 'stale'
              : h.err
                ? 'degraded'
                : 'ok';
        const runs = h.runs ?? '';
        return {
          id: c.id,
          name: c.name,
          parent: c.parent,
          kind: c.kind,
          home: c.home,
          licence: c.licence,
          every: c.every,
          status,
          state: stateOf({ status, ok: iso(h.ok), every: c.every, err: h.err, runs: h.runs }, now),
          why: why || undefined,
          key: c.key,
          quota: c.quota,
          ok: iso(h.ok),
          tried: iso(h.tried),
          ms: h.ms ?? null,
          calls: h.calls ?? null,
          n: h.n ?? null,
          err: h.err || undefined,
          up: runs ? Math.round(([...runs].filter((x) => x === '1').length / runs.length) * 100) : null,
          runs,
        };
      }),
      ...REFUSED.map((r) => ({ ...r, kind: 'none', status: 'refused', state: r.api ? 'key' : 'out' })),
    ],
  };
}

async function main(dir) {
  const now = Date.now(),
    env = process.env,
    state = {};
  await mkdir(`${dir}/state`, { recursive: true });
  for (const f of await readdir(`${dir}/state`))
    if (f.endsWith('.json'))
      try {
        state[f.slice(0, -5)] = JSON.parse(await readFile(`${dir}/state/${f}`, 'utf8'));
      } catch {
        console.warn(`state/${f} unreadable, starting afresh`);
      }
  await collect(state, { now, env, force: process.argv.includes('--force'), log: console.log });
  // Before anything is written: these names are not kept here either.
  Object.assign(state, hush(state));
  const alive = Object.values(state.health).filter((h) => h.ok).length;
  if (!alive) throw new Error('no source has ever answered: nothing is published');
  const net = await readFile(new URL('../src/data/net.bin.gz', import.meta.url)),
    out = build(state, {
      now,
      bin: Buffer.from(ip4, 'base64'),
      net,
      days: state.days ?? {},
      counts: state.counts ?? {},
      book: state.leaks ?? {},
      memory: state.ledger,
      hosts: state.servers,
      site: env.GITHUB_REPOSITORY ? `https://${env.GITHUB_REPOSITORY.split('/')[1]}` : undefined,
    });
  state.days = out.days;
  state.counts = out.counts;
  state.leaks = out.book;
  state.ledger = out.memory;
  state.servers = out.hosts;
  // Written aside, then swapped: a crash never leaves half a data set.
  await rm(`${dir}/v1.new`, { recursive: true, force: true });
  const put = async (f, x) => {
    await mkdir(dirname(`${dir}/v1.new/${f}`), { recursive: true });
    await writeFile(`${dir}/v1.new/${f}`, typeof x === 'string' ? x : JSON.stringify(x));
  };
  // The formats of other tools are an extra: a fault there must not hold back the site itself.
  const more = await interop(out.files).catch((e) => (console.error('interop:', e.message), {}));
  Object.assign(out.files, more);
  for (const [f, x] of Object.entries(out.files)) await put(f, x);
  await put('health.json', { ...report(state, now, env), stats: out.stats });
  for (const [k, l] of [
    ['ioc', out.ioc],
    ['seen', out.seen],
  ])
    for (const [i, s] of l.entries()) await put(`${k}/${i.toString(16).padStart(2, '0')}.json`, s);
  for (const [k, x] of Object.entries(state)) await writeFile(`${dir}/state/${k}.json`, JSON.stringify(x));
  await rm(`${dir}/v1`, { recursive: true, force: true });
  await rename(`${dir}/v1.new`, `${dir}/v1`);
  console.log(out.stats);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv[2] ?? 'live');
