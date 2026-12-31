/**
 * The graph of correlations. One thing in the middle, what it is tied to around it, and the full list below with the
 * source, the date and the confidence of every link. The drawing never says more than the list.
 */
import type { Key } from '../../i18n';
import { $, calm, fill, h, onWidth, out, s } from '../lib/dom';
import { meter } from '../lib/events';
import { colon, ago, num, t } from '../lib/fmt';
import {
  chain,
  dated,
  gather,
  howTag,
  idOf,
  kindName,
  label,
  links,
  origin,
  other,
  sheet,
  verb,
  type How,
  type Item,
  type Kind,
  type Tie,
} from '../lib/links';
import { MARK } from '../lib/marks';
import { saver } from '../lib/save';
import { fold, grow, table } from '../lib/table';
import { ties } from '../lib/stix';

const ORDER: Kind[] = ['a', 'g', 'k', 'r', 'm', 'v', 't', 'i', 'o', 'p', 'd', 's', 'c'];
interface Dot {
  x: number;
  y: number;
  item: Item;
  w: number;
  fixed?: boolean;
}
/** A long name on two lines, cut between words. The full one is in the side panel and in the list. */
function fold2(text: string, cut: number) {
  if (text.length <= cut) return [text];
  // Cut between words only: what is drawn must be part of the full name that is read aloud.
  const w = text.split(' '),
    line = (l: string) => {
      while (w.length && (!l || `${l} ${w[0]}`.length <= cut)) l = l ? `${l} ${w.shift()}` : w.shift()!;
      return l;
    },
    a = line('');
  return w.length ? [`${a} `, line('')] : [a];
}
export default async function (app: HTMLElement) {
  const W = await links();
  $('#stamp')!.textContent =
    `${t('lk_size', { n: num(W.items.length), m: num(W.count) })} · ${t('updated', { t: ago(W.at) })}`;
  const q = new URLSearchParams(location.search),
    start = W.get(q.get('n') ?? '') ?? W.get('a:G0032') ?? W.items[0];
  let focus = start,
    goal: Item | null = W.get(q.get('to') ?? '') ?? null,
    open = new Set<number>(),
    zoom = 1,
    shift = [0, 0];
  const off = new Set<Kind>(),
    past: Item[] = [];

  // ── choosing what is in the middle ──────────────────────────────────────
  const names = W.items.map((x) => fold(`${label(x)} ${x.key} ${x.kind === 'v' ? x.name : ''}`));
  const picker = (text: string, put: (x: Item) => void, id: string) => {
    const list = h('ul', { class: 'sug', id, role: 'listbox', hidden: true }),
      box = h('input', {
        type: 'search',
        role: 'combobox',
        'aria-expanded': 'false',
        'aria-controls': id,
        'aria-autocomplete': 'list',
        autocomplete: 'off',
        spellcheck: 'false',
        maxlength: 120,
        placeholder: t('lk_ph'),
      });
    let hits: Item[] = [],
      at = -1;
    const shut = () => {
      list.hidden = true;
      box.setAttribute('aria-expanded', 'false');
      box.removeAttribute('aria-activedescendant');
    };
    const take = (x: Item) => {
      box.value = '';
      shut();
      put(x);
    };
    const mark = (i: number) => {
      list.children[at]?.setAttribute('aria-selected', 'false');
      at = (i + hits.length) % hits.length;
      list.children[at].setAttribute('aria-selected', 'true');
      list.children[at].scrollIntoView({ block: 'nearest' });
      box.setAttribute('aria-activedescendant', `${id}-${at}`);
    };
    box.addEventListener('input', () => {
      const w = fold(box.value.trim());
      if (w.length < 2) return shut();
      hits = [];
      for (let i = 0; i < names.length; i++) if (names[i].includes(w)) hits.push(W.items[i]);
      hits.sort(
        (a, b) =>
          Number(names[b.i].startsWith(w)) - Number(names[a.i].startsWith(w)) ||
          ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) ||
          b.deg - a.deg,
      );
      hits = hits.slice(0, 12);
      at = -1;
      list.replaceChildren(
        ...(hits.length
          ? hits.map((x, i) =>
              h(
                'li',
                {
                  role: 'option',
                  id: `${id}-${i}`,
                  'aria-selected': 'false',
                  on: { mousedown: (e: Event) => (e.preventDefault(), take(x)) },
                },
                mark2(x.kind),
                h('span', null, label(x)),
                h('small', null, kindName(x.kind)),
              ),
            )
          : [h('li', { role: 'option', 'aria-disabled': 'true' }, t('q_none', { q: box.value.trim() }))]),
      );
      list.hidden = false;
      box.setAttribute('aria-expanded', 'true');
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') shut();
      if (list.hidden || !hits.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        mark(at + (e.key === 'ArrowDown' ? 1 : -1));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        take(hits[Math.max(0, at)]);
      }
    });
    box.addEventListener('blur', shut);
    return h('div', { class: 'picker' }, h('label', null, h('span', null, text), box), list);
  };
  const mark2 = (k: Kind) =>
    s('svg', { class: `mk k-${k}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: MARK[k] }));

  // ── filters ─────────────────────────────────────────────────────────────
  const how = h(
      'select',
      { name: 'h' },
      [
        ['', t('all')],
        ['doc', t('lk_h_doc')],
        ['match', t('lk_f_match')],
        ['claim', t('lk_f_claim')],
      ].map(([v, n]) => h('option', { value: v }, n)),
    ),
    sure = h(
      'select',
      { name: 'c' },
      [
        ['0', t('all')],
        ['50', '≥ 50'],
        ['70', '≥ 70'],
        ['85', '≥ 85'],
      ].map(([v, n]) => h('option', { value: v }, n)),
    );
  how.value = q.get('h') ?? '';
  sure.value = q.get('c') ?? '0';
  if (how.selectedIndex < 0) how.value = '';
  if (sure.selectedIndex < 0) sure.value = '0';
  // Nature keeps what is at least as solid: a match is still shown beside documented links, a claim only on demand.
  const LET: Record<string, How[]> = {
    '': ['doc', 'match', 'claim'],
    doc: ['doc'],
    match: ['doc', 'match'],
    claim: ['claim'],
  };
  const ok = (e: Tie) => LET[how.value].includes(e.how) && e.conf >= Number(sure.value);
  const keep = (e: Tie, x: Item) => ok(e) && !off.has(other(e, x).kind);
  const kinds = h('div', { class: 'kinds', role: 'group', 'aria-label': t('lk_kinds') });
  for (const el of [how, sure]) el.addEventListener('change', () => draw());

  // ── drawing ─────────────────────────────────────────────────────────────
  const stage = h('div', { class: 'web' }),
    side = h('aside', { class: 'about', 'aria-live': 'polite' }),
    list = h('section', { class: 'sec' }),
    route = h('div', { class: 'route', role: 'status' }),
    trail = h('nav', { class: 'trail', 'aria-label': t('lk_trail') });
  let width = 0,
    chosen: Item = focus;

  /** The nearest things of each kind, so that a hundred techniques never hide the only campaign. */
  function crowd(x: Item, room: number) {
    const by = new Map<Kind, ReturnType<typeof gather>>();
    for (const g of gather(
      W.of(x).filter((e) => keep(e, x)),
      x,
    ))
      (by.get(g.y.kind) ?? by.set(g.y.kind, []).get(g.y.kind)!).push(g);
    const lists = ORDER.map((k) => by.get(k)).filter((l) => !!l),
      out: Item[] = [];
    for (let i = 0; out.length < room && lists.some((l) => l.length > i); i++)
      for (const l of lists) if (l[i] && out.length < room && !out.includes(l[i].y)) out.push(l[i].y);
    return out;
  }
  function draw() {
    const p = new URLSearchParams({ n: idOf(focus) });
    if (goal) p.set('to', idOf(goal));
    if (how.value) p.set('h', how.value);
    if (sure.value !== '0') p.set('c', sure.value);
    history.replaceState(null, '', `${location.pathname}?${p}`);
    const all = gather(W.of(focus).filter(ok), focus),
      per = new Map<Kind, number>();
    for (const g of all) per.set(g.y.kind, (per.get(g.y.kind) ?? 0) + 1);
    kinds.replaceChildren(
      ...ORDER.filter((k) => per.has(k)).map((k) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(!off.has(k)),
            on: {
              click: () => {
                if (!off.delete(k)) off.add(k);
                draw();
              },
            },
          },
          mark2(k),
          kindName(k),
          h('b', null, num(per.get(k)!)),
        ),
      ),
    );
    trail.replaceChildren(
      ...past
        .slice(-5)
        .map((x) => h('button', { type: 'button', class: 'mini', on: { click: () => center(x) } }, label(x))),
    );
    trail.hidden = !past.length;
    paint();
    about(chosen);
    rows(all.filter((g) => !off.has(g.y.kind)));
    way();
  }
  function paint() {
    if (!width) return;
    const small = width < 640,
      H = small ? 520 : Math.min(680, Math.max(520, width * 0.58)),
      cut = small ? 15 : 24,
      font = small ? 11 : 12,
      way = goal ? chain(W, focus, goal, ok) : null,
      dots = new Map<number, Dot>(),
      wide = (x: Item) => Math.min(cut, label(x).length) * font * 0.56 + 18;
    const add = (item: Item, x: number, y: number, fixed = false) => {
      if (!dots.has(item.i)) dots.set(item.i, { item, x, y, w: wide(item), fixed });
    };
    add(focus, width / 2, H / 2, true);
    let step = focus;
    way?.forEach((e, i) => {
      step = other(e, step);
      add(step, width / 2 + ((i + 1) * (width / 2 - 90)) / way.length, H / 2);
    });
    const ring = (c: Item, room: number, R: number) => {
      const o = dots.get(c.i)!,
        l = crowd(c, room).filter((x) => !dots.has(x.i));
      // Same kind, same side: the eye finds malware in one place and countries in another.
      l.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
      l.forEach((x, i) => {
        const a = (i / l.length) * 2 * Math.PI - Math.PI / 2,
          r = R * (i % 2 ? 1 : 0.68);
        add(x, o.x + Math.cos(a) * r * (small ? 0.62 : 1.9), o.y + Math.sin(a) * r);
      });
    };
    ring(focus, small ? 13 : 32, H * 0.42);
    for (const i of open) if (dots.has(i)) ring(W.items[i], small ? 5 : 10, H * 0.24);
    const D = [...dots.values()],
      lines: Tie[] = [];
    const once = new Set<string>();
    for (const d of D)
      for (const e of W.of(d.item))
        if (e.a.i === d.item.i && dots.has(e.b.i) && ok(e)) {
          const k = `${e.a.i} ${e.b.i}`;
          // Links between neighbours of the same place would only draw a net: those with a country or a sector are left out.
          if (once.has(k) || (d.item !== focus && e.b !== focus && 'cs'.includes(e.b.kind))) continue;
          once.add(k);
          lines.push(e);
        }
    // Springs along the links, and no label over another. Same start, same end: the drawing never changes by itself.
    for (let n = 0; n < 240; n++) {
      const cool = 1 - n / 260;
      for (const e of lines) {
        const a = dots.get(e.a.i)!,
          b = dots.get(e.b.i)!,
          dx = b.x - a.x,
          dy = b.y - a.y,
          // Labels are wider than tall: the drawing stretches sideways.
          d = Math.hypot(dx * (small ? 1 : 0.62), dy) || 1,
          want = small ? 110 : e.a === focus || e.b === focus ? 210 : 150,
          f = ((d - want) / d) * 0.012 * cool;
        if (!a.fixed) ((a.x += dx * f), (a.y += dy * f));
        if (!b.fixed) ((b.x -= dx * f), (b.y -= dy * f));
      }
      for (let i = 0; i < D.length; i++)
        for (let j = i + 1; j < D.length; j++) {
          const a = D[i],
            b = D[j],
            dx = b.x - a.x || 0.01 * (i - j),
            dy = b.y - a.y || 0.01,
            ox = (a.w + b.w) / 2 + 4 - Math.abs(dx),
            oy = 42 - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          const up = oy * 1.6 < ox,
            m = (up ? oy : ox) * 0.5,
            sx = up ? 0 : Math.sign(dx) * m,
            sy = up ? Math.sign(dy) * m : 0;
          if (!a.fixed) ((a.x -= sx), (a.y -= sy));
          if (!b.fixed) ((b.x += sx), (b.y += sy));
          if (a.fixed) ((b.x += sx), (b.y += sy));
          if (b.fixed) ((a.x -= sx), (a.y -= sy));
        }
      for (const d of D)
        if (!d.fixed) {
          d.x = Math.max(d.w / 2 + 4, Math.min(width - d.w / 2 - 4, d.x));
          d.y = Math.max(18, Math.min(H - 34, d.y));
        }
    }
    const on = new Set(way?.map((e) => `${e.a.i} ${e.b.i}`));
    const wires = lines.map((e) => {
      const a = dots.get(e.a.i)!,
        b = dots.get(e.b.i)!;
      return s('line', {
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        class: `${e.how}${on.has(`${e.a.i} ${e.b.i}`) ? ' on' : ''}`,
        'data-a': e.a.i,
        'data-b': e.b.i,
        'stroke-opacity': (0.18 + (e.conf / 100) * 0.4).toFixed(2),
      });
    });
    const nodes = D.map((d, i) => {
      const main = d.item === focus,
        r = main ? 21 : 13,
        text = label(d.item);
      return s(
        'g',
        {
          class: `dot k-${d.item.kind}${main ? ' main' : ''}${open.has(d.item.i) ? ' open' : ''}`,
          role: 'button',
          tabindex: 0,
          'aria-label': `${kindName(d.item.kind)}${colon} ${text}`,
          'data-i': d.item.i,
          style: { translate: `${d.x.toFixed(1)}px ${d.y.toFixed(1)}px`, '--i': Math.min(i, 30) },
          on: {
            click: () => pick(d.item),
            dblclick: () => center(d.item),
            pointerenter: () => light(d.item.i),
            pointerleave: () => light(-1),
            focus: () => light(d.item.i),
            blur: () => light(-1),
            keydown: (e: KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              pick(d.item);
            },
          },
        },
        s('circle', { r }),
        s('path', {
          d: MARK[d.item.kind],
          transform: main ? 'translate(-13 -13) scale(1.08)' : 'translate(-8 -8) scale(.67)',
        }),
        s(
          'text',
          { y: r + 14, 'text-anchor': 'middle', 'font-size': main ? font + 2 : font },
          fold2(text, cut).map((l, j) => s('tspan', { x: 0, dy: j ? '1.15em' : 0 }, l)),
        ),
      );
    });
    const svg = s('svg', { width, height: H, role: 'group', 'aria-label': t('lk_aria', { n: label(focus) }) });
    const g = s('g', null, wires, nodes);
    svg.append(g);
    if (!calm) svg.classList.add('go');
    const place = () =>
      g.setAttribute(
        'transform',
        `translate(${shift[0]} ${shift[1]}) translate(${width / 2} ${H / 2}) scale(${zoom}) translate(${-width / 2} ${-H / 2})`,
      );
    place();
    const light = (i: number) => {
      svg.classList.toggle('lit', i >= 0);
      const near = new Set([i]);
      wires.forEach((w) => {
        const a = Number(w.dataset.a),
          b = Number(w.dataset.b),
          hit = a === i || b === i;
        w.classList.toggle('hit', hit);
        if (hit) near.add(a).add(b);
      });
      nodes.forEach((n) => n.classList.toggle('hit', near.has(Number(n.dataset.i))));
    };
    let from: [number, number] | null = null;
    svg.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('.dot') || (e.pointerType !== 'mouse' && zoom === 1)) return;
      from = [e.clientX - shift[0], e.clientY - shift[1]];
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!from) return;
      shift = [e.clientX - from[0], e.clientY - from[1]];
      place();
    });
    for (const x of ['pointerup', 'pointercancel']) svg.addEventListener(x, () => (from = null));
    const by = (k: number) => {
      zoom = k ? Math.max(0.6, Math.min(3, zoom * k)) : 1;
      if (!k) shift = [0, 0];
      place();
    };
    const total = new Set(
      W.of(focus)
        .filter((e) => keep(e, focus))
        .map((e) => other(e, focus).i),
    ).size;
    stage.replaceChildren(
      svg,
      h(
        'div',
        { class: 'zoom' },
        h('button', { type: 'button', class: 'mini', 'aria-label': t('lk_in'), on: { click: () => by(1.25) } }, '+'),
        h('button', { type: 'button', class: 'mini', 'aria-label': t('lk_out'), on: { click: () => by(0.8) } }, '−'),
        h('button', { type: 'button', class: 'mini', 'aria-label': t('lk_fit'), on: { click: () => by(0) } }, '○'),
      ),
      h('p', { class: 'note' }, t('lk_shown', { n: num(D.length - 1), m: num(total) })),
    );
    if (!total) stage.append(h('p', { class: 'empty' }, t('none')));
  }
  const center = (x: Item) => {
    if (x !== focus) past.push(focus);
    focus = chosen = x;
    open = new Set();
    goal = null;
    zoom = 1;
    shift = [0, 0];
    draw();
  };
  const pick = (x: Item) => {
    chosen = x;
    about(x);
  };
  function about(x: Item) {
    stage
      .querySelectorAll('.dot')
      .forEach((n) => n.classList.toggle('sel', Number((n as SVGElement).dataset.i) === x.i));
    const between = x === focus ? [] : W.of(x).filter((e) => other(e, x) === focus && ok(e)),
      page = sheet(x),
      url = W.url(x);
    fill(
      side,
      h('p', { class: 'kind' }, mark2(x.kind), kindName(x.kind)),
      h('h2', { class: 'h3' }, label(x)),
      x.kind === 'v' && x.name !== x.key ? h('p', { class: 'note' }, x.name) : null,
      x.kind === 'i' ? h('p', { class: 'note' }, t('lk_server')) : null,
      x.kind === 'o' ? h('p', { class: 'note' }, t('k_named')) : null,
      between.length
        ? h(
            'ul',
            { class: 'why' },
            between.map((e) =>
              h(
                'li',
                null,
                h(
                  'p',
                  null,
                  h('b', null, label(focus)),
                  ` ${verb(e, focus)} `,
                  h('b', null, label(x)),
                  e.n ? ` (${num(e.n)})` : '',
                ),
                h(
                  'p',
                  { class: 'src' },
                  howTag(e.how),
                  h('span', null, origin(e)),
                  h('span', null, dated(e.date)),
                  meter(e.conf),
                ),
              ),
            ),
          )
        : null,
      h('p', { class: 'note' }, t('lk_deg', { n: num(x.deg) })),
      x === focus
        ? h(
            'ul',
            { class: 'rules' },
            (['doc', 'match', 'claim'] as How[]).map((w) => {
              const n = W.of(x).filter((e) => e.how === w).length;
              return n ? h('li', null, howTag(w), ' ', h('b', null, num(n))) : null;
            }),
          )
        : null,
      h(
        'p',
        { class: 'btns' },
        x !== focus
          ? [
              h('button', { type: 'button', class: 'btn', on: { click: () => center(x) } }, t('lk_center')),
              h(
                'button',
                {
                  type: 'button',
                  class: 'mini',
                  'aria-pressed': String(open.has(x.i)),
                  on: {
                    click: () => {
                      if (!open.delete(x.i)) open.add(x.i);
                      paint();
                      about(x);
                    },
                  },
                },
                t(open.has(x.i) ? 'lk_fold' : 'lk_grow'),
              ),
            ]
          : null,
        page ? h('a', { class: 'btn', href: page }, t('lk_sheet')) : null,
        url ? out(url, t('k_original')) : null,
      ),
    );
  }

  // ── from one thing to another ───────────────────────────────────────────
  function way() {
    if (!goal) return route.replaceChildren();
    const l = chain(W, focus, goal, ok);
    let at = focus;
    route.replaceChildren(
      h('h2', { class: 'h3' }, t('lk_way', { a: label(focus), b: label(goal) })),
      l
        ? h(
            'ol',
            null,
            l.map((e) => {
              const from = at;
              at = other(e, from);
              return h(
                'li',
                null,
                h('p', null, h('b', null, label(from)), ` ${verb(e, from)} `, h('b', null, label(at))),
                h(
                  'p',
                  { class: 'src' },
                  howTag(e.how),
                  h('span', null, origin(e)),
                  h('span', null, dated(e.date)),
                  meter(e.conf),
                ),
              );
            }),
          )
        : h('p', null, t('lk_noway')),
      h('p', { class: 'note' }, t(l && l.length > 1 ? 'lk_way_s' : 'lk_way_0')),
      h('button', { type: 'button', class: 'mini', on: { click: () => ((goal = null), draw()) } }, t('lk_clear')),
    );
  }

  // ── the same, in full ───────────────────────────────────────────────────
  function rows(l: ReturnType<typeof gather>) {
    const g = grow<(typeof l)[number]>(
      ({ y, e, also }) =>
        h(
          'tr',
          null,
          h('td', null, verb(e, focus), e.n ? ` (${num(e.n)})` : ''),
          h(
            'td',
            { class: 'cut' },
            h(
              'span',
              { class: 'with' },
              mark2(y.kind),
              h(
                'button',
                {
                  type: 'button',
                  class: 'k',
                  on: { click: () => (center(y), stage.scrollIntoView({ block: 'nearest' })) },
                },
                label(y),
              ),
            ),
            y.kind === 'v' && y.name !== y.key ? h('small', { class: 'note' }, y.name) : null,
          ),
          h('td', null, kindName(y.kind)),
          h('td', null, howTag(e.how)),
          h('td', null, [...new Set([e, ...also].map(origin))].join(', ')),
          h('td', { class: 'r' }, dated(e.date)),
          h('td', { class: 'r' }, meter(e.conf)),
        ),
      table([
        [t('lk_rel')],
        [t('lk_with')],
        [t('f_type')],
        [t('lk_nature')],
        [t('source')],
        [t('r_date'), 'r'],
        [t('f_conf'), 'r'],
      ]),
      25,
    );
    g.show(l);
    fill(
      list,
      h('h2', null, t('lk_all', { n: label(focus) })),
      h('p', { class: 'note' }, t('lk_all_s', { n: num(l.length) })),
      saver(
        'correlation',
        () => ({
          head: ['from', 'from_kind', 'relation', 'to', 'to_kind', 'nature', 'source', 'date', 'confidence', 'count'],
          rows: l
            .flatMap(({ e, also }) => [e, ...also])
            .map((e) => [
              label(e.a),
              kindName(e.a.kind),
              e.rel,
              label(e.b),
              kindName(e.b.kind),
              e.how,
              origin(e),
              e.date,
              e.conf,
              e.n ?? null,
            ]),
          stix: () =>
            ties(
              l.flatMap(({ e, also }) => [e, ...also]),
              W.at,
            ),
        }),
        true,
      ),
      h('p', { class: 'note' }, t('lk_stix')),
      g.el,
    );
  }

  const CASES: [string, string][] = [
    ['a:G0032', 'Lazarus Group'],
    ['a:G0007', 'APT28'],
    ['m:Cobalt Strike', 'Cobalt Strike'],
    ['g:qilin', 'Qilin'],
    ['v:CVE-2021-44228', 'Log4Shell'],
    ['c:DZ', label({ kind: 'c', key: 'DZ' } as Item)],
  ];
  app.replaceChildren(
    h(
      'form',
      { class: 'filters pickers', role: 'search', on: { submit: (e: Event) => e.preventDefault() } },
      picker(t('lk_find'), center, 'sug-a'),
      picker(t('lk_find2'), (x) => ((goal = x === focus ? null : x), draw()), 'sug-b'),
      h('label', null, t('lk_nature'), how),
      h('label', null, t('f_conf'), sure),
    ),
    h(
      'p',
      { class: 'try' },
      t('i_try'),
      CASES.filter(([id]) => W.get(id)).map(([id, n]) =>
        h('button', { type: 'button', class: 'mini', on: { click: () => center(W.get(id)!) } }, n),
      ),
    ),
    trail,
    kinds,
    h('div', { class: 'graph' }, stage, side),
    route,
    list,
    h(
      'details',
      { class: 'fig full' },
      h('summary', null, t('lk_rules')),
      h(
        'ul',
        { class: 'rules' },
        (['doc', 'claim', 'match'] as How[]).map((w) => h('li', null, howTag(w), ' ', t(`lk_r_${w}` as Key))),
      ),
      h('p', null, t('lk_r_conf')),
      h('p', null, t('lk_r_server')),
    ),
  );
  onWidth(stage, (w) => {
    width = w;
    paint();
    about(chosen);
  });
  draw();
}
