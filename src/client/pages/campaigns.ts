import { keep } from '../lib/shelf';
import { path } from '../../i18n';
import { load, type Camp, type Campaigns, type Knowledge, type Matrix, type Report, type Summary } from '../lib/data';
import { $, h, out, onWidth, s } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { ago, day, defang, HUE, lang, month, num, SOURCE, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { indicators, bundle } from '../lib/stix';
import { filters, fold, grow, hero, table } from '../lib/table';

const span = (c: Camp) =>
  [c.from && month(c.from, true), c.to && c.to !== c.from && month(c.to, true)].filter(Boolean).join(' – ');
export default async function (app: HTMLElement) {
  const [C, K, A, S] = await Promise.all([
    load<Campaigns>('campaigns.json'),
    load<Knowledge>('actors.json'),
    load<Matrix>('attack.json'),
    load<Summary>('summary.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(C.at) });
  const actor = new Map(K.actors.map((a) => [a.id, a])),
    soft = new Map(A.soft.map((x) => [x[0], x[1]])),
    tech = new Map([...A.ent.tech, ...A.ics.tech].map((x) => [x[0], x[1]]));
  const link = (page: 'actors' | 'malware' | 'matrix' | 'vulns', key: string, text: string, mono = false) =>
    h('a', { href: `${path(lang, page)}#${encodeURIComponent(key)}`, class: mono ? 'mono' : '' }, text);
  const chips = (l: Node[]) => l.length > 0 && h('p', { class: 'chips' }, l);
  const open = (c: Camp) => {
    history.replaceState(null, '', `#${c.id}`);
    const to = [...new Set(c.g.flatMap((g) => actor.get(g)?.sectors ?? []))];
    dialog(
      c.name,
      h('p', { class: 'acts' }, keep(c.id, c.name, `${path(lang, 'campaigns')}#${encodeURIComponent(c.id)}`)),
      h(
        'p',
        { class: 'tags' },
        h('span', { class: 'mono' }, c.id),
        h('span', null, span(c)),
        c.ot ? h('span', { class: 'type ot' }, t('ot')) : null,
      ),
      h('p', { lang: 'en' }, c.what),
      facts([
        [t('k_actor'), chips(c.g.map((g) => link('actors', g, actor.get(g)?.name ?? g)))],
        [t('ca_soft'), chips(c.s.map((x) => link('malware', soft.get(x) ?? x, soft.get(x) ?? x)))],
        ['CVE', chips((c.v ?? []).map((x) => link('vulns', x, x, true)))],
        [t('a_tech'), chips(c.t.map((x) => link('matrix', x, `${x} ${tech.get(x) ?? ''}`)))],
        [t('ca_secs'), to.length > 0 && to.join(', ')],
      ]),
      h('p', { class: 'note' }, t('ca_noioc')),
      h('p', { class: 'go' }, out(c.url, 'MITRE ATT&CK')),
    );
  };
  const file = (r: Report) => {
    history.replaceState(null, '', `#${encodeURIComponent(r.id)}`);
    dialog(
      r.title,
      h('p', { class: 'acts' }, keep(r.id, r.title, `${path(lang, 'campaigns')}#${encodeURIComponent(r.id)}`)),
      h(
        'p',
        { class: 'tags' },
        h('span', { class: 'type report' }, SOURCE[r.src] ?? r.src),
        r.at ? h('span', null, day(r.at)) : null,
      ),
      facts([
        [t('k_actor'), chips((r.act ?? []).map((g) => link('actors', g, actor.get(g)?.name ?? g)))],
        [t('k_mal'), chips((r.mal ?? []).map((x) => link('malware', x, x)))],
        ['CVE', chips((r.v ?? []).map((x) => link('vulns', x, x, true)))],
        [t('a_tech'), chips((r.t ?? []).map((x) => link('matrix', x, `${x} ${tech.get(x) ?? ''}`)))],
        [t('ca_iocs'), r.n > 0 && num(r.n)],
      ]),
      r.ioc?.length
        ? h(
            'div',
            null,
            h('h3', null, t('ca_iocs')),
            h(
              'p',
              { class: 'note' },
              r.n > r.ioc.length ? t('ca_part', { n: r.ioc.length, m: num(r.n) }) : t('i_never'),
            ),
            h(
              'ul',
              { class: 'iocs mono' },
              r.ioc.map((x) =>
                h('li', null, h('a', { href: `${path(lang, 'ioc')}#${encodeURIComponent(x)}` }, defang(x))),
              ),
            ),
            saver(
              `investigation-${r.at ?? ''}`,
              () => ({
                head: ['indicator', 'report', 'source', 'published', 'url'],
                rows: r.ioc!.map((x) => [x, r.title, SOURCE[r.src] ?? r.src, r.at, r.url]),
                stix: async () =>
                  bundle(
                    await indicators(
                      r.ioc!.map((v) => ({
                        v,
                        from: r.at ?? C.at,
                        why: r.title,
                        src: SOURCE[r.src] ?? r.src,
                        url: r.url,
                        conf: 80,
                      })),
                      { name: r.title, at: r.at ?? C.at, url: r.url, src: SOURCE[r.src] ?? r.src },
                    ),
                  ),
              }),
              true,
            ),
          )
        : null,
      h('p', { class: 'go' }, out(r.url, t('k_original'))),
    );
  };
  // ── chronology of the campaigns: one line each, from the first to the last month observed
  const dated = C.camps.filter((c) => c.from).sort((a, b) => (a.from! < b.from! ? -1 : 1)),
    num_ = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
  const lo = num_('2015-01'),
    hi = num_(new Date().toISOString().slice(0, 7)),
    line = h('div', { class: 'chart' });
  onWidth(line, (W) => {
    const X = (m: number) => ((Math.max(m, lo) - lo) / (hi - lo + 1)) * (W - 8) + 4,
      ends: number[] = [],
      put = dated
        .filter((c) => num_(c.to ?? c.from!) >= lo)
        .map((c) => {
          const a = X(num_(c.from!)),
            b = Math.max(a + 7, X(num_(c.to ?? c.from!) + 1)),
            text = c.name.length * 6.6 + 10,
            flip = b + text > W,
            from = flip ? a - text : a,
            to = flip ? b : b + text;
          let r = ends.findIndex((e) => e < from);
          if (r < 0) r = ends.length;
          ends[r] = to + 6;
          return { c, a, b, r, flip };
        });
    const H = ends.length * 24 + 28,
      years = Array.from({ length: Math.floor((hi - lo) / 12) + 1 }, (_, i) => 2015 + i);
    line.replaceChildren(
      s(
        'svg',
        { width: W, height: H, role: 'group', 'aria-label': t('ca_line') },
        years.map((y) => [
          s('line', { class: 'grid', x1: X(y * 12), x2: X(y * 12), y1: 0, y2: H - 20 }),
          W > 640 || y % 3 === 0 ? s('text', { x: X(y * 12) + 3, y: H - 5 }, y) : null,
        ]),
        put.map(({ c, a, b, r, flip }) => {
          const g = s(
            'g',
            { class: 'camp', tabindex: 0, role: 'button', 'aria-label': `${c.name}, ${span(c)}` },
            s('rect', { x: a, y: r * 24 + 5, width: b - a, height: 12, rx: 4, fill: c.ot ? HUE.ot : HUE.c2 }),
            s('text', { x: flip ? a - 6 : b + 6, y: r * 24 + 15, 'text-anchor': flip ? 'end' : 'start' }, c.name),
          );
          g.addEventListener('click', () => open(c));
          g.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              open(c);
            }
          });
          return g;
        }),
      ),
    );
  });
  let shown: Report[] = [];
  const list = grow<Report>(
    (r) =>
      h(
        'tr',
        null,
        h('td', { class: 'cut' }, h('button', { type: 'button', class: 'k', on: { click: () => file(r) } }, r.title)),
        h(
          'td',
          { class: 'cut' },
          [...(r.act ?? []).map((g) => actor.get(g)?.name ?? g), ...(r.mal ?? [])].slice(0, 4).join(', ') || '–',
        ),
        h('td', { class: 'r', 'data-h': 'IOC' }, num(r.n)),
        h('td', null, SOURCE[r.src] ?? r.src),
        h('td', { class: 'r' }, r.at ? day(r.at) : '–'),
      ),
    table([[t('ca_inv')], [t('ca_named')], ['IOC', 'r'], [t('source')], [t('r_date'), 'r']]),
    15,
  );
  const camps = grow<Camp>(
    (c) =>
      h(
        'tr',
        null,
        h('td', { class: 'cut' }, h('button', { type: 'button', class: 'k', on: { click: () => open(c) } }, c.name)),
        h('td', { class: 'cut' }, c.g.map((g) => actor.get(g)?.name ?? g).join(', ') || '–'),
        h('td', { class: 'r', 'data-h': t('a_tech') }, num(c.t.length)),
        h(
          'td',
          { class: 'cut' },
          c.s
            .map((x) => soft.get(x) ?? x)
            .slice(0, 4)
            .join(', ') || '–',
        ),
        h('td', { class: 'r' }, span(c)),
      ),
    table([[t('ca_name')], [t('k_actor')], [t('a_tech'), 'r'], [t('ca_soft')], [t('f_period'), 'r']]),
    15,
  );
  const f = filters(
    [
      { id: 'q', label: t('ca_find'), wide: true },
      {
        id: 'src',
        label: t('f_source'),
        options: [
          ['', t('allf')],
          ...[...new Set(C.reports.map((r) => r.src))].map((x) => [x, SOURCE[x] ?? x] as [string, string]),
        ],
      },
      {
        id: 'a',
        label: t('ca_named'),
        options: [
          ['', t('allf')],
          ['1', t('ca_only')],
        ],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const q = fold(v.q),
      names = (l: string[]) => l.map((g) => actor.get(g)?.name ?? '').join(' ');
    shown = C.reports.filter(
      (r) =>
        (!v.src || r.src === v.src) &&
        (!v.a || r.act?.length || r.mal?.length) &&
        (!q || fold(`${r.title} ${names(r.act ?? [])} ${r.mal?.join(' ') ?? ''} ${r.v?.join(' ') ?? ''}`).includes(q)),
    );
    f.count(shown.length, C.reports.length);
    list.show(shown);
    camps.show(
      C.camps.filter(
        (c) => !q || fold(`${c.name} ${c.id} ${c.what} ${names(c.g)} ${c.v?.join(' ') ?? ''}`).includes(q),
      ),
    );
  }
  app.replaceChildren(
    hero(
      ['c2', num(S.kpi.camps30), t('q_camps30'), t('p_30')],
      ['apt', num(C.reports.filter((r) => r.act?.length || r.mal?.length).length), t('ca_k2'), t('ma_k4_s')],
      ['c2', num(C.camps.length), t('ca_k3'), 'MITRE ATT&CK'],
      ['ot', num(C.camps.filter((c) => c.ot).length), t('ca_k4'), 'MITRE ATT&CK for ICS'],
    ),
    f.el,
    h('h2', { class: 'sec' }, t('ca_recent')),
    h('p', { class: 'note' }, t('ca_recent_s')),
    saver('investigations', () => ({
      head: ['id', 'title', 'source', 'published', 'indicators', 'groups', 'malware', 'cve', 'techniques', 'url'],
      rows: shown.map((r) => [
        r.id,
        r.title,
        SOURCE[r.src] ?? r.src,
        r.at,
        r.n,
        r.act?.map((g) => actor.get(g)?.name ?? g).join(' | '),
        r.mal?.join(' | '),
        r.v?.join(' '),
        r.t?.join(' '),
        r.url,
      ]),
    })),
    list.el,
    h('h2', { class: 'sec' }, t('ca_line')),
    h('p', { class: 'note' }, t('ca_line_s')),
    h('div', { class: 'fig scroll' }, line),
    camps.el,
  );
  draw();
  const from = () => {
    let k = '';
    try {
      k = decodeURIComponent(location.hash.slice(1));
    } catch {}
    const c = C.camps.find((x) => x.id === k),
      r = C.reports.find((x) => x.id === k);
    if (c) open(c);
    else if (r) file(r);
  };
  from();
  addEventListener('hashchange', from);
}
