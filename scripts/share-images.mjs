// Share images: node scripts/share-images.mjs http://localhost:4321  (needs Playwright; run once, commit public/og)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const base = process.argv[2] ?? 'http://localhost:4321',
  LANGS = ['en', 'fr'];
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
await Promise.all(
  LANGS.map(async (l) => {
    const p = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
    await p.goto(`${base}/${l === 'en' ? '' : l + '/'}`);
    await p.addStyleTag({
      content: `
    header{position:absolute!important;inset:26px 34px auto!important;background:none!important;z-index:3}header nav,header details,header .lang,.side,.time,.tools,.tick,.deck,.acts,.find,.layers,.brief,.say,main>:not(.obs):not(:has(.obs)),footer{display:none!important}
    .stage{inset:0 -40px 0 330px!important}.obs{block-size:630px!important;min-block-size:0!important;margin:0!important;position:fixed!important;inset:0;grid-template:630px/520px 1fr!important}
    .intro{background:none!important;justify-content:center;padding-inline:56px 0!important;overflow:visible!important}.intro h1{font-size:70px!important;line-height:1.04}`,
    });
    await p.waitForTimeout(7000);
    await p.screenshot({ path: `public/og/${l}.png` });
    await p.close();
  }),
);
await browser.close();
