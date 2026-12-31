/**
 * The site as an attacker would try it, on a local copy: every text of every data file replaced by an attack, wrong
 * types, poisoned keys, booby-trapped addresses, a hostile page around ours. Run "npm run build" first.
 */
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import * as pw from 'playwright';
import { serve } from '../scripts/serve.mjs';

const PORT = 4410 + (process.pid % 500),
  ROOT = `http://localhost:${PORT}`;
// PART=1/3 takes a third of the pages, so that a long run can be shared out.
const PART = process.env.PART?.split('/').map(Number);
const PAGES = [
  '/',
  '/ar/',
  '/ar/copilot/',
  '/ar/dark-web-leaks/',
  '/incidents/',
  '/ransomware/',
  '/vulnerabilities/',
  '/malicious-ips/',
  '/threat-actors/',
  '/ioc-search/',
  '/analytics/',
  '/legal-notice/',
  '/news/',
  '/reports/',
  '/algeria/',
  '/country/france/',
  '/africa-maghreb/',
  '/campaigns/',
  '/malware/',
  '/mitre-attack/',
  '/industrial-ot-ics/',
  '/supply-chain/',
  '/dark-web-leaks/',
  '/verified-breaches/',
  '/early-warning/',
  '/global-situation/',
  '/copilot/',
  '/my-watch/',
  '/zero-days/',
  '/phishing-brands/',
  '/attack-surface/',
  '/cloud-identity/',
  '/mobile-iot-ai/',
  '/sbom/',
  '/command-servers/',
  '/malware-evolution/',
  '/sectors/',
  '/api/',
  '/correlation/',
  '/reports/?p=7&a=all',
  '/ransomware/#lockbit',
].filter((_, i) => !PART || i % PART[1] === PART[0] - 1);
const XSS = [
  '"><img src=x onerror=pwn(1)>',
  '<script>pwn(2)</script>',
  "javascript:pwn(3)//https://a.example/'",
  '<svg/onload=pwn(4)>',
  '</script><script>pwn(5)</script>',
  '<iframe srcdoc="<script>parent.pwn(6)</script>">',
  '{{constructor.constructor("pwn(7)")()}}${pwn(8)}',
  'https://evil.example/"onmouseover="pwn(9)',
  'data:text/html,<script>pwn(10)</script>',
  '\u202e\u0000<a href=//evil.example>x</a>',
];
let n = 0;
const bad = () => XSS[n++ % XSS.length];
const walk = (x, f, k) =>
  Array.isArray(x)
    ? x.map((y, i) => walk(y, f, i))
    : x && typeof x === 'object'
      ? Object.fromEntries(Object.entries(x).map(([a, y]) => [a, walk(y, f, a)]))
      : f(x, k);
const MODES = {
  // The page's logic keeps working and shows the attack.
  appended: (x, k) =>
    typeof x === 'string' &&
    !/^\d{4}-\d\d|^[A-Z]{2}$|^\d+$/.test(x) &&
    !/^(type|src|sev|status|level|kind|id|k|at|c)$/.test(k)
      ? x + bad()
      : x,
  replaced: (x) => (typeof x === 'string' ? bad() : x),
  'links only': (x) => (typeof x === 'string' && /^https?:/.test(x) ? 'javascript:pwn(11)' : x),
  'wrong types': (x) => (typeof x === 'number' ? '<b>1</b>' : typeof x === 'string' ? { toString: 'x' } : x),
};
let srv,
  b,
  shown = 0;
before(async () => {
  [srv, b] = await Promise.all([serve(PORT), pw.chromium.launch()]);
});
after(async () => {
  await b.close();
  srv.close();
});
/**
 * Answers in place of the network until the checks on the page are done. An answer that then finds its page closed is no
 * failure; before that, it is one.
 */
async function answer(p, urls, how) {
  let over = false;
  await p.route(urls, (r) =>
    how(r).catch((e) => {
      if (!over) throw e;
    }),
  );
  return () => (over = true);
}
async function visit(path, { change, js, bypassCSP = false } = {}) {
  const c = await b.newContext({ viewport: { width: 1300, height: 800 }, bypassCSP }),
    p = await c.newPage(),
    found = [];
  await p.exposeFunction('pwn', (i) => found.push(`code ran: ${i}`));
  p.on('dialog', (d) => (found.push('dialog'), d.dismiss()));
  p.on('request', (r) => {
    if (!r.url().startsWith(ROOT) && !/^(data|blob):/.test(r.url())) found.push(`left the site: ${r.url()}`);
  });
  p.on('popup', () => found.push('popup'));
  const poison = async (route) => {
    const r = await route.fetch(),
      t = await r.text();
    if (!r.ok()) return route.fulfill({ response: r });
    await route.fulfill({
      body: JSON.stringify(walk(JSON.parse(t), change)).replace(
        /^\{/,
        '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},',
      ),
      contentType: 'application/json',
    });
  };
  const done = change ? await answer(p, '**/v1/**', poison) : () => {};
  await p.goto(ROOT + path);
  await p.waitForTimeout(1300);
  if (js) await js(p);
  if (change) shown += (await p.locator('body').innerText()).split('pwn(').length - 1;
  found.push(
    ...(await p.evaluate(() => {
      const out = [];
      if ({}.polluted) out.push('prototype polluted');
      for (const a of document.querySelectorAll('a[href], area[href]'))
        if (!/^(https?:|\/|#|\?)/i.test(a.getAttribute('href')))
          out.push(`link: ${a.getAttribute('href').slice(0, 80)}`);
      if (document.querySelector('iframe, object, embed, base')) out.push('frame injected');
      for (const e of document.querySelectorAll('*'))
        for (const x of e.attributes) if (/^on/i.test(x.name)) out.push(`handler: ${x.name}`);
      for (const s of document.scripts) if (!s.src && s.type !== 'application/ld+json') out.push('inline script');
      return out;
    })),
  );
  done();
  await c.close();
  return found;
}
const clicks = async (p) => {
  for (const s of ['.tb tbody button', '.evs button', '#stream button', '.modes button:last-child'])
    await p
      .locator(s)
      .first()
      .click({ timeout: 400, force: true })
      .catch(() => {});
  // The panels and files that the visitor opens are fed by the same data.
  await p.keyboard.press('Escape').catch(() => {});
  for (const s of ['.save button:last-child', '[data-kpi]'])
    await p
      .locator(s)
      .first()
      .click({ timeout: 300, force: true })
      .catch(() => {});
  await p.keyboard.press('Escape').catch(() => {});
  await p.keyboard.press('/').catch(() => {});
  await p
    .locator('dialog.seek input')
    .fill('pwn', { timeout: 500 })
    .catch(() => {});
  await p.waitForTimeout(250);
};
for (const [name, change] of Object.entries(MODES))
  for (const bypassCSP of [false, true])
    test(`poisoned data, ${name}${bypassCSP ? ', policy removed' : ''}: nothing runs, nothing leaves, on any page`, async () => {
      const all = [];
      shown = 0;
      for (let i = 0; i < PAGES.length; i += 4)
        all.push(
          ...(
            await Promise.all(
              PAGES.slice(i, i + 4).map(async (u) =>
                (await visit(u, { change, js: clicks, bypassCSP })).map((f) => `${u} ${f}`),
              ),
            )
          ).flat(),
        );
      assert.deepEqual([...new Set(all)], []);
      // Proof that the attack did reach the page, as harmless text.
      if (name === 'appended') assert.ok(shown > 100 / (PART?.[1] ?? 1), `attacks shown: ${shown}`);
    });
// The world pages read outside feeds in the browser: here every one of them has been taken over.
test('world pages with poisoned feeds: nothing runs, no booby-trapped link, no foreign frame', async () => {
  const quake = (i) => ({
      id: bad(),
      properties: {
        mag: 5 + (i % 3),
        time: Date.now() - i * 6e5,
        place: bad(),
        url: 'javascript:pwn(20)',
        title: bad(),
      },
      geometry: { coordinates: [(i * 37) % 180, (i * 17) % 80, 10] },
    }),
    FEEDS = {
      'earthquake.usgs.gov': { features: Array.from({ length: 40 }, (_, i) => quake(i)) },
      'eonet.gsfc.nasa.gov': {
        events: ['wildfires', 'severeStorms', 'volcanoes'].map((id, i) => ({
          id: bad(),
          title: bad(),
          categories: [{ id }],
          sources: [{ url: 'javascript:pwn(21)' }],
          geometry: [
            { type: 'Point', date: new Date().toISOString(), coordinates: [i * 20, 20], magnitudeUnit: bad() },
          ],
        })),
      },
    };
  const all = [];
  for (const bypassCSP of [false, true])
    for (const path of [
      '/world/',
      '/world-news-map/',
      '/live-earthquake-map/',
      '/live-wildfire-map/',
      '/live-flight-map/',
    ]) {
      const c = await b.newContext({ viewport: { width: 1300, height: 800 }, bypassCSP }),
        p = await c.newPage();
      await p.exposeFunction('pwn', (i) => all.push(`${path} code ran: ${i}`));
      p.on('dialog', (d) => (all.push(`${path} dialog`), d.dismiss()));
      const done = await answer(p, '**/*', async (r) => {
        const u = new URL(r.request().url());
        if (FEEDS[u.hostname])
          return r.fulfill({ json: FEEDS[u.hostname], headers: { 'access-control-allow-origin': '*' } });
        if (u.hostname !== 'localhost') return r.abort();
        if (!u.pathname.startsWith('/data/world/')) return r.continue();
        const x = await (await r.fetch()).json();
        const keep = (v, k) =>
          k === 'cc' || k === 'kind' ? v : k === 'url' ? 'javascript:pwn(22)' : typeof v === 'string' ? v + bad() : v;
        return r.fulfill({
          json: walk(
            /news/.test(u.pathname)
              ? { ...x, items: x.items.map((n, i) => (i % 2 ? n : { ...n, title: n.title + bad() })) }
              : x,
            /news/.test(u.pathname) ? (v) => v : keep,
          ),
        });
      });
      await p.goto(ROOT + path);
      await p.waitForTimeout(2500);
      await p
        .locator('.feed .row')
        .first()
        .click({ timeout: 800, force: true, modifiers: [] })
        .catch(() => {});
      await p.waitForTimeout(400);
      all.push(
        ...(await p.evaluate(() => [
          ...[...document.querySelectorAll('a[href]')]
            .filter((a) => !/^(https?:|\/|#)/i.test(a.getAttribute('href')))
            .map((a) => `link: ${a.getAttribute('href').slice(0, 60)}`),
          ...[...document.querySelectorAll('iframe')]
            .filter((f) => !f.src.startsWith('https://www.youtube-nocookie.com/embed/'))
            .map((f) => `frame: ${f.src}`),
          ...(document.querySelector('img[src="x"], object, embed, base') ? ['markup injected'] : []),
        ])),
      );
      if (path === '/world-news-map/') assert.match(await p.locator('.feed').innerText(), /pwn\(/);
      done();
      await c.close();
    }
  assert.deepEqual([...new Set(all)], []);
});
test('booby-trapped addresses: query and fragment stay text', async () => {
  const all = [];
  const urls = [
    '/',
    '/ransomware/',
    '/incidents/',
    '/malicious-ips/',
    '/ioc-search/',
    '/vulnerabilities/',
    '/threat-actors/',
  ].flatMap((u) =>
    [XSS[0], XSS[2], XSS[3], '__proto__', 'constructor', '%E0%A4%A', '//evil.example', '../../etc/passwd'].map((x) => {
      const v = x === '%E0%A4%A' ? x : encodeURIComponent(x);
      return `${u}?q=${v}&c=${v}&p=${v}&g=${v}&__proto__[polluted]=1&t=${v}#${v}`;
    }),
  );
  for (let i = 0; i < urls.length; i += 4)
    all.push(
      ...(await Promise.all(urls.slice(i, i + 4).map(async (u) => (await visit(u)).map((f) => `${u} ${f}`)))).flat(),
    );
  assert.deepEqual([...new Set(all)], []);
});
test('the search box: what is typed is never run, opened nor sent', async () => {
  const sent = [];
  const f = await visit('/ioc-search/', {
    js: async (p) => {
      p.on('request', (r) => sent.push(r.url()));
      for (const v of [...XSS, 'http://evil.example/malware.exe', 'evil.example', '45.9.148.1']) {
        await p.locator('.ask input').fill(v);
        await p.locator('.ask button').click();
        await p.waitForTimeout(150);
      }
    },
  });
  assert.deepEqual(f, []);
  assert.deepEqual(
    sent.filter((u) => /evil|malware|45\.9/.test(u)),
    [],
  );
});
