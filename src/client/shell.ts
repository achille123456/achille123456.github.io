import { stateOf } from '../../pipeline/state.mjs';
import { countVisit } from '../lib/visits';
import { load, watch, type Summary } from './lib/data';
import { $, calm } from './lib/dom';
import { ago, lang, pct, t, when } from './lib/fmt';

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
  $('[data-h="n"]', badge)!.textContent = `${t('sources')} : ${pct(good / (l.length || 1))}`;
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

// ── search: its code and its index are only fetched when it is opened ──
const seek = () => void import('./seek').then((m) => m.open());
$('#find')?.addEventListener('click', seek);
$('#find2')?.addEventListener('click', seek);
$('#set')?.addEventListener('click', () => void import('./settings').then((m) => m.open()));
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
countVisit();
