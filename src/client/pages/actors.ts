import { follow, keep } from '../lib/shelf';
import { load, type Actor, type Infra, type Knowledge, type News, type Ransom } from '../lib/data';
import { $, fill, h, out, s } from '../lib/dom';
import { facts } from '../lib/events';
import { bars } from '../lib/charts';
import { life } from '../lib/life';
import { gather, links, type Tie } from '../lib/links';
import { saver } from '../lib/save';
import { ties as asStix } from '../lib/stix';
import { relations } from '../lib/ties';
import { day, HUE, lang, num, place, SOURCE, t } from '../lib/fmt';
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
  const go = (m: 'campaigns' | 'vulns' | 'malware', k: string) =>
    location.assign(`${path(lang, m)}#${encodeURIComponent(k)}`);
  /** Who is tied to whom: campaigns, flaws and indicators on the left, tools in the middle ring, groups that share the most tools on the right. */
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
        .slice(0, 5),
      // What the last investigations say: their indicators, and the flaws these groups are known to use.
      reps = K.reports.filter((r) => r.act?.includes(a.id) && r.n).slice(0, 3),
      left: [string, string, () => void][] = [
        ...camps.map((c) => [c!.name, HUE.phish, () => go('campaigns', c!.id)] as [string, string, () => void]),
        ...(a.v ?? []).slice(0, 4).map((x) => [x, HUE.kev, () => go('vulns', x)] as [string, string, () => void]),
        ...reps.map(
          (r) =>
            [`${num(r.n)} IOC, ${SOURCE[r.src]}`, HUE.ot, () => go('campaigns', r.id)] as [string, string, () => void],
        ),
      ];
    const mid = left.length ? W / 2 - 40 : 90,
      side = left.length ? W / 2 + 100 : 330;
    const near = new Map<Actor, string[]>();
    // A tool that thirty groups use ties nobody together: rare ones weigh more.
    for (const x of tools) for (const b of users.get(x)!) if (b !== a) (near.get(b) ?? near.set(b, []).get(b)!).push(x);
    const kin = [...near]
      .map(([b, l]) => [b, l, l.reduce((n, x) => n + 1 / users.get(x)!.length, 0)] as const)
      .sort((x, y) => y[2] - x[2])
      .slice(0, 7);
    if (!tools.length && !left.length) return null;
    const col = (l: unknown[], x: number) =>
        l.map((_, i) => [x, l.length === 1 ? cy : 34 + (i * (H - 68)) / (l.length - 1)] as const),
      pc = col(left, 170),
      pt = col(tools, side),
      pk = col(kin, W - 130);
    const line = (x1: number, y1: number, x2: number, y2: number, c = '') =>
      s('path', {
        d: `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`,
        fill: 'none',
        stroke: '#bccbc1',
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
        s('circle', { cx: x, cy: y, r, fill: fillc, stroke: '#071811', 'stroke-width': 2 }),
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
        left.map((_, i) => line(mid, cy, ...pc[i], 'flowing')),
        tools.map((_, i) => line(mid, cy, ...pt[i], 'flowing')),
        kin.flatMap(([, l], i) => l.map((x) => line(...pt[tools.indexOf(x)], ...pk[i]))),
        left.map(([n, c, f], i) => node(...pc[i], 6, c, n, 'end', f)),
        tools.map((x, i) => node(...pt[i], 6, HUE.c2, soft.get(x)!, 'start', () => go('malware', soft.get(x)!))),
        kin.map(([b], i) => node(...pk[i], 8, '#e3ede6', b.name, 'start', () => show(b))),
        node(mid, cy, 15, '#e5484d', a.name, 'middle'),
      ),
    );
  }
  /**
   * What other files say about the group, once its sheet is on screen: claims made under the same name, servers that
   * run its tools, articles, and every link with its source. None of it is an attribution.
   */
  async function more(a: Actor, room: Record<'life' | 'claims' | 'servers' | 'links', Element>) {
    const me = a.id,
      gone = () => card.dataset.id !== me,
      none = () => null;
    const [W, I, N] = await Promise.all([
      links().catch(none),
      load<Infra>('infra.json').catch(none),
      load<{ items: News[] }>('news.json').catch(none),
    ]);
    if (gone()) return;
    const node = W?.get(`a:${me}`),
      twin = node && W!.of(node).find((e) => e.rel === 'same'),
      key = twin && (twin.a.i === node.i ? twin.b.key : twin.a.key),
      R = key ? await load<Ransom>('ransomware.json').catch(none) : null,
      g = R?.groups.find((x) => x.g === key),
      told = (N?.items ?? []).filter((n) => n.act?.includes(me)),
      reps = K.reports.filter((r) => r.act?.includes(me) && r.at);
    if (gone()) return;
    fill(
      room.life,
      life(
        [
          ...a.c
            .map((c) => camp.get(c))
            .filter((c) => !!c?.from)
            .sort((x, y) => x!.from!.localeCompare(y!.from!))
            .slice(-12)
            .map((c) => ({ name: c!.name, marks: [[c!.from!, c!.to ?? c!.from!] as [string, string]] })),
          { name: t('a_reports'), marks: reps.map((r) => [r.at!, r.at!, r.title] as [string, string, string]) },
          {
            name: t('a_told'),
            kind: 'press' as const,
            marks: told.map((n) => [n.at.slice(0, 10), n.at.slice(0, 10), n.title] as [string, string, string]),
          },
          {
            name: t('a_claims'),
            kind: 'claim' as const,
            marks: g?.first && g.last ? [[g.first.slice(0, 10), g.last.slice(0, 10)] as [string, string]] : [],
          },
        ],
        t('a_life'),
        365,
      ),
    );
    if (g)
      fill(
        room.claims,
        h('h3', null, t('a_victims')),
        h('p', null, t('a_victims_n', { n: num(g.n), m: num(g.n30) })),
        h('p', { class: 'note' }, t('a_victims_s', { n: twin!.conf })),
        h(
          'p',
          { class: 'go' },
          h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(g.g)}` }, t('a_victims_go')),
        ),
      );
    const on = new Map<string, number>();
    for (const c of I?.c2 ?? []) if (c.soft && a.s.includes(c.soft)) on.set(c.soft, (on.get(c.soft) ?? 0) + 1);
    if (on.size)
      fill(
        room.servers,
        h('h3', null, t('a_servers')),
        h('p', { class: 'note' }, t('a_servers_s')),
        h(
          'ul',
          null,
          [...on]
            .sort((x, y) => y[1] - x[1])
            .map(([x, n]) =>
              h(
                'li',
                null,
                h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(soft.get(x) ?? x)}` }, soft.get(x) ?? x),
                h('span', { class: 'note' }, ` · ${t('a_servers_n', { n: num(n) })}`),
              ),
            ),
        ),
      );
    if (!node) return;
    await relations(room.links, [`a:${me}`]);
    const all: Tie[] = gather(W!.of(node), node).flatMap(({ e, also }) => [e, ...also]);
    room.links.append(
      saver(
        `actor-${me}`,
        () => ({
          head: ['from', 'relation', 'to', 'nature', 'source', 'date', 'confidence'],
          rows: all.map((e) => [e.a.name, e.rel, e.b.name, e.how, SOURCE[e.src] ?? e.src, e.date, e.conf]),
          stix: () => asStix(all, W!.at),
        }),
        true,
      ),
    );
  }
  function show(a: Actor, push = true) {
    card.dataset.id = a.id;
    const room = {
      life: h('section', { class: 'late' }),
      claims: h('section', { class: 'late' }),
      servers: h('section', { class: 'late' }),
      links: h('section', { class: 'late' }),
    };
    const phases = K.tactics
      .map(([id, name]) => ({ name, v: a.t.filter((x) => tech.get(x)?.[2].includes(id)).length }))
      .filter((x) => x.v);
    if (push) history.replaceState(null, '', `${location.pathname}${location.search}#${a.id}`);
    pick.querySelectorAll('[aria-current]').forEach((x) => x.removeAttribute('aria-current'));
    pick.querySelector(`[data-id="${a.id}"]`)?.setAttribute('aria-current', 'true');
    const g = net(a),
      rep = K.reports.filter((r) => r.act?.includes(a.id)).slice(0, 8),
      chips = (l: Node[]) => h('div', { class: 'chips' }, l);
    fill(
      card,
      h('h2', null, a.name),
      h('p', { class: 'acts' }, follow('a', a.id, a.name), keep(a.id, a.name, `${path(lang, 'actors')}#${a.id}`)),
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
        [t('a_mod'), a.mod && day(a.mod)],
      ]),
      a.from ? h('p', { class: 'note' }, t('a_from_s')) : null,
      room.life,
      room.claims,
      g ? h('section', null, h('h3', null, t('a_graph')), h('p', { class: 'note' }, t('a_graph_s')), g) : null,
      a.t.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_tech')} (${a.t.length})`),
            h('p', { class: 'note' }, t('a_phases')),
            bars({ rows: phases, color: HUE.attack, val: num }),
            h(
              'details',
              null,
              h('summary', null, t('details')),
              chips(a.t.map((x) => h('a', { href: `${path(lang, 'matrix')}#${x}` }, `${x} ${tech.get(x)?.[1] ?? ''}`))),
            ),
          )
        : null,
      a.s.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_tools')} (${a.s.length})`),
            chips(
              a.s
                .slice(0, 40)
                .map((x) =>
                  h(
                    'a',
                    { href: `${path(lang, 'malware')}#${encodeURIComponent(soft.get(x) ?? x)}` },
                    soft.get(x) ?? x,
                  ),
                ),
            ),
          )
        : null,
      room.servers,
      a.v?.length
        ? h(
            'section',
            null,
            h('h3', null, `${t('a_cve')} (${a.v.length})`),
            chips(a.v.slice(0, 40).map((x) => h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${x}` }, x))),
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
                    h('a', { href: `${path(lang, 'campaigns')}#${c!.id}` }, c!.name),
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
                  h('a', { href: `${path(lang, 'campaigns')}#${encodeURIComponent(r.id)}` }, r.title),
                  h('span', { class: 'note' }, ` ${SOURCE[r.src]}${r.at ? ` · ${day(r.at)}` : ''}`),
                ),
              ),
            ),
          )
        : null,
      room.links,
      h('h3', null, t('k_refs')),
      h(
        'p',
        { class: 'go' },
        out(a.url, a.id.startsWith('G') ? 'MITRE ATT&CK' : 'MISP Galaxy'),
        a.refs.slice(0, 6).map((u) => out(u, new URL(u).hostname)),
      ),
    );
    void more(a, room).catch(() => {});
  }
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
  let shown: Actor[] = [];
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
    shown = l;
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
  app.replaceChildren(
    f.el,
    h('div', { class: 'split' }, pick, card),
    saver('actors', () => ({
      head: 'id,name,aliases,attributed_to,attribution_confidence,targets,sectors,motive,techniques,software,cve,url'.split(
        ',',
      ),
      rows: shown.map((a) => [
        a.id,
        a.name,
        a.alias.join(' | '),
        a.from,
        a.conf,
        a.to.join(' '),
        a.sectors.join(' | '),
        a.mot?.[0],
        a.t.join(' '),
        a.s.map((x) => soft.get(x) ?? x).join(' | '),
        a.v?.join(' '),
        a.url,
      ]),
    })),
    h('p', { class: 'more sec' }, h('a', { class: 'btn', href: path(lang, 'matrix') }, t('a_matrix'))),
  );
  draw();
  web(K, (id) => {
    show(by.get(id)!);
    card.scrollIntoView({ block: 'start' });
  });
}
