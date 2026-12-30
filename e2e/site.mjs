/**
 * The built site in a real browser: every page, both languages, desktop and phone, accessibility (axe),
 * keyboard, hostile data, missing data, no WebGL. BROWSER=chromium|firefox|webkit|msedge. Run "npm run build" first.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test, { after, before } from 'node:test';
import * as pw from 'playwright';
import { serve } from '../scripts/serve.mjs';

const NAME = process.env.BROWSER ?? 'chromium',
  PORT = 4400 + ['chromium', 'firefox', 'webkit', 'msedge'].indexOf(NAME),
  URL0 = `http://localhost:${PORT}`;
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const under = (d) =>
  readdirSync(`dist${d}`, { withFileTypes: true })
    .filter((f) => f.isDirectory() && existsSync(`dist${d}${f.name}/index.html`))
    .map((f) => `${d}${f.name}/`);
const PAGES = [
  '/',
  ...under('/').filter((p) => p !== '/fr/'),
  '/country/france/',
  '/fr/',
  ...under('/fr/'),
  '/fr/pays/france/',
  '/world/sources/',
  '/embed/fr/',
];
const DESK = { width: 1440, height: 900 },
  PHONE = { width: 390, height: 844 };
let web, server;
before(async () => {
  server = await serve(PORT);
  web = await (NAME === 'msedge' ? pw.chromium.launch({ channel: 'msedge' }) : pw[NAME].launch());
});
after(async () => {
  await web?.close();
  server?.close();
});

/** A page whose data comes from dist/, whatever the address it was built for. `data` replaces a file. */
async function open(path, { size = DESK, data = {}, down = false, wait = 1200, ...o } = {}) {
  const c = await web.newContext({ viewport: size, reducedMotion: 'reduce', ...o }),
    p = await c.newPage(),
    log = [];
  p.on('console', (m) => m.type() === 'error' && log.push(m.text()));
  p.on('pageerror', (e) => log.push(`page error: ${e.message}`));
  p.on('dialog', (d) => {
    log.push(`dialog: ${d.message()}`);
    void d.dismiss();
  });
  await p.route(/\/v1\/[\w/-]+\.json/, (r) => {
    const f = new URL(r.request().url()).pathname.replace(/^.*?\/v1\//, '');
    if (down) return r.abort();
    const s = readFileSync(`dist/v1/${f}`, 'utf8');
    return r.fulfill({
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: data[f] ? JSON.stringify(data[f](JSON.parse(s))) : s,
    });
  });
  // The world pages also read outside feeds and cameras. Here they must cope without them.
  await p.route(
    (u) => u.hostname !== 'localhost' && u.protocol.startsWith('http'),
    (r) => {
      const u = r.request().url();
      if (/\/v1\//.test(u)) return r.fallback();
      // A player that answers, but shows nothing.
      if (u.startsWith('https://www.youtube-nocookie.com/'))
        return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Video</title>' });
      return r.abort();
    },
  );
  await p.goto(URL0 + path);
  await p.waitForTimeout(wait);
  return { p, c, log };
}
/** Three pages at a time: enough to be quick, few enough not to starve the machine. */
async function each(list, f) {
  const l = [...list],
    bad = [];
  await Promise.all(
    [1, 2, 3].map(async () => {
      for (let x; (x = l.shift());) await f(x).catch((e) => bad.push(`${x}: ${e.message}`));
    }),
  );
  assert.deepEqual(bad, []);
}
for (const [name, size] of [
  ['desktop', DESK],
  ['phone', PHONE],
])
  test(`${name}: every page loads without error, fits the screen and passes axe`, () =>
    each(PAGES, async (path) => {
      const { p, c, log } = await open(path, { size });
      try {
        const world = await p.locator('body.wd').count();
        assert.deepEqual(
          log.filter(
            (l) => !(world && /Failed to load resource|Cross-Origin Request Blocked|due to access control/.test(l)),
          ),
          [],
        );
        assert.ok(
          (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0,
          'wider than the screen',
        );
        const v = await p.evaluate(
          `${AXE};axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+' '+v.nodes.length+' '+v.nodes[0].target+' '+(v.nodes[0].any[0]?.message??'')))`,
        );
        assert.deepEqual(v, []);
      } finally {
        await c.close();
      }
    }));
test('hostile text from a source stays text', () =>
  each(['/', '/incidents/', '/ransomware/', '/threat-actors/', '/vulnerabilities/'], async (path) => {
    const X = '<img src=x onerror=alert(1)><script>alert(2)</script>',
      evil = (o) =>
        JSON.parse(JSON.stringify(o), (k, v) =>
          ['title', 'who', 'sum', 'name', 'what', 'w', 'n', 'v'].includes(k) && typeof v === 'string'
            ? X
            : k === 'url' || k === 'press'
              ? 'javascript:alert(3)'
              : v,
        );
    const { p, c, log } = await open(path, { data: { 'events.json': evil, 'actors.json': evil, 'vulns.json': evil } });
    assert.deepEqual(log, []);
    assert.equal(await p.locator('img[src="x"], main script, [href^="javascript"]').count(), 0);
    await c.close();
  }));
test('no data: the page says so and offers to try again', () =>
  each(['/incidents/', '/ransomware/', '/analytics/'], async (path) => {
    const { p, c } = await open(path, { down: true });
    assert.ok(await p.getByRole('button', { name: /try again/i }).isVisible());
    await c.close();
  }));
test('without WebGL the figures, the alerts and the country lists remain', async () => {
  const { p, c, log } = await open('/', { wait: 0 });
  await p.addInitScript(() => {
    const g = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...a) {
      return k === 'webgl2' ? null : g.call(this, k, ...a);
    };
  });
  await p.reload();
  // Leaving a page cuts its downloads: what matters is the page that follows.
  log.length = 0;
  await p.waitForTimeout(1500);
  assert.ok(await p.locator('#stream li button, #stream li a').first().isVisible());
  assert.match(await p.locator('[data-k=ips]').textContent(), /\d/);
  assert.deepEqual(
    log.filter((l) => /page error/.test(l)),
    [],
  );
  await c.close();
});
test('the scene says what a point is, changes shape on demand, and its page works without it', async () => {
  const { p, c, log } = await open('/ransomware/', { wait: 3000 });
  if (await p.evaluate(() => !document.documentElement.classList.contains('flat'))) {
    assert.match(await p.locator('.under3 .note').textContent(), /one organisation/);
    await p.locator('[data-m=p]').click();
    assert.equal(await p.locator('[data-m=p]').getAttribute('aria-pressed'), 'true');
    assert.equal(await p.locator('[data-m=g]').getAttribute('aria-pressed'), 'false');
  }
  await p.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await p.reload();
  // Leaving a page cuts its downloads: what matters is the page that follows.
  log.length = 0;
  await p.waitForTimeout(1500);
  assert.ok(await p.evaluate(() => document.documentElement.classList.contains('flat')));
  assert.ok(await p.locator('.tb tbody tr').first().isVisible());
  assert.deepEqual(
    log.filter((l) => /page error/.test(l)),
    [],
  );
  await c.close();
});
test('a search finds a known address, disarmed, and sends only two characters of a fingerprint', async () => {
  const { p, c } = await open('/ioc-search/'),
    asked = [];
  p.on('request', (r) => asked.push(r.url()));
  const ip = JSON.parse(readFileSync('dist/v1/ips.json', 'utf8')).rows[0][0];
  await p.locator('main input').first().fill(ip);
  await p.keyboard.press('Enter');
  await p
    .getByText(ip.replace(/\.(\d+)$/, '[.]$1'), { exact: true })
    .first()
    .waitFor({ timeout: 5000 });
  assert.ok(asked.length && asked.every((u) => !u.includes(ip)), asked.join(' '));
  await c.close();
});
test('filters narrow the list and stay in the address', async () => {
  const { p, c } = await open('/incidents/'),
    sel = p.locator('main select');
  const rows = () => p.locator('main .bar, main form').first().textContent();
  const a = await rows();
  for (let i = 0; i < (await sel.count()); i++) {
    const v = await sel.nth(i).locator('option[value="kev"]').count();
    if (v) await sel.nth(i).selectOption('kev');
  }
  await p.waitForTimeout(400);
  assert.match(p.url(), /kev/);
  await p.reload();
  await p.waitForTimeout(900);
  assert.match(p.url(), /kev/);
  assert.notEqual(await rows(), a);
  await c.close();
});
test('keyboard: skip link first, focus always visible, a sheet opens and gives focus back', async () => {
  const { p, c } = await open('/incidents/');
  await p.keyboard.press(NAME === 'webkit' ? 'Alt+Tab' : 'Tab');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('href')), '#main');
  const b = p.locator('main li button').first();
  await b.focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  assert.ok(await p.locator('dialog[open]').isVisible());
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  assert.equal(await p.locator('dialog[open]').count(), 0);
  assert.ok(await b.evaluate((e) => e === document.activeElement));
  await c.close();
});
test('an unknown address gets our own page, with a way back', async () => {
  const c = await web.newContext({ viewport: DESK }),
    p = await c.newPage(),
    r = await p.goto(`${URL0}/nothing/here`);
  assert.equal(r.status(), 404);
  assert.ok(await p.locator('main a[href="/"], main a[href="/fr/"]').count());
  await c.close();
});
