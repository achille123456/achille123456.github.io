import { countVisit } from '../lib/visits';
import { $ } from './lib/dom';
const clock = $('.clock')!,
  tick = () => (clock.textContent = `${new Date().toISOString().slice(11, 19)} UTC`);
tick();
setInterval(tick, 1000);
const burger = $('.burger')!,
  nav = $('#nav')!;
burger.addEventListener('click', () => burger.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !nav.classList.contains('open')) return;
  nav.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
  burger.focus();
});
/** A soft light follows the mouse over the panels. */
addEventListener(
  'pointermove',
  (e) => {
    const f = e.pointerType === 'mouse' && (e.target as Element).closest?.<HTMLElement>('.fig, .hero div, .card');
    if (!f) return;
    const b = f.getBoundingClientRect();
    f.style.setProperty('--mx', `${Math.round(e.clientX - b.left)}px`);
    f.style.setProperty('--my', `${Math.round(e.clientY - b.top)}px`);
  },
  { passive: true },
);
if ($('#sky')) void import('./scene');
countVisit();
