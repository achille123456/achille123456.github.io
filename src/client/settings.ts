import { calm, h } from './lib/dom';
import { dialog } from './lib/events';
import { t } from './lib/fmt';
import { likes, prefer } from './lib/prefs';

const choice = (title: string, sub: string, now: string, opts: [string, string][], pick: (v: string) => void) => {
  const all = opts.map(([v, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(v === now), on: { click: () => set(v) } }, label),
  );
  const set = (v: string) => {
    all.forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === v)));
    pick(v);
  };
  return h(
    'div',
    { class: 'pref' },
    h('p', null, h('b', null, title), sub ? h('small', null, sub) : null),
    h('div', { class: 'seg', role: 'group', 'aria-label': title }, all),
  );
};
export const open = () => {
  const moving = matchMedia('(prefers-reduced-motion: reduce)').matches;
  dialog(
    t('set'),
    choice(
      t('set_anim'),
      t('set_anim_s'),
      calm ? '1' : '0',
      [
        ['0', t('set_on')],
        ['1', t('set_off')],
      ],
      (v) => {
        prefer('calm', v);
        if (!moving) location.reload();
      },
    ),
    choice(
      t('set_view'),
      '',
      likes('view') ?? 'flat',
      [
        ['flat', t('v_flat')],
        ['globe', t('v_globe')],
      ],
      (v) => {
        prefer('view', v);
        // On the home page the change shows at once.
        const b = document.querySelector<HTMLElement>('#shape');
        if (b && (b.getAttribute('aria-pressed') === 'true') !== (v === 'globe')) b.click();
      },
    ),
    choice(
      t('set_keys'),
      t('set_keys_s'),
      likes('keys') === '0' ? '0' : '1',
      [
        ['1', t('set_on')],
        ['0', t('set_off')],
      ],
      (v) => prefer('keys', v),
    ),
    h('p', { class: 'note' }, t('set_note')),
  );
};
