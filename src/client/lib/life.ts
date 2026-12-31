import { moment } from './data';
/** What happened when, on one scale of time: a bar from a first to a last date, a dot for a single day. Only published dates. */
import { fill, h, onWidth, s } from './dom';
import { day } from './fmt';
export interface Track {
  name: string;
  /** First date, last date, what it is. */
  marks: [string, string, string?][];
  kind?: 'claim' | 'press';
}
const at = (d: string) => Date.parse(d.length === 7 ? `${d}-15` : d);
export function life(rows: Track[], label: string, least = 7) {
  const l = rows
    .map((r) => ({ ...r, marks: r.marks.filter((m) => at(m[0]) && at(m[1])) }))
    .filter((r) => r.marks.length);
  if (!l.length) return null;
  const hi = moment(),
    lo = Math.min(...l.flatMap((r) => r.marks.map((m) => at(m[0]))), hi - least * 864e5),
    box = h('div', { class: 'life' });
  onWidth(box, (w) => {
    const left = Math.min(210, w * 0.38),
      room = Math.floor((left - 10) / 6.6),
      x = (d: string) => left + ((Math.min(at(d), hi) - lo) / (hi - lo)) * (w - left - 14);
    fill(
      box,
      s(
        'svg',
        { width: w, height: l.length * 26 + 24, role: 'img', 'aria-label': label },
        l.map((r, i) =>
          s(
            'g',
            { class: r.kind ?? '' },
            s('text', { x: 0, y: i * 26 + 17 }, r.name.length > room ? `${r.name.slice(0, room - 1)}…` : r.name),
            s('line', { class: 'rail', x1: left, x2: w - 14, y1: i * 26 + 13, y2: i * 26 + 13 }),
            r.marks.map(([a, b, what]) =>
              s(
                'g',
                null,
                s('title', null, [what ?? r.name, a === b ? day(a) : `${day(a)} – ${day(b)}`].join(', ')),
                s('line', { class: 'span', x1: x(a), x2: x(b), y1: i * 26 + 13, y2: i * 26 + 13 }),
                a === b ? null : s('circle', { cx: x(a), cy: i * 26 + 13, r: 4 }),
                s('circle', { class: 'end', cx: x(b), cy: i * 26 + 13, r: 5 }),
              ),
            ),
          ),
        ),
        s('text', { class: 'day', x: left, y: l.length * 26 + 18 }, day(new Date(lo).toISOString())),
        s(
          'text',
          { class: 'day', x: w - 14, y: l.length * 26 + 18, 'text-anchor': 'end' },
          day(new Date(hi).toISOString()),
        ),
      ),
    );
  });
  return h('div', null, h('h3', null, label), box);
}
