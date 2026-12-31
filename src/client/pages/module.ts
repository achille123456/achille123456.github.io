import { h, $, fill } from '../lib/dom';
import { t } from '../lib/fmt';
const app = $('#app')!;
const pages = {
  incidents: () => import('./incidents'),
  sectors: () => import('./sectors'),
  warning: () => import('./warning'),
  ransomware: () => import('./ransomware'),
  leaks: () => import('./leaks'),
  vulns: () => import('./vulns'),
  actors: () => import('./actors'),
  ioc: () => import('./ioc'),
  analytics: () => import('./analytics'),
  ips: () => import('./ips'),
  news: () => import('./news'),
  data: () => import('./api'),
  reports: () => import('./reports'),
  region: () => import('./region'),
  ot: () => import('./ot'),
  supply: () => import('./supply'),
  graph: () => import('./graph'),
  campaigns: () => import('./campaigns'),
  matrix: () => import('./matrix'),
  malware: () => import('./malware'),
  algeria: () => import('./algeria'),
  situation: () => import('./situation'),
  copilot: () => import('./copilot'),
  watch: () => import('./watch'),
  zeroday: () => import('./zeroday'),
  phishing: () => import('./phishing'),
  evolution: () => import('./evolution'),
  servers: () => import('./servers'),
  exposure: () => import('./exposure'),
  cloud: () => import('./themes'),
  mobile: () => import('./themes'),
  sbom: () => import('./sbom'),
  country: () => import('./country'),
};
async function start() {
  try {
    await (await pages[app.dataset.page as keyof typeof pages]()).default(app);
  } catch (e) {
    console.error(e);
    fill(
      app,
      h(
        'div',
        { class: 'rows' },
        h(
          'div',
          { class: 'wait' },
          t('failed'),
          h('button', { type: 'button', class: 'mini', on: { click: start } }, t('retry')),
        ),
      ),
    );
  }
}
void start();
