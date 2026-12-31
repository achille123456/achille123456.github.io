import { stateOf } from '../../pipeline/state.mjs';
import { path } from '../i18n';
import { countVisit } from '../lib/visits';
import { load, watch, type Summary } from './lib/data';
import { likes } from './lib/prefs';
import { $, calm } from './lib/dom';
import { ago, lang, pct, t, when } from './lib/fmt';
import { music } from './music';

document.documentElement.classList.toggle('still', calm);

// ── clocks ──
const clocks = [...document.querySelectorAll<HTMLElement>('.clock')].map(
    (el) => [el, new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium', timeZone: el.dataset.z })] as const,
  ),
  today = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' }),
  tick = () => {
    const now = new Date();
    clocks.forEach(([el, f]) => (el.textContent = f.format(now)));
    document.querySelectorAll('[data-day]').forEach((el) => (el.textContent = today.format(now)));
  };
tick();
setInterval(tick, 1000);

// ── the other language opens the same page, on the same item and with the same filters ──
// What was typed stays here: in an address it would reach the server.
document.querySelectorAll<HTMLAnchorElement>('a[hreflang]').forEach((a) =>
  a.addEventListener('click', () => {
    const q = new URLSearchParams(location.search);
    q.delete('q');
    a.search = `${q}`;
    a.hash = location.hash;
  }),
);

// ── state of the sources, in the header of every page ──
const badge = $('#health');
let last: Summary | null = null;
function health() {
  if (!badge || !last) return;
  const l = (last.srcs ?? []).map(([, every, ok, err, runs]) => stateOf({ every, ok, err: err ? 'x' : '', runs })),
    good = l.filter((x) => x === 'on' || x === 'link').length,
    age = Date.now() - Date.parse(last.at);
  // The colour follows the age of the data first: a perfect score three hours ago says nothing about now.
  badge.dataset.s =
    age > 864e5 || good < l.length / 2 ? 'stale' : age > 75 * 6e4 || good < l.length * 0.8 ? 'late' : 'on';
  $('[data-h="n"]', badge)!.textContent = `${t('h_coll')} : ${pct(good / (l.length || 1))}`;
  $('[data-h="t"]', badge)!.textContent = ago(last.at);
  const bar = $('#status')!,
    say = (k: string, v: string) => ($(`[data-f="${k}"]`, bar)!.textContent = v),
    s = badge.dataset.s as 'on' | 'late' | 'stale';
  bar.dataset.s = s;
  say('ok', t(s === 'on' ? 'h_ok' : `h_${s}`));
  say('at', t('h_at', { t: when(last.at) }));
  say('src', good === l.length ? t('h_all') : t('h_miss', { n: l.length - good, m: l.length }));
  badge.title = `${t('h_srcs', { n: good, m: l.length })}\n${t('h_last', { t: ago(last.at) })}`;
}
if (badge) {
  load<Summary>('summary.json').then(
    (s) => ((last = s), health()),
    () => ($('[data-h="t"]', badge)!.textContent = t('h_nosrc')),
  );
  watch<Summary>('summary.json', (s) => ((last = s), health()));
  setInterval(health, 6e4);
}

// ── menu ──
const burger = $('#more')!,
  nav = $('#nav')!;
burger.addEventListener('click', () => burger.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !nav.classList.contains('open')) return;
  nav.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
  burger.focus();
});

// The open page is always in sight in the menu, even on a short screen.
const now = $('[aria-current="page"], .here', nav);
if (now && now.offsetTop + now.offsetHeight > nav.clientHeight) nav.scrollTop = now.offsetTop - nav.clientHeight / 2;

// ── bell: nothing is fetched for a reader who follows nothing ──
const bell = () => import('./bell');
$('#bell')?.addEventListener('click', () => void bell().then((m) => m.open()));
let rules = false;
try {
  rules = /"rules":\[\{/.test(localStorage.getItem('tellurion.shelf') ?? '');
} catch {}
if (rules) setTimeout(() => void bell().then((m) => m.start().catch(() => {})), 1200);

// ── search: its code and its index are only fetched when it is opened ──
const seek = () => void import('./seek').then((m) => m.open());
$('#find')?.addEventListener('click', seek);
$('#find2')?.addEventListener('click', seek);
$('#set')?.addEventListener('click', () => void import('./settings').then((m) => m.open()));
// ── one-letter shortcuts, unless the reader turned them off ──
let after = 0;
addEventListener('keydown', (e) => {
  const root = document.documentElement;
  if (e.key === 'Escape' && root.classList.contains('show') && !document.querySelector('dialog[open]'))
    return void import('./palette').then((m) => m.present());
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || likes('keys') === '0') return;
  if (
    (e.target as Element).closest?.('input, select, textarea, [contenteditable]') ||
    document.querySelector('dialog[open]')
  )
    return;
  const k = e.key.toLowerCase(),
    second = Date.now() - after < 1500;
  after = 0;
  if (second) return void import('./palette').then((m) => m.PLACES[k] && location.assign(path(lang, m.PLACES[k])));
  if (k === 'g') after = Date.now();
  else if (k === '?') void import('./palette').then((m) => m.help());
  else if (k === 'n') void bell().then((m) => m.open());
  else if (k === 'f') void import('./palette').then((m) => m.present());
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.documentElement.classList.contains('show'))
    void import('./palette').then((m) => m.present());
});
addEventListener('keydown', (e) => {
  const busy = (e.target as Element).closest?.('input, select, textarea, [contenteditable]');
  if (
    (e.key === '/' && !busy && !e.ctrlKey && !e.metaKey && !e.altKey) ||
    (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))
  ) {
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    seek();
  }
});

/** A soft light follows the mouse over the panels. */
addEventListener(
  'pointermove',
  (e) => {
    const f =
      e.pointerType === 'mouse' &&
      (e.target as Element).closest?.<HTMLElement>('.fig, .hero div, .card, .pane, .tiles li, .box');
    if (!f) return;
    const b = f.getBoundingClientRect();
    f.style.setProperty('--mx', `${Math.round(e.clientX - b.left)}px`);
    f.style.setProperty('--my', `${Math.round(e.clientY - b.top)}px`);
  },
  { passive: true },
);
if ($('#sky')) void import('./scene');
music();
countVisit();
