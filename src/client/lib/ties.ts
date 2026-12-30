/** The links of one or several things, as a table: relation, nature, source, date and confidence of each. Shared by every sheet. */
import { fill, h } from './dom';
import { meter } from './events';
import { num, t } from './fmt';
import {
  dated,
  gather,
  graphUrl,
  howTag,
  idOf,
  kindName,
  label,
  links,
  origin,
  sheet,
  verb,
  type Item,
  type Tie,
  type Web,
} from './links';
import { grow, table } from './table';

type Row = { x: Item; y: Item; e: Tie; also: Tie[] };
/** Draws nothing when the correlation file knows none of them: an empty table would look like an answer. */
export async function relations(box: Element, ids: string[], keep: (y: Item, e: Tie, W: Web) => boolean = () => true) {
  const W = await links(),
    from = ids.map((id) => W.get(id)).filter((x) => !!x),
    rows: Row[] = from.flatMap((x) =>
      gather(
        W.of(x).filter((e) => keep(e.a.i === x.i ? e.b : e.a, e, W)),
        x,
      ).map((g) => ({ ...g, x })),
    );
  if (!rows.length) return [];
  const list = grow<Row>(
    ({ x, y, e, also }) => {
      const to = sheet(y);
      return h(
        'tr',
        null,
        h('td', null, from.length > 1 ? h('small', { class: 'note cut' }, `${label(x)} · `) : null, verb(e, x)),
        h('td', { class: 'cut' }, to ? h('a', { class: 'k', href: to }, label(y)) : label(y)),
        h('td', null, kindName(y.kind)),
        h('td', null, howTag(e.how)),
        h('td', null, [...new Set([e, ...also].map(origin))].join(', ')),
        h('td', { class: 'r' }, dated(e.date)),
        h('td', { class: 'r' }, meter(e.conf)),
      );
    },
    table([
      [t('lk_rel')],
      [t('lk_with')],
      [t('f_type')],
      [t('lk_nature')],
      [t('source')],
      [t('r_date'), 'r'],
      [t('f_conf'), 'r'],
    ]),
    12,
  );
  list.show(rows);
  fill(
    box,
    h('h3', null, t('tb_links', { n: num(rows.length) })),
    list.el,
    h('p', { class: 'go' }, h('a', { href: graphUrl(idOf(from[0])) }, t('lk_open'))),
  );
  return rows;
}
