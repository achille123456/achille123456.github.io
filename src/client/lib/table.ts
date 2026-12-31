/** Filters and a list that grows on demand: the same behaviour in every module. The filters live in the address, so a view can be shared. */
import { calm, h } from './dom';
import { cap, num, roll, t } from './fmt';
export interface Field {
  id: string;
  label: string;
  options?: [string, string][];
  wide?: boolean;
  value?: string;
}
export function filters(fields: Field[], change: (v: Record<string, string>) => void) {
  const q = new URLSearchParams(location.search),
    get: Record<string, HTMLInputElement | HTMLSelectElement> = {},
    count = h('p', { class: 'count', role: 'status' });
  const el = h(
    'form',
    { class: 'filters', role: 'search', on: { submit: (e: Event) => e.preventDefault() } },
    fields.map((f) => {
      const c = f.options
        ? h(
            'select',
            { name: f.id },
            f.options.map(([v, n]) => h('option', { value: v }, n)),
          )
        : h('input', { name: f.id, type: 'search', autocomplete: 'off', spellcheck: 'false', maxlength: 120 });
      get[f.id] = c;
      const want = q.get(f.id) ?? f.value ?? '';
      c.value = want;
      if (c instanceof HTMLSelectElement && c.selectedIndex < 0) c.value = f.value ?? '';
      return h('label', { class: f.wide ? 'wide' : '' }, f.label, c);
    }),
    h(
      'button',
      {
        type: 'button',
        class: 'mini',
        on: {
          click: () => {
            for (const f of fields) get[f.id].value = f.value ?? '';
            go();
          },
        },
      },
      t('reset'),
    ),
    count,
  );
  const read = () => Object.fromEntries(Object.entries(get).map(([k, c]) => [k, c.value.trim()]));
  let timer = 0;
  const go = () => {
    const v = read(),
      p = new URLSearchParams();
    for (const f of fields) if (v[f.id] && v[f.id] !== (f.value ?? '')) p.set(f.id, v[f.id]);
    history.replaceState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}`);
    change(v);
  };
  el.addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = window.setTimeout(go, (e.target as Element).tagName === 'SELECT' ? 0 : 180);
  });
  return {
    el,
    read,
    set: (id: string, v: string) => {
      get[id].value = v;
      go();
    },
    count: (n: number, m: number) => (count.textContent = t('shown', { n: num(n), m: num(m) })),
    say: (s: string) => (count.textContent = s),
  };
}
/** Shows the first rows and a button for more: thousands of rows never all sit in the page. */
export function grow<T>(draw: (x: T) => Node, wrap: (rows: Node[]) => { el: Node; into: Element }, step = 50) {
  const el = h('div', { class: 'rows' });
  return {
    el,
    show(l: T[]) {
      if (!l.length) return el.replaceChildren(h('p', { class: 'empty' }, t('none')));
      let n = 0;
      const box = wrap([]),
        b = h('button', { type: 'button', class: 'moreb' });
      const more = () => {
        box.into.append(...l.slice(n, n + step).map(draw));
        n = Math.min(l.length, n + step);
        b.hidden = n >= l.length;
        b.textContent = t('more', { n: num(Math.min(step, l.length - n)) });
      };
      b.addEventListener('click', more);
      more();
      el.replaceChildren(box.el, b);
    },
  };
}
export const table =
  (heads: [string, string?][], stack = true) =>
  (rows: Node[]) => {
    const into = h('tbody', null, rows);
    return {
      el: h(
        'div',
        { class: 'scroll' },
        h(
          'table',
          { class: stack ? 'tb stack' : 'tb' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              heads.map(([n, c]) => h('th', { scope: 'col', class: c ?? '' }, n)),
            ),
          ),
          into,
        ),
      ),
      into,
    };
  };
export const hero = (...x: [cls: string, value: string, label: string, sub?: Node | string | null][]) =>
  h(
    'div',
    { class: 'hero' },
    x.map(([c, v, l, s]) =>
      h('div', { class: c }, h('span', null, cap(l)), roll(h('b', null, v), calm), s ? h('small', null, s) : null),
    ),
  );
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
