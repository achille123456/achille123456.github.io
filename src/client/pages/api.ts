/** What a machine can read here: files, formats, what was tested with which tool, and what was not. */
import { load } from '../lib/data';
import { fill, h } from '../lib/dom';
import { ago, num, t } from '../lib/fmt';
import { hero } from '../lib/table';
import type { Key } from '../../i18n';

const HOME = location.origin,
  FAST = (import.meta.env.PUBLIC_LIVE as string | undefined) || '';
type Row = [file: string, what: Key];
const JSONS: Row[] = [
    ['summary.json', 'ap_f_summary'],
    ['events.json', 'ap_f_events'],
    ['warning.json', 'ap_f_warning'],
    ['vulns.json', 'ap_f_vulns'],
    ['actors.json', 'ap_f_actors'],
    ['campaigns.json', 'ap_f_campaigns'],
    ['links.json', 'ap_f_links'],
    ['infra.json', 'ap_f_infra'],
    ['servers.json', 'ap_f_servers'],
    ['exposed.json', 'ap_f_exposed'],
    ['evolution.json', 'ap_f_evolution'],
    ['leaks.json', 'ap_f_leaks'],
    ['breaches.json', 'ap_f_breaches'],
    ['sectors.json', 'ap_f_sectors'],
    ['news.json', 'ap_f_news'],
  ],
  STIX: Row[] = [
    ['stix/reports.json', 'ap_f_sr'],
    ['stix/c2.json', 'ap_f_sc'],
    ['stix/vulnerabilities.json', 'ap_f_sv'],
  ],
  SIEM: Row[] = [
    ['siem/indicators.csv', 'ap_f_ic'],
    ['siem/indicators.ndjson', 'ap_f_in'],
    ['siem/vulnerabilities.csv', 'ap_f_vc'],
  ],
  FEEDS: Row[] = [
    ['warning.atom', 'ap_f_wa'],
    ['warning.feed.json', 'ap_f_wj'],
    ['leaks.atom', 'ap_f_la'],
  ];
const said = h('p', { class: 'vh', role: 'status' });
/** A line to copy. The text stays selectable for those whose browser refuses the clipboard. */
function line(text: string) {
  const b = h(
    'button',
    {
      type: 'button',
      class: 'mini',
      'aria-label': `${t('ap_copy')} ${text}`,
      on: {
        click: () =>
          void navigator.clipboard?.writeText(text).then(
            () => {
              b.textContent = said.textContent = t('i_copied');
              setTimeout(() => (b.textContent = t('ap_copy')), 1600);
            },
            () => {},
          ),
      },
    },
    t('ap_copy'),
  );
  return h('div', { class: 'cmd' }, h('code', { tabindex: 0 }, text), b);
}
const files = (rows: Row[]) =>
  h(
    'ul',
    { class: 'files' },
    ...rows.map(([f, k]) => h('li', null, h('a', { href: `/v1/${f}` }, h('code', null, f)), h('span', null, t(k)))),
  );
const steps = (...k: Key[]) => h('ol', { class: 'steps' }, ...k.map((x) => h('li', null, t(x))));
const proof = (ok: Key, not: Key, head: Key = 'ap_no') =>
  h(
    'ul',
    { class: 'proof' },
    h('li', { class: 'yes' }, h('b', null, t('ap_yes')), ' ', t(ok)),
    h('li', { class: 'no' }, h('b', null, t(head)), ' ', t(not)),
  );
const part = (id: string, title: string, ...x: (Node | null)[]) =>
  h('section', { class: 'sec part', id }, h('h2', null, title), ...x);

/** Reads one file and shows how it starts, so that its shape is seen before any code is written. */
function trial() {
  const pick = h('select', { 'aria-label': t('ap_file') }),
    box = h('pre', { class: 'peek', tabindex: 0, 'aria-label': t('ap_answer') }),
    info = h('p', { class: 'note', role: 'status' }, t('ap_try_s'));
  pick.append(...JSONS.map(([f]) => h('option', { value: f }, f)));
  pick.value = 'warning.json';
  const go = h(
    'button',
    {
      type: 'button',
      class: 'btn',
      on: {
        click: async () => {
          go.disabled = true;
          info.textContent = t('loading');
          try {
            const from = performance.now(),
              x = await load<unknown>(pick.value, { fresh: true });
            box.textContent = JSON.stringify(short(x), null, 2);
            info.textContent = t('ap_read', { n: num(Math.round(performance.now() - from)) });
          } catch {
            box.textContent = '';
            info.textContent = t('failed');
          }
          go.disabled = false;
        },
      },
    },
    t('ap_go'),
  );
  return h('div', { class: 'trial' }, h('div', { class: 'filters' }, pick, go), info, box);
}
/** The first item of each list, and long texts cut: the shape, not the content. */
function short(x: unknown, deep = 0): unknown {
  if (typeof x === 'string') return x.length > 140 ? `${x.slice(0, 140)}…` : x;
  if (!x || typeof x !== 'object') return x;
  if (deep > 4) return '…';
  if (Array.isArray(x))
    return x.length > 1 ? [short(x[0], deep + 1), `… +${x.length - 1}`] : x.map((y) => short(y, deep + 1));
  const l = Object.entries(x);
  return Object.fromEntries([
    ...l.slice(0, 14).map(([k, v]) => [k, short(v, deep + 1)]),
    ...(l.length > 14 ? [['…', `+${l.length - 14}`]] : []),
  ]);
}
export default async function (app: HTMLElement) {
  const top = h('div', null),
    base = `${HOME}/v1/`;
  app.replaceChildren(
    top,
    h(
      'nav',
      { class: 'toc', 'aria-label': t('ap_toc') },
      ...(
        [
          ['json', 'JSON'],
          ['stix', 'STIX 2.1'],
          ['taxii', 'TAXII 2.1'],
          ['misp', 'MISP'],
          ['opencti', 'OpenCTI'],
          ['siem', 'SIEM'],
          ['feeds', 'Atom, JSON Feed'],
          ['rules', t('ap_rules')],
        ] as const
      ).map(([id, x]) => h('a', { class: 'btn', href: `#${id}` }, x)),
    ),
    part(
      'json',
      t('ap_json'),
      h('p', null, t('ap_json_s')),
      line(`curl -s ${base}summary.json`),
      files(JSONS),
      h('h3', null, t('ap_try')),
      trial(),
    ),
    part('stix', 'STIX 2.1', h('p', null, t('ap_stix_s')), files(STIX), proof('ap_stix_ok', 'ap_stix_no', 'ap_note')),
    part(
      'taxii',
      'TAXII 2.1',
      h('p', null, t('ap_taxii_s')),
      line(`curl -sO ${HOME}/taxii.mjs`),
      line('node taxii.mjs'),
      line('http://127.0.0.1:6100/taxii2/'),
      proof('ap_taxii_ok', 'ap_taxii_no', 'ap_note'),
    ),
    part(
      'misp',
      'MISP',
      h('p', null, t('ap_misp_s')),
      line(`${base}misp`),
      steps('ap_misp_1', 'ap_misp_2', 'ap_misp_3'),
      proof('ap_misp_ok', 'ap_misp_no'),
    ),
    part(
      'opencti',
      'OpenCTI',
      h('p', null, t('ap_octi_s')),
      steps('ap_octi_1', 'ap_octi_2'),
      proof('ap_octi_ok', 'ap_octi_no'),
    ),
    part(
      'siem',
      'SIEM',
      h('p', null, t('ap_siem_s')),
      files(SIEM),
      line(`curl -s ${base}siem/indicators.ndjson -o tellurion.ndjson`),
      proof('ap_siem_ok', 'ap_siem_no'),
    ),
    part('feeds', 'Atom, JSON Feed', h('p', null, t('ap_feeds_s')), files(FEEDS)),
    part(
      'rules',
      t('ap_rules'),
      h(
        'ul',
        { class: 'dots' },
        ...(['ap_r1', 'ap_r2', 'ap_r3', 'ap_r4', 'ap_r5'] as const).map((k) => h('li', null, t(k))),
        h(
          'li',
          null,
          t('ap_r6'),
          ' ',
          h(
            'a',
            {
              href: '#credits',
              on: { click: () => document.querySelector('.foot details')?.setAttribute('open', '') },
            },
            t('credits'),
          ),
        ),
      ),
      FAST ? h('p', null, t('ap_fast')) : null,
      FAST ? line(`${FAST}/v1/`) : null,
    ),
    said,
  );
  const figures = (known: string, last: string) =>
    fill(
      top,
      hero(
        ['c2', known, t('ap_h1')],
        ['kev', num(JSONS.length + STIX.length + SIEM.length + FEEDS.length), t('ap_h2')],
        ['attack', last, t('ap_h3')],
        ['incident', t('ap_h4v'), t('ap_h4')],
      ),
    );
  // Drawn at once with dashes, so that nothing moves when the figures arrive. The page is useful without them.
  figures('–', '–');
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  const S = await load<{ at: string; kpi: { indicators: number } }>('summary.json').catch(() => null);
  if (S) figures(num(S.kpi.indicators), ago(S.at));
}
