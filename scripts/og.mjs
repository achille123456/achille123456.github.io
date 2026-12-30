/** Pictures shown when a page is shared (1200 × 630), taken from the real globe. Run after "npm run build": they change rarely, so they are kept in the repository. */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { serve } from './serve.mjs';

const TEXT = {
  en: [
    'The world under attack, as it is really observed',
    'Ransomware claims, malicious IPs, exploited flaws, state-linked groups. Every source named.',
  ],
  fr: [
    'Le monde attaqué, tel qu’on l’observe vraiment',
    'Rançongiciels, IP malveillantes, failles exploitées, groupes liés à des États. Chaque source est citée.',
  ],
};
const s = await serve(4399),
  b = await chromium.launch();
await mkdir('public/og', { recursive: true });
for (const [lang, [title, sub]] of Object.entries(TEXT)) {
  const c = await b.newContext({ viewport: { width: 1200, height: 630 }, bypassCSP: true }),
    p = await c.newPage();
  await p.goto(`http://localhost:4399/${lang === 'fr' ? 'fr/' : ''}`);
  await p.addStyleTag({
    content: `.top,.left,.right,.ctrl,.dock,.flash,.below,footer{display:none!important}.stage,#gl,#hit{position:fixed!important;inset:0!important;width:1200px!important;height:630px!important;max-width:none!important}#hit{--pad-l:560px!important;--pad-r:0px!important;--pad-t:20px!important;--pad-b:20px!important}
  .og{position:fixed;inset:0;z-index:99;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between;color:#e8eefc;background:linear-gradient(90deg,#04060d 26%,#04060dcc 46%,#04060d00 66%)}
  .og b{display:flex;align-items:center;gap:18px;font-size:40px;font-stretch:118%;font-weight:660}.og strong{font-size:62px;line-height:1.06;font-stretch:118%;font-weight:660;letter-spacing:-.025em;max-width:660px;text-wrap:balance}.og span{font-size:24px;line-height:1.35;color:#b7c4dd;max-width:560px}`,
  });
  await p.evaluate(
    ([title, sub]) => {
      const o = document.createElement('div'),
        add = (t, x) => {
          const e = document.createElement(t);
          e.textContent = x;
          o.append(e);
        };
      o.className = 'og';
      add('b', 'Tellurion');
      const logo = new Image(68, 68);
      logo.src = '/icon.svg';
      o.firstChild.prepend(logo);
      add('strong', title);
      add('span', sub);
      document.body.append(o);
      dispatchEvent(new Event('resize'));
    },
    [title, sub],
  );
  await p.waitForTimeout(9000);
  await writeFile(
    `public/og/${lang}.png`,
    await sharp(await p.screenshot())
      .png({ palette: true, quality: 90 })
      .toBuffer(),
  );
  await c.close();
}
await b.close();
s.close();
