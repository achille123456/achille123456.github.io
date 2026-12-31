import { enter, h, onWidth, s } from './dom';
import { t } from './fmt';

/** One tooltip for every chart, driven by the pointer or by the keyboard. */
const tip = h('div', { class: 'tip', role: 'status', hidden: true });
document.body.append(tip);
export function showTip(x: number, y: number, ...rows: (string | [string, string, string?])[]) {
  tip.replaceChildren(
    ...rows.map((r) =>
      typeof r === 'string'
        ? h('b', null, r)
        : h(
            'span',
            null,
            r[2] ? h('i', { style: { '--c': r[2] } }) : null,
            h('em', null, r[0]),
            h('strong', null, r[1]),
          ),
    ),
  );
  tip.hidden = false;
  const w = tip.offsetWidth,
    H = tip.offsetHeight;
  tip.style.setProperty(
    'translate',
    `${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px ${y - H - 14 < 8 ? y + 18 : y - H - 14}px`,
  );
}
export const hideTip = () => (tip.hidden = true);

const nice = (m: number) => {
  if (m <= 5) return Math.max(1, Math.ceil(m));
  const p = 10 ** Math.floor(Math.log10(m));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((v) => v >= m)!;
};
/** A figure with its title, what it counts, and the same numbers as a table. */
export function figure(
  title: string,
  sub: string,
  plot: Element,
  table: () => { head: string[]; rows: (string | number)[][] },
  extra?: Node,
) {
  const body = h('div', { class: 'plot' }, plot),
    alt = h('div', { class: 'alt', hidden: true, tabindex: 0 }),
    b = h('button', { type: 'button', class: 'mini', 'aria-pressed': 'false' }, t('table'));
  b.addEventListener('click', () => {
    const on = alt.hidden;
    if (on && !alt.firstChild) {
      const { head, rows } = table();
      alt.append(
        h(
          'table',
          null,
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              head.map((x) => h('th', { scope: 'col' }, x)),
            ),
          ),
          h(
            'tbody',
            null,
            rows.map((r) =>
              h(
                'tr',
                null,
                r.map((x, i) => (i ? h('td', null, x) : h('th', { scope: 'row' }, x))),
              ),
            ),
          ),
        ),
      );
    }
    alt.hidden = !on;
    body.hidden = on;
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? t('chart') : t('table');
  });
  return enter(
    h(
      'figure',
      { class: 'fig' },
      h('figcaption', null, h('div', null, h('h2', { class: 'h3' }, title), sub ? h('p', null, sub) : null), b),
      extra ?? null,
      body,
      alt,
    ),
  );
}
/** Columns over time. The whole slot answers the pointer, not just the bar; arrow keys walk through the values. */
export function columns(o: {
  label: string;
  color: string;
  x: string[];
  y: number[];
  name: (i: number) => string;
  tick: (i: number) => string | null;
  val: (n: number) => string;
  height?: number;
  max?: number;
  axis?: boolean;
}) {
  const el = h('div', { class: 'chart' }),
    H = o.height ?? 170,
    L = o.axis === false ? 0 : 38,
    B = 22,
    top = nice(o.max ?? Math.max(...o.y, 1));
  onWidth(el, (W) => {
    const n = o.y.length,
      step = (W - L) / n,
      bw = Math.max(1, Math.min(24, step - (step > 5 ? 2 : step > 2.5 ? 1 : 0))),
      Y = (v: number) => H - B - (v / top) * (H - B - 10),
      r = bw > 7 ? 4 : bw > 3 ? 1.5 : 0;
    const bar = (i: number) => {
      const x = L + i * step + (step - bw) / 2,
        y = Y(o.y[i]),
        q = Math.min(r, H - B - y);
      return o.y[i]
        ? `M${x} ${H - B}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + bw - q}Q${x + bw} ${y} ${x + bw} ${y + q}V${H - B}Z`
        : '';
    };
    let said = -99; // position of the last date written: the next one must not touch it
    const mark = s('rect', { class: 'cur', y: 6, height: H - B - 6, width: Math.max(step, 2), visibility: 'hidden' });
    const svg = s(
      'svg',
      { width: W, height: H, role: 'img', tabindex: 0, 'aria-label': o.label },
      o.axis === false
        ? null
        : [0, 0.5, 1].map((k) => [
            s('line', { class: 'grid', x1: L, x2: W, y1: Y(top * k), y2: Y(top * k) }),
            Number.isInteger(top * k)
              ? s('text', { x: L - 8, y: Y(top * k) + 4, 'text-anchor': 'end' }, o.val(top * k))
              : null,
          ]),
      mark,
      s('path', { d: o.y.map((_, i) => bar(i)).join(''), fill: o.color }),
      o.x.map((_, i) => {
        const k = o.tick(i),
          fits = i * step - said >= 58;
        if (k && fits) said = i * step;
        return k && fits
          ? s(
              'text',
              {
                x: Math.min(W - 14, L + i * step + step / 2),
                y: H - 5,
                'text-anchor': i * step < 14 ? 'start' : 'middle',
              },
              k,
            )
          : null;
      }),
    );
    let at = -1;
    const show = (i: number) => {
      at = Math.max(0, Math.min(n - 1, i));
      mark.setAttribute('x', String(L + at * step));
      mark.setAttribute('visibility', 'visible');
      const b = svg.getBoundingClientRect();
      showTip(b.left + L + at * step + step / 2, b.top + Y(o.y[at]), o.name(at), [o.label, o.val(o.y[at]), o.color]);
    };
    const hide = () => {
      mark.setAttribute('visibility', 'hidden');
      hideTip();
    };
    svg.addEventListener('pointermove', (e) => {
      const x = e.clientX - svg.getBoundingClientRect().left - L;
      if (x >= 0) show(Math.floor(x / step));
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, Home: -1e9, End: 1e9 }[e.key];
      if (d) {
        e.preventDefault();
        show((at < 0 ? n - 1 : at) + d);
      }
      if (e.key === 'Escape') hide();
    });
    el.replaceChildren(svg);
  });
  return el;
}
/** Ranked bars: the name, the bar, the value. One colour, since length already says it all. */
export function bars(o: {
  rows: { name: Node | string; v: number; key?: string; note?: string }[];
  color: string;
  val: (n: number) => string;
  pick?: (key: string) => void;
}) {
  const top = Math.max(...o.rows.map((r) => r.v), 1);
  return h(
    'ol',
    { class: 'bars', style: { '--c': o.color } },
    o.rows.map((r, i) => {
      const inner = [
        h('span', { class: 'nm' }, r.name),
        h('span', { class: 'tr' }, h('i', { style: { '--w': `${(r.v / top) * 100}%`, '--i': i } })),
        h('span', { class: 'vl' }, o.val(r.v)),
        r.note ? h('span', { class: 'nt' }, r.note) : null,
      ];
      return h(
        'li',
        null,
        o.pick && r.key ? h('button', { type: 'button', on: { click: () => o.pick!(r.key!) } }, inner) : inner,
      );
    }),
  );
}
/** Small line without axes, for the shape of a trend next to its number. */
export function spark(y: number[], color: string, w = 96, H = 24) {
  const m = Math.max(...y, 1),
    X = (i: number) => 2 + (i / Math.max(1, y.length - 1)) * (w - 6),
    Y = (v: number) => H - 3 - (v / m) * (H - 7);
  return s(
    'svg',
    { class: 'spark', width: w, height: H, 'aria-hidden': 'true' },
    s('path', {
      d: `M${y.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}`,
      fill: 'none',
      stroke: color,
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
    }),
    s('circle', { cx: X(y.length - 1), cy: Y(y.at(-1)!), r: 2.5, fill: color }),
  );
}
/** Table of shades: one hue, darker to lighter. Each cell answers pointer and keyboard, and prints its number when it fits. */
export function heat(o: {
  rows: { name: string; v: number[] }[];
  cols: string[];
  colName: (i: number) => string;
  rgb: string;
  label: string;
  val: (n: number) => string;
}) {
  const top = Math.max(...o.rows.flatMap((r) => r.v), 1);
  const el = h(
    'table',
    { class: o.cols.length < 9 ? 'heat few' : 'heat', style: { '--rgb': o.rgb, '--n': o.cols.length } },
    h('caption', { class: 'sr' }, o.label),
    h(
      'thead',
      null,
      h(
        'tr',
        null,
        h('td'),
        o.cols.map((c, i) => h('th', { scope: 'col', title: o.colName(i) }, c)),
      ),
    ),
    h(
      'tbody',
      null,
      o.rows.map((r) =>
        h(
          'tr',
          null,
          h('th', { scope: 'row' }, r.name),
          r.v.map((v, i) =>
            h(
              'td',
              {
                class: Math.sqrt(v / top) > 0.62 ? 'hi' : '',
                style: { '--shade': v ? (0.1 + 0.64 * Math.sqrt(v / top)).toFixed(3) : 0, '--i': i },
              },
              v ? o.val(v) : '',
            ),
          ),
        ),
      ),
    ),
  );
  return h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': o.label }, el);
}
/** Several curves on one scale. One vertical line follows the pointer and gives every value of the day. */
export function lines(o: {
  label: string;
  x: string[];
  series: { name: string; color: string; y: number[]; dash?: boolean }[];
  name: (i: number) => string;
  tick: (i: number) => string;
  val: (n: number) => string;
  height: number;
}) {
  const el = h('div', { class: 'chart lines' }),
    H = o.height,
    L = 30,
    R = 10,
    B = 20,
    T = 8,
    n = o.x.length,
    top = nice(Math.max(...o.series.flatMap((q) => q.y), 1)),
    Y = (v: number) => H - B - (v / top) * (H - B - T);
  onWidth(el, (W) => {
    const X = (i: number) => L + (i / (n - 1)) * (W - L - R),
      path = (y: number[]) =>
        y
          .map((v, i) => {
            if (!i) return `M${X(0)} ${Y(v)}`;
            const m = (X(i - 1) + X(i)) / 2;
            return `C${m} ${Y(y[i - 1])} ${m} ${Y(v)} ${X(i)} ${Y(v)}`;
          })
          .join(''),
      ticks = [...new Set(W > 330 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1])].map((k) => Math.round(k * (n - 1))),
      cur = s('line', { class: 'cur', y1: T, y2: H - B, visibility: 'hidden' }),
      dots = o.series.map((q) => s('circle', { r: 3.5, fill: q.color, class: 'spot', visibility: 'hidden' }));
    const svg = s(
      'svg',
      { width: W, height: H, role: 'img', tabindex: 0, 'aria-label': o.label },
      [0, 0.5, 1].map((k) => [
        s('line', { class: 'grid', x1: L, x2: W - R, y1: Y(top * k), y2: Y(top * k) }),
        s('text', { x: L - 7, y: Y(top * k) + 4, 'text-anchor': 'end' }, o.val(top * k)),
      ]),
      ticks.map((i) =>
        s('text', { x: X(i), y: H - 4, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, o.tick(i)),
      ),
      o.series.map((q, j) => [
        s('path', {
          class: 'fade',
          d: `${path(q.y)}V${H - B}H${L}Z`,
          fill: q.color,
          style: { '--i': j },
        }),
        s('path', {
          class: q.dash ? 'ln dash' : 'ln',
          d: path(q.y),
          pathLength: q.dash ? undefined : 100,
          stroke: q.color,
          style: { '--i': j },
        }),
        s('circle', { class: 'end', cx: X(n - 1), cy: Y(q.y[n - 1]), r: 3.5, fill: q.color, style: { '--i': j } }),
      ]),
      cur,
      dots,
    );
    let at = -1;
    const show = (i: number) => {
      at = Math.max(0, Math.min(n - 1, i));
      cur.setAttribute('x1', String(X(at)));
      cur.setAttribute('x2', String(X(at)));
      cur.setAttribute('visibility', 'visible');
      dots.forEach((d, j) => {
        d.setAttribute('cx', String(X(at)));
        d.setAttribute('cy', String(Y(o.series[j].y[at])));
        d.setAttribute('visibility', 'visible');
      });
      const b = svg.getBoundingClientRect();
      showTip(
        b.left + X(at),
        b.top + Math.min(...o.series.map((q) => Y(q.y[at]))),
        o.name(at),
        ...o.series.map((q) => [q.name, o.val(q.y[at]), q.color] as [string, string, string]),
      );
    };
    const hide = () => {
      [cur, ...dots].forEach((d) => d.setAttribute('visibility', 'hidden'));
      hideTip();
    };
    svg.addEventListener('pointermove', (e) =>
      show(Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R)) * (n - 1))),
    );
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, Home: -1e9, End: 1e9 }[e.key];
      if (d) {
        e.preventDefault();
        show((at < 0 ? n - 1 : at) + d);
      }
      if (e.key === 'Escape') hide();
    });
    el.replaceChildren(svg);
  });
  return enter(el);
}
/** Parts of a whole, with their names and shares written beside: the ring is never the only way to read them. */
export function ring(o: {
  label: string;
  rows: { name: string; v: number; color: string }[];
  pct: (x: number) => string;
  val: (n: number) => string;
}) {
  const all = o.rows.reduce((n, r) => n + r.v, 0) || 1,
    mid = h('b', null, o.pct(o.rows[0].v / all)),
    sub = h('span', null, o.rows[0].name);
  let from = 0;
  const arcs = o.rows.map((r, i) => {
    const w = (r.v / all) * 100,
      c = s('circle', {
        cx: 60,
        cy: 60,
        r: 48,
        pathLength: 100,
        stroke: r.color,
        'stroke-dasharray': `${Math.max(0.3, w - 0.7)} 100`,
        'stroke-dashoffset': -from,
        style: { '--i': i },
      });
    from += w;
    return c;
  });
  const items = o.rows.map((r, i) => {
    const li = h(
      'li',
      { style: { '--c': r.color, '--i': i } },
      h('i'),
      h('span', null, r.name),
      h('b', { title: o.val(r.v) }, o.pct(r.v / all)),
    );
    return li;
  });
  const pick = (i: number) => {
    mid.textContent = o.pct(o.rows[i].v / all);
    sub.textContent = o.rows[i].name;
    [...arcs, ...items].forEach((x, j) => x.classList.toggle('on', j % o.rows.length === i));
  };
  [arcs, items].forEach((l) => l.forEach((x, i) => x.addEventListener('pointerenter', () => pick(i))));
  return enter(
    h(
      'div',
      { class: 'ring' },
      h(
        'div',
        { class: 'hoop' },
        s('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': o.label }, arcs),
        h('p', { 'aria-hidden': 'true' }, mid, sub),
      ),
      h('ul', null, items),
    ),
  );
}
