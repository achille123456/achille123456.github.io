import { load, type Actor, type Knowledge } from '../lib/data';
import { $, fill, h, out, s } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { day, lang, num, place, SOURCE, t } from '../lib/fmt';
import { web } from '../scenes';
import { filters, fold } from '../lib/table';
import { path, type Key } from '../../i18n';
/** How sure the attribution is, from the figure MISP gives. */
const level = (a: Actor) => (!a.from ? null : a.conf === null || a.conf < 50 ? 'low' : a.conf >= 100 ? 'ok' : 'mid');
const cut = (x: string, n: number) => (x.length > n ? `${x.slice(0, n - 1)}…` : x);
export default async function (app: HTMLElement) {
  const K = await load<Knowledge>('actors.json'),
    by = new Map(K.actors.map((a) => [a.id, a])),
    soft = new Map(K.soft.map((x) => [x[0], x[1]])),
    camp = new Map(K.camps.map((c) => [c.id, c])),
    tech = new Map(K.tech.map((x) => [x[0], x]));
  $('#stamp')!.textContent = `${num(K.actors.length)} · ${t('k10')}`;
  const users = new Map<string, Actor[]>();
  for (const a of K.actors) for (const x of a.s) (users.get(x) ?? users.set(x, []).get(x)!).push(a);
  const card = h('article', { class: 'card', 'aria-live': 'polite' }),
    pick = h('div', { class: 'pick' });
  /** Who is tied to whom: campaigns on the left, tools in the middle ring, groups that share the most tools on the right. */
  function net(a: Actor) {
    const W = 720,
      H = 400,
      cy = H / 2;
    const tools = [...a.s]
        .filter((x) => soft.has(x))
        .sort((x, y) => (users.get(y)!.length ?? 0) - (users.get(x)!.length ?? 0))
        .filter((x) => users.get(x)!.length > 1)
        .slice(0, 7),
      camps = a.c
        .map((c) => camp.get(c))
        .filter((x) => !!x)
        .slice(0, 6);
    const mid = camps.length ? W / 2 - 40 : 90,
      side = camps.length ? W / 2 + 100 : 330;
    const near = new Map<Actor, string[]>();
    // A tool that thirty groups use ties nobody together: rare ones weigh more.
    for (const x of tools) for (const b of users.get(x)!) if (b !== a) (near.get(b) ?? near.set(b, []).get(b)!).push(x);
    const kin = [...near]
      .map(([b, l]) => [b, l, l.reduce((n, x) => n + 1 / users.get(x)!.length, 0)] as const)
      .sort((x, y) => y[2] - x[2])
      .slice(0, 7);
    if (!tools.length && !camps.length) return null;
    const col = (l: unknown[], x: number) =>
        l.map((_, i) => [x, l.length === 1 ? cy : 34 + (i * (H - 68)) / (l.length - 1)] as const),
      pc = col(camps, 150),
      pt = col(tools, side),
      pk = col(kin, W - 130);
    const line = (x1: number, y1: number, x2: number, y2: number, c = '') =>
      s('path', {
        d: `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`,
        fill: 'none',
        stroke: '#b4c8e6',
        'stroke-opacity': 0.32,
        class: c,
      });
    const node = (
      x: number,
      y: number,
      r: number,
      fillc: string,
      label: string,
      side: 'start' | 'end' | 'middle',
      go?: () => void,
    ) =>
      s(
        'g',
        go
          ? {
              role: 'button',
              tabindex: 0,
              'aria-label': label,
              on: {
                click: go,
                keydown: (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go()),
              },
            }
          : {},
        s('circle', { cx: x, cy: y, r, fill: fillc, stroke: '#0e131b', 'stroke-width': 2 }),
        s(
          'text',
          {
            x: side === 'start' ? x + r + 5 : side === 'end' ? x - r - 5 : x,
            y: side === 'middle' ? y + r + 16 : y + 4,
            'text-anchor': side,
          },
          cut(label, 22),
        ),
      );
    return h(
      'div',
      { class: 'net' },
      s(
        'svg',
        { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': `${t('a_graph')}: ${a.name}` },
        camps.map((_, i) => line(mid, cy, ...pc[i], 'flowing')),
        tools.map((_, i) => line(mid, cy, ...pt[i], 'flowing')),
        kin.flatMap(([, l], i) => l.map((x) => line(...pt[tools.indexOf(x)], ...pk[i]))),
        camps.map((c, i) =>
          node(...pc[i], 6, '#d9730d', c!.name, 'end', () => window.open(c!.url, '_blank', 'noopener,noreferrer')),
        ),
        tools.map((x, i) => node(...pt[i], 6, '#8b6cf0', soft.get(x)!, 'start')),
        kin.map(([b], i) => node(...pk[i], 8, '#dcecff', b.name, 'start', () => show(b))),
        node(mid, cy, 15, '#e5484d', a.name, 'middle'),
      ),
    );
  }
  function show(a: Actor, push = true) {
    if (push) history.replaceState(null, '', `${location.pathname}${location.search}#${a.id}`);
    pick.querySelectorAll('[aria-current]').forEach((x) => x.removeAttribute('aria-current'));
    pick.querySelector(`[data-id="${a.id}"]`)?.setAttribute('aria-current', 'true');
    const g = net(a),
      rep = K.reports.filter((r) => r.act.includes(a.id)).slice(0, 8),
      chips = (l: Node[]) => h('div', { class: 'chips' }, l);
    fill(
      card,
      h('h2', null, a.name),
      a.alias.length ? h('p', { class: 'note' }, `${t('a_alias')} ${a.alias.join(', ')}`) : null,
      h('p', { class: 'what' }, a.what),
      facts([
        [t('a_mot'), a.mot && `${t(`a_mot_${a.mot[0]}` as Key)}${a.mot[1] ? ` (${t('a_m_read')})` : ''}`],
        [
          t('a_from'),
          a.from
            ? h(
                'span',
                null,
                place(a.from),
                a.conf !== null ? h('small', { class: 'note' }, ` · ${t('a_conf', { n: a.conf })}`) : null,
              )
            : t('a_unknown'),
        ],
        [
          t('a_level'),
          level(a) &&
            h(
              'span',
              { class: `lvl ${level(a)}` },
              t(level(a) === 'ok' ? 'a_l_ok' : level(a) === 'mid' ? 'a_l_mid' : 'a_l_low'),
            ),
        ],
        [t('a_to'), a.to.map(place).join(', ')],
        [t('r_sectors'), a.sectors.join(', ')],
      ]),
      g ? h('section', null, h('h3', null, t('a_graph')), h('p', { class: 'note' }, t('a_graph_s')), g) : null,
      a.t.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_tech')} (${a.t.length})`),
            h(
              'details',
              null,
              h('summary', null, t('details')),
              chips(
                a.t.map((x) =>
                  h('button', { type: 'button', on: { click: () => technique(x) } }, `${x} ${tech.get(x)?.[1] ?? ''}`),
                ),
              ),
            ),
          )
        : null,
      a.s.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_tools')} (${a.s.length})`),
            chips(a.s.slice(0, 40).map((x) => h('span', null, soft.get(x) ?? x))),
          )
        : null,
      a.v?.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_cve')} (${a.v.length})`),
            chips(a.v.slice(0, 40).map((x) => h('a', { href: `${path(lang, 'ioc')}#${x}` }, x))),
          )
        : null,
      a.c.length
        ? h(
            'section',
            null,
            h('h3', null, t('a_camps')),
            h(
              'ul',
              null,
              a.c
                .map((c) => camp.get(c))
                .filter((x) => !!x)
                .map((c) =>
                  h(
                    'li',
                    null,
                    out(c!.url, c!.name),
                    h(
                      'span',
                      { class: 'note' },
                      ` ${[c!.from, c!.to]
                        .filter(Boolean)
                        .map((d) => d!.slice(0, 7))
                        .join(' → ')}`,
                    ),
                  ),
                ),
            ),
          )
        : null,
      rep.length
        ? h(
            'section',
            null,
            h('h3', null, t('a_reports')),
            h(
              'ul',
              null,
              rep.map((r) =>
                h(
                  'li',
                  null,
                  out(r.url, r.title),
                  h('span', { class: 'note' }, ` ${SOURCE[r.src]}${r.at ? ` · ${day(r.at)}` : ''}`),
                ),
              ),
            ),
          )
        : null,
      h(
        'p',
        { class: 'go' },
        out(a.url, a.id.startsWith('G') ? 'MITRE ATT&CK' : 'MISP Galaxy'),
        a.refs.slice(0, 3).map((u) => out(u, new URL(u).hostname)),
      ),
    );
  }
  const technique = (x: string) => {
    const T = tech.get(x),
      l = K.actors.filter((a) => a.t.includes(x));
    dialog(
      `${x} ${T?.[1] ?? ''}`,
      h('p', null, t('a_users', { n: l.length })),
      h(
        'div',
        { class: 'chips' },
        l.map((a) =>
          h(
            'button',
            {
              type: 'button',
              on: {
                click: (e: Event) => {
                  (e.currentTarget as Element).closest('dialog')!.close();
                  show(a);
                  card.scrollIntoView();
                },
              },
            },
            a.name,
          ),
        ),
      ),
      h('p', { class: 'go' }, out(`https://attack.mitre.org/techniques/${x.replace('.', '/')}/`, 'MITRE ATT&CK')),
    );
  };
  const from = [...new Set(K.actors.map((a) => a.from).filter((x) => !!x))] as string[],
    to = [...new Set(K.actors.flatMap((a) => a.to))],
    opt = (l: string[]) => l.map((c) => [c, place(c)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
  const f = filters(
    [
      { id: 'q', label: t('a_find'), wide: true },
      { id: 'from', label: t('a_from'), options: [['', t('allf')], ...opt(from)] },
      { id: 'to', label: t('a_to'), options: [['', t('allf')], ...opt(to)] },
      {
        id: 'm',
        label: t('a_mot'),
        options: [
          ['', t('allf')],
          ...['espionage', 'money', 'disruption', 'cause', 'influence'].map(
            (x) => [x, t(`a_mot_${x}` as Key)] as [string, string],
          ),
        ],
      },
      {
        id: 'lv',
        label: t('a_level'),
        options: [
          ['', t('allf')],
          ['ok', t('a_s_ok')],
          ['mid', t('a_s_mid')],
          ['low', t('a_s_low')],
        ],
      },
      {
        id: 'k',
        label: t('v_set'),
        value: 'a',
        options: [
          ['a', t('a_only')],
          ['', t('all')],
        ],
      },
    ],
    draw,
  );
  const text = new Map(
    K.actors.map((a) => [
      a,
      fold(
        `${a.name} ${a.alias.join(' ')} ${a.t.join(' ')} ${a.t.map((x) => tech.get(x)?.[1]).join(' ')} ${a.s.map((x) => soft.get(x)).join(' ')} ${a.from ? place(a.from) : ''} ${a.v?.join(' ') ?? ''}`,
      ),
    ]),
  );
  function draw(v = f.read()) {
    const q = fold(v.q),
      l = K.actors
        .filter(
          (a) =>
            (!v.k || q || v.m || v.lv || a.t.length) &&
            (!v.m || a.mot?.[0] === v.m) &&
            (!v.lv || level(a) === v.lv) &&
            (!v.from || a.from === v.from) &&
            (!v.to || a.to.includes(v.to)) &&
            (!q || text.get(a)!.includes(q)),
        )
        .sort(
          (a, b) =>
            Number(fold(`${b.name} ${b.alias.join(' ')}`).includes(q) && !!q) -
              Number(fold(`${a.name} ${a.alias.join(' ')}`).includes(q) && !!q) || b.t.length - a.t.length,
        );
    f.count(l.length, K.actors.length);
    pick.replaceChildren(
      ...l.slice(0, 250).map((a) =>
        h(
          'button',
          {
            type: 'button',
            'data-id': a.id,
            on: {
              click: () => {
                show(a);
                if (innerWidth <= 900) card.scrollIntoView();
              },
            },
          },
          h('b', null, a.name),
          h('em', null, a.from ? place(a.from) : ''),
          h('small', null, a.alias.join(', ') || t('a_unknown')),
        ),
      ),
    );
    if (!l.length) pick.append(h('p', { class: 'empty' }, t('none')));
    const now = by.get(location.hash.slice(1)) ?? l[0];
    if (now) show(now, false);
  }
  const top = Math.max(...K.tech.map((x) => x[3]), 1),
    mx = h(
      'div',
      { class: 'matrix' },
      K.tactics.map(([id, name]) =>
        h(
          'div',
          null,
          h('b', null, name),
          h(
            'span',
            null,
            K.tech
              .filter((x) => x[2].includes(id) && !x[0].includes('.'))
              .sort((a, b) => b[3] - a[3])
              .map((x) =>
                h('button', {
                  type: 'button',
                  style: { '--a': x[3] ? (0.15 + 0.85 * Math.sqrt(x[3] / top)).toFixed(2) : 0 },
                  title: `${x[0]} ${x[1]} (${x[3]})`,
                  'aria-label': `${x[0]} ${x[1]}, ${t('a_users', { n: x[3] })}`,
                  on: { click: () => technique(x[0]) },
                }),
              ),
          ),
        ),
      ),
    );
  app.replaceChildren(
    f.el,
    h('div', { class: 'split' }, pick, card),
    h('section', { class: 'fig' }, h('h2', null, t('a_matrix')), h('p', { class: 'note sec' }, t('a_matrix_s')), mx),
    h('p', { class: 'more sec' }, h('a', { class: 'btn', href: path(lang, 'method') }, t('t_method'))),
  );
  draw();
  web(K, (id) => {
    show(by.get(id)!);
    card.scrollIntoView({ block: 'start' });
  });
}
