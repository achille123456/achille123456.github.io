/** Reads the built site as a visitor or an attacker would. Run "npm run build" first. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const files = (d) =>
  readdirSync(d, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`);
const built = existsSync('dist/index.html'),
  all = built ? files('dist') : [],
  html = all.filter((f) => f.endsWith('.html')).map((f) => [f, readFileSync(f, 'utf8')]),
  js = all.filter((f) => /\/a\/.*\.js$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);
/** The world pages show cameras and read public feeds in the browser: theirs is a wider policy, named host by host. */
const world = (s) => /Content-Security-Policy" content="[^"]*frame-src/.test(s);
const it = (n, f) => test(n, { skip: !built && 'not built' }, f);

it('every page carries the strict policy, before anything else it loads', () => {
  for (const [f, s] of html) {
    const p = s.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
    for (const d of [
      "default-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "trusted-types 'none'",
    ])
      assert.ok(p.replaceAll('&#39;', "'").includes(d), `${f}: ${d}`);
    assert.doesNotMatch(p, /unsafe-inline|unsafe-eval|\*/, f);
    if (world(s)) assert.match(p, /frame-src https:\/\/www\.youtube-nocookie\.com;/, f);
    else assert.doesNotMatch(p.replace(/connect-src[^;]*/, ''), /https?:/, f);
    assert.ok(s.indexOf('Content-Security-Policy') < s.search(/<(script|link|style)\b/), f);
  }
});
it('no inline script, no inline style, no event attribute, nothing from elsewhere', () => {
  for (const [f, s] of html) {
    for (const m of s.matchAll(/<script\b([^>]*)>/gi))
      assert.ok(/src="\/(?:a\/|i18n\/ar\.js\?v=)/.test(m[1]) || /application\/(ld\+)?json/.test(m[1]), `${f}: ${m[0]}`);
    assert.doesNotMatch(s, /<style\b|\sstyle="|\son[a-z]+="|<iframe|<object|<embed/i, f);
    assert.doesNotMatch(
      world(s) ? s.replace(/<img src="https:\/\/i\.ytimg\.com\/vi\/[\w-]+\/hqdefault_live\.jpg"/g, '') : s,
      /<(?:script|img|link rel="(?:stylesheet|preload)")[^>]+(?:src|href)="(?:https?:)?\/\//,
      f,
    );
  }
});
it('structured data is valid and cannot close its own tag', () => {
  for (const [f, s] of html)
    for (const m of s.matchAll(/ld\+json">([\s\S]*?)<\/script\b[^>]*>/gi))
      assert.ok(JSON.parse(m[1])['@graph'].length && !m[1].includes('<'), f);
});
it('the code never turns text into markup or into code', () => {
  for (const [f, s] of js)
    assert.doesNotMatch(
      s,
      /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|DOMParser|createContextualFragment/,
      f,
    );
});
it('no key, no private address, no e-mail in what is published', () => {
  for (const f of all.filter((x) => /\.(html|js|json|css|txt|xml|webmanifest|svg)$/.test(x) && !x.includes('/v1/')))
    assert.doesNotMatch(
      readFileSync(f, 'utf8'),
      /ghp_|github_pat_|AKIA[A-Z\d]{16}|BEGIN [A-Z ]*PRIVATE KEY|Bearer [\w-]{16}|[\w.]+@(?:gmail|outlook|hotmail)\./,
      f,
    );
});
it('public data holds no onion address', () => {
  for (const f of all.filter((x) => /\/v1\/(?:events|ransomware|summary|victims)/.test(x)))
    assert.doesNotMatch(readFileSync(f, 'utf8'), /[a-z2-7]{56}\.onion/, f);
});
it('titles, descriptions, canonical links and languages are in order', () => {
  const seen = new Set();
  for (const [f, s] of html) {
    if (f.endsWith('404.html') || f.startsWith('dist/embed/')) continue;
    // An old address leads to a page that exists, and asks not to be indexed.
    const to = s.match(/http-equiv="refresh" content="0;url=([^"]+)"/)?.[1];
    if (to) {
      assert.ok(existsSync(`dist${to}index.html`) && s.includes('noindex'), f);
      continue;
    }
    const t = s.match(/<title>([^<]+)/)[1],
      c = s.match(/rel="canonical" href="([^"]+)/)[1];
    assert.ok(!seen.has(t), `${f}: title used twice, ${t}`);
    seen.add(t);
    assert.equal((s.match(/<h1\b/g) ?? []).length, 1, f);
    assert.equal(new URL(c).pathname, f.replace(/^dist/, '').replace('index.html', ''), f);
    for (const m of s.matchAll(/hreflang="(?:en|fr|ar)" href="([^"]+)/g))
      assert.ok(existsSync(`dist${new URL(m[1], 'http://x').pathname}index.html`), `${f}: ${m[1]}`);
  }
});
it('each exploited flaw and each group has its page in every language, and the site map lists it', () => {
  const read = (f) => JSON.parse(readFileSync(`dist/v1/${f}`, 'utf8')),
    map = readFileSync('dist/sitemap.xml', 'utf8'),
    flaws = read('vulns.json').vulns.filter((v) => v.k);
  assert.ok(flaws.length);
  for (const v of flaws)
    for (const d of ['vulnerabilities', 'fr/vulnerabilites', 'ar/vulnerabilities']) {
      const u = `/${d}/${v.c.toLowerCase()}/`;
      assert.ok(existsSync(`dist${u}index.html`), u);
      assert.ok(map.includes(`${u}</loc>`), u);
    }
  // The site map of search engines has its limits: 50,000 addresses, 50 MB.
  assert.ok(map.match(/<url>/g).length < 50000 && map.length < 50e6);
});
it('the page of a group gives figures, and names no victim', () => {
  const read = (f) => JSON.parse(readFileSync(`dist/v1/${f}`, 'utf8')),
    dir = readdirSync('dist/ransomware', { withFileTypes: true }).filter((d) => d.isDirectory());
  assert.ok(dir.length > 1);
  const names = [
    ...new Set(readdirSync('dist/v1/victims').flatMap((f) => read(`victims/${f}`).rows.flatMap((c) => [c[4], c[5]]))),
  ].filter((n) => n?.length > 9);
  assert.ok(names.length > 20);
  for (const d of dir) {
    const s = readFileSync(`dist/ransomware/${d.name}/index.html`, 'utf8').match(/<main[\s\S]*<\/main>/)[0];
    assert.match(s, /nobody has verified them all/);
    // The names of groups and countries are also those of a few organisations: only the free text is read.
    const free = [...s.matchAll(/<p lang="en"[^>]*>([^<]*)/g)].map((m) => m[1]).join(' ');
    for (const n of names) assert.ok(!free.includes(n), `${d.name}: ${n}`);
    assert.ok(!/ransomlook|ransomware\.live/i.test(s), d.name);
  }
});
it('no broken internal link', () => {
  for (const [f, s] of html)
    for (const m of s.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) assert.ok(existsSync(`dist${m[1]}`), `${f}: ${m[1]}`);
});
it('both languages say as much', async () => {
  const s = readFileSync('src/i18n/index.ts', 'utf8');
  for (const m of s.matchAll(/^ {2}(\w+): \[('(?:[^'\\]|\\.)*'), ('(?:[^'\\]|\\.)*')\]/gm))
    assert.deepEqual(
      [...m[2].matchAll(/\{\w+\}/g)].map(String).sort(),
      [...m[3].matchAll(/\{\w+\}/g)].map(String).sort(),
      m[1],
    );
});
test('a new picture of the guardian has a new address, so that no browser keeps the former one', async () => {
  const { GUARDIAN, GUARDIAN_S } = await import('../src/lib/poster.ts'),
    { createHash } = await import('node:crypto'),
    sum = (f) =>
      createHash('sha256')
        .update(readFileSync(new URL(`../public/hero/${f}`, import.meta.url)))
        .digest('hex');
  assert.equal(GUARDIAN.split('?v=')[1], sum('guardian.webp').slice(0, 8));
  assert.equal(GUARDIAN_S.split('?v=')[1], sum('guardian-s.webp').slice(0, 8));
});
