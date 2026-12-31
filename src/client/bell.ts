/** The bell of the header: what the reader's rules found in the last seven days. Loaded only when there are rules, or on demand. */
import { path } from '../i18n';
import { load, watch } from './lib/data';
import { $, h, safeUrl } from './lib/dom';
import { dialog, groupName } from './lib/events';
import { ago, lang, num, t } from './lib/fmt';
import { likes } from './lib/prefs';
import { known, level, match, unread, type Beat, type Level } from './lib/rules';
import { onShelf, put, shelf } from './lib/shelf';
import { words } from './lib/words';

export const w = words({
  title: ['Alerts from my watch', 'Alertes de ma veille'],
  none: ['Nothing new since the last time.', 'Rien de nouveau depuis la dernière fois.'],
  empty: [
    'You follow nothing yet. Choose groups, countries, sectors, flaws or keywords and this bell will tell you what is new.',
    'Vous ne suivez encore rien. Choisissez des groupes, pays, secteurs, failles ou mots-clés : cette cloche vous dira ce qui est nouveau.',
  ],
  go: ['Set up my watch', 'Configurer ma veille'],
  all: ['Open my watch', 'Ouvrir ma veille'],
  ack: ['Mark all as read', 'Tout marquer comme lu'],
  one: ['Mark as read: {t}', 'Marquer comme lu : {t}'],
  l0: ['Information', 'Information'],
  l1: ['To watch', 'Surveillance'],
  l2: ['High', 'Élevé'],
  l3: ['Critical', 'Critique'],
  bell: ['Alerts from my watch: {n} new', 'Alertes de ma veille : {n} nouvelle(s)'],
  fresh: ['{n} new alert(s) from your watch', '{n} nouvelle(s) alerte(s) de votre veille'],
  changed: ['status changed', 'statut modifié'],
  more: ['and {n} more for {r}', 'et {n} de plus pour {r}'],
});
export const title = (b: Beat) =>
  b.x ??
  (b.g ? (b.who ? t('claim_v', { g: groupName(b.g), v: b.who }) : t('claim', { g: groupName(b.g) })) : (b.who ?? b.id));
export const lev = (l: Level) => h('span', { class: `lv l${l}` }, w(`l${l}`));
export const beats = (fresh = false) => load<{ at: string; since: string; rows: Beat[] }>('pulse.json', { fresh });
let rows: Beat[] = [];
const found = () => match(shelf().rules, rows);
export const news = () => unread(found(), shelf().done);
export function read(l: ReturnType<typeof news>) {
  const ack = new Date().toISOString();
  put((s) => {
    s.done = [
      ...l.map(({ b, r, l: n }) => ({
        id: b.id,
        r: r.map((x) => x.n).join(', '),
        t: title(b),
        l: n,
        at: known(b),
        ack,
      })),
      ...s.done,
    ];
  });
}
/** The sheet of an event lives on the page of incidents. */
export const where = (b: Beat) =>
  `${path(lang, 'incidents')}?p=45&q=${encodeURIComponent((b.cve?.[0] ?? b.who ?? b.x ?? '').slice(0, 60))}`;
const button = $('#bell');
let before = 0;
function count(tell = false) {
  if (!button) return;
  const n = news().length,
    b = $('b', button)!;
  b.hidden = !n;
  b.textContent = n > 99 ? '99+' : num(n);
  button.setAttribute('aria-label', w('bell', { n }));
  if (tell && n > before) {
    toast(w('fresh', { n: num(n - before) }));
    if (likes('notify') === '1' && 'Notification' in window && Notification.permission === 'granted')
      new Notification('Tellurion', {
        body: w('fresh', { n: num(n - before) }),
        tag: 'tellurion',
        icon: '/icon-192.png',
      });
  }
  before = n;
}
function toast(text: string) {
  const el = h('button', { type: 'button', class: 'toast', on: { click: () => (el.remove(), void open()) } }, text),
    live = $('#say')!;
  live.append(el);
  setTimeout(() => el.remove(), 9000);
}
let started: Promise<void> | null = null;
export const start = () =>
  (started ??= beats().then((x) => {
    rows = x.rows;
    count();
    onShelf(() => count());
    watch<{ at: string; rows: Beat[] }>('pulse.json', (y) => {
      rows = y.rows;
      count(true);
    });
  }));
export async function open() {
  await start().catch(() => (started = null));
  const s = shelf(),
    l = news();
  if (!s.rules.length)
    return void dialog(
      w('title'),
      h('p', null, w('empty')),
      h('p', { class: 'go' }, h('a', { href: path(lang, 'watch') }, w('go'))),
    );
  // A gang that publishes forty names in a day makes one block, not forty lines.
  const by = Map.groupBy(l, (x) => x.r[0].id),
    list = h('ul', { class: 'bells' });
  for (const g of by.values()) {
    for (const x of g.slice(0, 4))
      list.append(
        h(
          'li',
          null,
          lev(x.l),
          h('a', { href: safeUrl(where(x.b)) }, title(x.b)),
          h(
            'small',
            null,
            [x.r.map((r) => r.n).join(', '), ago(known(x.b)), x.b.was ? w('changed') : ''].filter(Boolean).join(' · '),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'x',
              'aria-label': w('one', { t: title(x.b) }),
              on: { click: () => (read([x]), void open()) },
            },
            '✓',
          ),
        ),
      );
    if (g.length > 4)
      list.append(
        h(
          'li',
          { class: 'rest' },
          h('a', { href: path(lang, 'watch') }, w('more', { n: num(g.length - 4), r: g[0].r[0].n })),
        ),
      );
  }
  dialog(
    w('title'),
    l.length ? list : h('p', { class: 'note' }, w('none')),
    h(
      'p',
      { class: 'go' },
      h('a', { href: path(lang, 'watch') }, w('all')),
      l.length
        ? h('button', { type: 'button', class: 'mini', on: { click: () => (read(l), void open()) } }, w('ack'))
        : null,
    ),
  );
}
export { found, level };
