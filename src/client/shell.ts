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
countVisit();
