/** Pictures shown when a page is shared (1200 × 630), taken from the real globe. Run after "npm run build": they change rarely, so they are kept in the repository. */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { serve } from './serve.mjs';

const TEXT = {
  en: [
    'Global Cyber Threat Intelligence Center',
    'Ransomware, malicious IPs, exploited flaws, threat actors. Real data, every source named.',
    'Algerian project',
  ],
  fr: [
    'Global Cyber Threat Intelligence Center',
    'Rançongiciels, IP malveillantes, failles exploitées, groupes de menace. Données réelles, dates et limites indiquées.',
    'Projet algérien',
  ],
  ar: [
    'المركز العالمي لاستخبارات التهديدات السيبرانية',
    'برمجيات الفدية وعناوين IP الخبيثة والثغرات المستغلة وجهات التهديد. بيانات حقيقية، مع ذكر تواريخها وحدودها.',
    'مشروع جزائري',
  ],
};
const s = await serve(4399),
  b = await chromium.launch();
await mkdir('public/og', { recursive: true });
for (const [lang, [title, sub, from]] of Object.entries(TEXT)) {
  const c = await b.newContext({ viewport: { width: 1200, height: 630 }, bypassCSP: true }),
    p = await c.newPage();
  await p.goto(`http://localhost:4399/${lang === 'en' ? '' : `${lang}/`}`);
  await p.addStyleTag({
    content: `.top,.rail,.tabs,.skip,.tiles,.alerts,.decks,.slim,#desk,.theatre>header,.theatre::after,.time,.layers,.status,.ctrl,.aim,.flash,.below,footer{display:none!important}body{display:block!important}.pane{animation:none!important;overflow:visible!important;container:none!important;position:static!important}.stage,#gl,#hit{position:fixed!important;inset:0!important;width:1200px!important;height:630px!important;max-width:none!important}#hit{--pad-l:560px!important;--pad-r:0px!important;--pad-t:20px!important;--pad-b:20px!important}
  .og{position:fixed;inset:0;z-index:99;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between;color:#e9f0ec;background:linear-gradient(90deg,#060807 26%,#060807cc 46%,#06080700 66%)}
  .og b{display:flex;align-items:center;gap:18px;font-size:40px;font-weight:660}.og strong{font-size:62px;line-height:1.06;font-weight:660;letter-spacing:-.025em;max-width:660px;text-wrap:balance}.og em{display:flex;align-items:center;gap:18px;font-style:normal;font-size:24px;font-weight:600}.og em img{border-radius:5px}.og span{font-size:24px;line-height:1.35;color:#bbc7bf;max-width:560px}.og[dir=rtl]{background:linear-gradient(270deg,#060807 26%,#060807cc 46%,#06080700 66%)}.og[dir=rtl] strong{letter-spacing:0!important;line-height:1.3;font-size:54px}`,
  });
  await p.evaluate(
    ([title, sub, from]) => {
      const o = document.createElement('div'),
        add = (t, x) => {
          const e = document.createElement(t);
          e.textContent = x;
          o.append(e);
        };
      o.className = 'og';
      // The globe keeps its place: only the text turns.
      o.dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
      add('b', 'Tellurion');
      const logo = new Image(68, 68);
      logo.src = '/icon.svg';
      o.firstChild.prepend(logo);
      add('strong', title);
      add('span', sub);
      add('em', from);
      const flag = new Image(66, 44);
      flag.src = '/flag-dz.svg';
      o.lastChild.prepend(flag);
      document.body.append(o);
      dispatchEvent(new Event('resize'));
    },
    [title, sub, from],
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
