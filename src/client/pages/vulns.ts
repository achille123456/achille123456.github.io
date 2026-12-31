import { follow, keep } from '../lib/shelf';
import { bars, columns, figure, hideTip, showTip } from '../lib/charts';
import { load, type Summary, type Vuln, moment } from '../lib/data';
import { $, fill, h, onWidth, out, s } from '../lib/dom';
import { product, why } from '../desk';
import { dialog, facts, measures, priTag } from '../lib/events';
import { likes, prefer } from '../lib/prefs';
import { saver } from '../lib/save';
import { relations } from '../lib/ties';
import { fixedIn, rank, type Mine } from '../../../pipeline/priority.mjs';
import { flawPath, path, type Key } from '../../i18n';
import { ago, day, HUE, lang, month, num, pct, settled, SOURCE, t } from '../lib/fmt';
import { flaws } from '../scenes';
import { filters, fold, grow, hero, table } from '../lib/table';
const sev = (x: number | null) =>
  x === null ? null : x >= 9 ? 'critical' : x >= 7 ? 'high' : x >= 4 ? 'medium' : 'low';
const score = (v: Vuln) => {
  const g = sev(v.s);
  return g ? h('span', { class: `sev ${g}`, title: t(`s_${g}`) }, v.s!.toFixed(1)) : '–';
};
/** What the reader said of each product: how exposed, how vital. It stays in this browser. */
const stock = new Map<string, Mine>();
try {
  for (const [k, open, asset] of JSON.parse(likes('stock') ?? '[]'))
    if (typeof k === 'string') stock.set(k, { open: String(open ?? ''), asset: String(asset ?? '') });
} catch {}
const item = (v: Vuln) => `${v.ve}|${v.p}`,
  mine = (v: Vuln) => stock.get(item(v)),
  total = (v: Vuln) => rank(v, mine(v)).score;
function tell(v: Vuln, m: Mine) {
  if (m.open || m.asset) stock.set(item(v), m);
  else stock.delete(item(v));
  prefer('stock', JSON.stringify([...stock].slice(-300).map(([k, x]) => [k, x.open, x.asset])));
}
/** The score, question by question, and the two questions that only the reader can answer. */
function scale(v: Vuln, changed: () => void) {
  const box = h('section', { class: 'scale' });
  const draw = () => {
    const r = rank(v, mine(v)),
      ask = (id: 'open' | 'asset', l: string[]) => {
        const el = h(
          'select',
          null,
          h('option', { value: '' }, t('vs_none')),
          l.map((x) => h('option', { value: x }, t(`vs_${x}` as Key))),
        );
        el.value = mine(v)?.[id] ?? '';
        el.addEventListener('change', () => {
          tell(v, { ...mine(v), [id]: el.value });
          draw();
          box.querySelectorAll('select')[id === 'open' ? 0 : 1].focus();
          changed();
        });
        return h('label', null, t(`vs_q_${id}`), el);
      };
    fill(
      box,
      h('h3', null, t('vs_title')),
      h(
        'p',
        { class: 'total' },
        h('b', null, num(r.score)),
        h('span', null, '/100'),
        h('small', { class: 'note' }, r.known < 100 ? t('vs_known', { n: r.known }) : t('vs_full')),
      ),
      h(
        'dl',
        null,
        r.parts.map(([k, w, x]) =>
          h(
            'div',
            { class: x === null ? 'off' : '' },
            h('dt', null, t(`vs_${k}`), h('small', { class: 'note' }, ` ${pct(w / 100)}`)),
            h(
              'dd',
              null,
              h('i', { style: { '--v': x ?? 0 } }),
              x === null ? t(k === 'open' || k === 'asset' ? 'vs_you' : 'vs_na') : num(Math.round(x * 100)),
            ),
          ),
        ),
      ),
      h(
        'div',
        { class: 'ask' },
        ask('open', ['internet', 'inside', 'apart']),
        ask('asset', ['vital', 'major', 'minor']),
      ),
      h('p', { class: 'note' }, t('vs_s')),
    );
  };
  draw();
  return box;
}
/** Every sign that it is used, with who says so and since when. A public exploit is not an attack. */
function proofs(v: Vuln) {
  const l: [string, string, string | null | undefined][] = [];
  if (v.k) l.push([t('vp_kev'), 'CISA KEV', v.a]);
  if (v.eu) l.push([t('vp_eu'), 'ENISA EUVD', v.eu[1] || null]);
  if (v.ss?.[0] === 2) l.push([t('vp_act'), 'CISA SSVC', v.ss[3]]);
  if (v.r) l.push([t('vp_ransom'), 'CISA KEV', null]);
  for (const x of v.x?.m ?? []) l.push([t('vp_msf', { x }), 'Metasploit', null]);
  for (const x of v.x?.e ?? []) l.push([t('vp_edb', { x }), 'Exploit-DB', null]);
  if (v.ss?.[0] === 1) l.push([t('vp_poc'), 'CISA SSVC', v.ss[3]]);
  else if (v.x?.p) l.push([t('vp_poc'), 'NIST NVD', null]);
  return h(
    'section',
    null,
    h('h3', null, t('vp_title')),
    l.length
      ? h(
          'table',
          { class: 'proofs' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              [t('vp_what'), t('source'), t('r_date')].map((x) => h('th', { scope: 'col' }, x)),
            ),
          ),
          h(
            'tbody',
            null,
            l.map(([a, b, d]) => h('tr', null, h('td', null, a), h('td', null, b), h('td', null, d ? day(d) : '–'))),
          ),
        )
      : h('p', null, t('vp_none')),
  );
}
export default async function (app: HTMLElement) {
  const [{ at, vulns }, S] = await Promise.all([
    load<{ at: string; epss: string | null; vulns: Vuln[] }>('vulns.json'),
    load<Summary>('summary.json'),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(at) });
  const kev = vulns.filter((v) => v.k);
  const used = (v: Vuln) => !!(v.k || v.eu || v.ss?.[0] === 2),
    public_ = (v: Vuln) => !!(v.x?.m?.length || v.x?.e?.length || v.x?.p || v.ss?.[0] === 1);
  const open = (v: Vuln) => {
    history.replaceState(null, '', `#${v.c}`);
    const tied = h('section', { class: 'late' }),
      safe = fixedIn(v.ver);
    dialog(
      v.c,
      h('p', null, h('strong', null, product(v))),
      h(
        'p',
        { class: 'acts' },
        follow('cve', v.c, v.c),
        keep(v.c, `${v.c} · ${product(v)}`, `${path(lang, 'vulns')}#${v.c}`),
        // Pages are written every three hours: a flaw of the day may not have its own yet.
        v.k && v.a && settled(v.a) ? h('a', { class: 'mini', href: flawPath(lang, v.c) }, t('flp_page')) : null,
      ),
      used(v) ? h('p', { class: 'verdict bad' }, t('v_used')) : null,
      measures(sev(v.s) ?? 'low', null, v.pr),
      h('p', { class: 'note' }, v.wy.length ? t('v_why', { w: why(v) }) : t('v_why0')),
      h('p', { lang: 'en' }, v.w),
      scale(v, () => draw()),
      proofs(v),
      facts([
        [
          t('v_ver'),
          v.ver?.length
            ? h(
                'ul',
                { class: 'mono list' },
                v.ver.map((x) => h('li', null, x)),
              )
            : t('v_verno'),
        ],
        [
          t('v_safe'),
          safe.length &&
            h(
              'span',
              null,
              h('span', { class: 'mono' }, safe.join(', ')),
              h('small', { class: 'note' }, ` · ${t('v_safe_s')}`),
            ),
        ],
        ['CVSS', v.s !== null && h('span', null, score(v), v.sv ? ` (v${v.sv})` : '')],
        [t('v_vec'), v.vec && h('code', null, v.vec)],
        [t('v_epss_l'), v.e !== null && pct(v.e, 1)],
        [
          t('v_exploit'),
          v.k
            ? t('v_by_kev', { d: v.a ? day(v.a) : '' })
            : v.eu
              ? t('v_by_eu', { d: day(v.eu[1] || v.eu[0]) })
              : v.ss?.[0] === 2
                ? t('v_by_ss')
                : t('v_unk'),
        ],
        [
          t('v_public'),
          public_(v)
            ? [
                v.x?.m?.length ? `Metasploit: ${v.x.m.length}` : null,
                v.x?.e?.length ? `${v.x?.m?.length ? ' · ' : ''}Exploit-DB: ${v.x.e.length}` : null,
                !v.x?.m?.length && !v.x?.e?.length ? t('v_poc') : null,
              ]
            : t('v_nopublic'),
        ],
        [t('v_patch'), v.fx ? t('v_fixed') : v.k ? t('v_fix_kev') : t('v_nofix')],
        [t('v_do'), v.do && h('span', { lang: 'en' }, v.do)],
        [t('v_added'), v.a && day(v.a)],
        [t('v_due'), v.d && day(v.d)],
        [t('k_ransomuse'), v.r && '✓'],
        ['CWE', v.cwe.join(', ')],
        [
          'CISA SSVC',
          v.ss &&
            [t(`v_ss${v.ss[0]}` as Key), v.ss[1] ? t('y_auto') : null, v.ss[2] ? t('v_total_i') : null]
              .filter(Boolean)
              .join(', '),
        ],
        [t('ot'), v.ot && h('a', { href: `${path(lang, 'ot')}#${v.ot}` }, v.ot)],
        [t('v_pubd'), v.pub && day(v.pub)],
        [t('v_mod'), v.m && day(v.m)],
        [
          t('source'),
          [
            v.k && 'CISA KEV',
            'NIST NVD',
            'FIRST EPSS',
            v.ss && 'CISA SSVC',
            v.eu && 'ENISA EUVD',
            v.x?.m && 'Metasploit',
            v.x?.e && 'Exploit-DB',
          ]
            .filter(Boolean)
            .join(', '),
        ],
      ]),
      h('p', { class: 'note' }, t('v_own')),
      v.adv?.length
        ? h(
            'div',
            null,
            h('h3', null, t('v_adv')),
            h(
              'ul',
              null,
              v.adv.map(([src, title, url]) => h('li', null, out(url, `${SOURCE[src] ?? src} · ${title}`))),
            ),
          )
        : null,
      tied,
      h(
        'div',
        null,
        h('h3', null, t('v_refs')),
        h(
          'ul',
          null,
          v.u.map((u) => h('li', null, out(u, new URL(u).hostname + new URL(u).pathname.slice(0, 60)))),
          h('li', null, out(`https://nvd.nist.gov/vuln/detail/${v.c}`, `${t('v_official')} (NVD)`)),
          h('li', null, out(`https://www.cve.org/CVERecord?id=${v.c}`, 'CVE.org')),
        ),
      ),
    );
    void relations(tied, [`v:${v.c}`]).catch(() => {});
  };
  const list = grow<Vuln>(
    (v) =>
      h(
        'tr',
        { class: v.k ? 'act' : '' },
        h(
          'td',
          null,
          h('button', { type: 'button', class: 'k mono', on: { click: () => open(v) } }, v.c),
          v.k ? h('div', { class: 'hot' }, t(v.r ? 'v_ransom' : 'v_kev')) : null,
        ),
        h(
          'td',
          { class: 'cut' },
          h('strong', null, product(v)),
          h('div', { class: 'note' }, v.n ?? (v.w.length > 130 ? `${v.w.slice(0, 130).replace(/\s\S*$/, '')}…` : v.w)),
        ),
        h('td', { 'data-h': t('f_pri') }, priTag(v.pr), h('small', { class: 'note of' }, `${num(total(v))}/100`)),
        h('td', { class: 'r', 'data-h': 'CVSS' }, score(v)),
        h('td', { class: 'r', 'data-h': 'EPSS' }, v.e === null ? '–' : pct(v.e, v.e < 0.1 ? 1 : 0)),
        h(
          'td',
          { class: 'cut', 'data-h': t('v_exp') },
          used(v) ? h('span', { class: 'hot' }, t('v_x_used')) : public_(v) ? t('v_x_pub') : '–',
        ),
        h('td', { class: 'r', 'data-h': t('v_patch') }, v.fx ? h('span', { class: 'yes' }, t('v_fixed')) : '–'),
        h('td', { class: 'r', 'data-h': `${v.k ? 'KEV' : 'NVD'}` }, (v.a ?? v.pub) ? day((v.a ?? v.pub)!) : '–'),
      ),
    table([
      ['CVE'],
      [t('v_product')],
      [t('f_pri')],
      ['CVSS', 'r'],
      ['EPSS', 'r'],
      [t('v_exp')],
      [t('v_patch'), 'r'],
      [t('r_date'), 'r'],
    ]),
  );
  const many = new Map<string, number>();
  for (const v of vulns) many.set(v.ve, (many.get(v.ve) ?? 0) + 1);
  const vendors = [...many]
    .filter(([x, n]) => x && n > 1)
    .map(([x]) => x)
    .sort((a, b) => a.localeCompare(b));
  const f = filters(
    [
      { id: 'q', label: t('v_find'), wide: true },
      {
        id: 'l',
        label: t('v_set'),
        options: [
          ['', t('allf')],
          ['kev', t('v_kev')],
          ['new', t('v_new')],
          ['ransom', t('v_ransom')],
          ['patch', t('v_haspatch')],
          ['exp', t('v_public')],
          ['ot', t('ot')],
          ['mine', t('vs_mine')],
        ],
      },
      {
        id: 'pri',
        label: t('f_pri'),
        options: [
          ['', t('allf')],
          ...(['1', '2', '3', '4'] as const).map((x) => [x, t(`pr_${x}`)] as [string, string]),
        ],
      },
      {
        id: 've',
        label: t('v_vendor'),
        options: [['', t('allf')], ...vendors.map((x) => [x, x] as [string, string])],
      },
      {
        id: 'sev',
        label: t('f_sev'),
        options: [
          ['', t('allf')],
          ...(['critical', 'high', 'medium', 'low'] as const).map((x) => [x, t(`s_${x}`)] as [string, string]),
        ],
      },
      {
        id: 'epss',
        label: 'EPSS',
        options: [['', t('allf')], ...['0.1', '0.5', '0.9'].map((x) => [x, `≥ ${pct(Number(x))}`] as [string, string])],
      },
      {
        id: 'p',
        label: t('f_period'),
        options: [
          ['', t('allf')],
          ['7', t('p_7')],
          ['30', t('p_30')],
          ['90', t('p_90')],
          ['365', t('p_365')],
        ],
      },
      {
        id: 'o',
        label: t('f_sort'),
        value: 'p',
        options: [
          ['p', t('f_pri')],
          ['r', t('vs_title')],
          ['d', t('r_date')],
          ['e', 'EPSS'],
          ['s', 'CVSS'],
          ['m', t('v_mod')],
        ],
      },
    ],
    draw,
  );
  let shown: Vuln[] = [];
  function draw(v = f.read()) {
    const q = fold(v.q),
      since = v.p ? new Date(moment() - Number(v.p) * 864e5).toISOString() : '',
      d = (x: Vuln) => x.a ?? x.pub ?? '';
    const l = (shown = vulns.filter(
      (x) =>
        (!v.l ||
          (v.l === 'kev'
            ? x.k
            : v.l === 'new'
              ? !x.k
              : v.l === 'patch'
                ? x.fx
                : v.l === 'exp'
                  ? public_(x)
                  : v.l === 'ot'
                    ? x.ot
                    : v.l === 'mine'
                      ? mine(x)
                      : x.r)) &&
        (!v.pri || x.pr === Number(v.pri)) &&
        (!v.ve || x.ve === v.ve) &&
        (!v.sev || sev(x.s) === v.sev) &&
        (!v.epss || (x.e ?? 0) >= Number(v.epss)) &&
        (!since || d(x) > since) &&
        (!q || q.split(/\s+/).every((w) => fold(`${x.c} ${x.ve} ${x.p} ${x.n ?? ''} ${x.w}`).includes(w))),
    ));
    const sum = new Map(v.o === 'r' ? l.map((x) => [x, total(x)]) : []);
    l.sort(
      v.o === 'e'
        ? (a, b) => (b.e ?? -1) - (a.e ?? -1)
        : v.o === 's'
          ? (a, b) => (b.s ?? -1) - (a.s ?? -1)
          : v.o === 'm'
            ? (a, b) => ((a.m ?? '') < (b.m ?? '') ? 1 : -1)
            : v.o === 'r'
              ? (a, b) => sum.get(b)! - sum.get(a)!
              : v.o === 'p'
                ? (a, b) => a.pr - b.pr || (d(a) < d(b) ? 1 : -1)
                : (a, b) => (d(a) < d(b) ? 1 : -1),
    );
    f.count(l.length, vulns.length);
    list.show(l);
  }
  const hot = kev
    .filter((v) => v.pr === 1 && v.a && moment() - Date.parse(v.a) < 14 * 864e5)
    .sort((a, b) => (a.a! < b.a! ? 1 : -1))
    .slice(0, 6);
  const by = (k: (v: Vuln) => string | undefined) => {
    const m = new Map<string, number>();
    for (const v of kev) {
      const x = k(v);
      if (x) m.set(x, (m.get(x) ?? 0) + 1);
    }
    return m;
  };
  const ms = [...by((v) => v.a?.slice(0, 7))].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-36),
    vend = [...by((v) => v.ve)].sort((a, b) => b[1] - a[1]);
  const dots = kev.filter((v) => v.s !== null && v.e !== null),
    el = h('div', { class: 'chart' }),
    H = 330;
  onWidth(el, (W) => {
    const X = (x: number) => 42 + ((x - 2) / 8) * (W - 58),
      Y = (e: number) => H - 34 - e * (H - 50);
    const mark = (v: Vuln, e: Element) => {
      const b = e.getBoundingClientRect();
      showTip(
        b.left + b.width / 2,
        b.top,
        v.c,
        [`${v.ve} ${v.p}`, ''],
        ['CVSS', v.s!.toFixed(1)],
        ['EPSS', pct(v.e!, 1)],
      );
    };
    const c = s(
      'g',
      null,
      dots.map((v, i) => {
        const j = (((i * 0.618) % 1) - 0.5) * ((W - 58) / 90);
        return s('circle', {
          class: 'dot',
          cx: (X(Math.max(2, v.s!)) + j).toFixed(1),
          cy: Y(v.e!).toFixed(1),
          r: 4,
          fill: v.r ? HUE.ransom : HUE.kev,
          'fill-opacity': 0.62,
          'data-i': i,
        });
      }),
    );
    const hit = (e: Event) => {
      const i = (e.target as Element).getAttribute?.('data-i');
      return i === null || i === undefined ? null : dots[Number(i)];
    };
    c.addEventListener('pointerover', (e) => {
      const v = hit(e);
      if (v) mark(v, e.target as Element);
    });
    c.addEventListener('pointerout', hideTip);
    c.addEventListener('click', (e) => {
      const v = hit(e);
      if (v) {
        hideTip();
        open(v);
      }
    });
    el.replaceChildren(
      s(
        'svg',
        { width: W, height: H, role: 'img', 'aria-label': t('v_scatter') },
        [0, 0.25, 0.5, 0.75, 1].map((e) => [
          s('line', { class: 'grid', x1: 42, x2: W, y1: Y(e), y2: Y(e) }),
          s('text', { x: 36, y: Y(e) + 4, 'text-anchor': 'end' }, pct(e)),
        ]),
        [2, 4, 6, 8, 10].map((x) => s('text', { x: X(x), y: H - 14, 'text-anchor': 'middle' }, x)),
        s('text', { x: W - 4, y: H - 1, 'text-anchor': 'end' }, 'CVSS →'),
        s('text', { x: 2, y: 9 }, '↑ EPSS'),
        c,
      ),
    );
  });
  app.replaceChildren(
    hero(
      ['kev', num(S.kpi.kev), t('v_total')],
      ['kev', num(S.kpi.kev30), t('k4'), t('p_30')],
      ['ransom', num(S.kpi.kevRansom), t('v_ransom')],
      ['kev', num(S.kpi.critEpss), t('v_half')],
      ['attack', S.kpi.published14 === null ? '–' : num(S.kpi.published14), t('v_pub14')],
    ),
    hot.length
      ? h(
          'section',
          null,
          h('h2', null, t('v_hot')),
          h(
            'ul',
            { class: 'hots' },
            hot.map((v) =>
              h(
                'li',
                null,
                h(
                  'button',
                  { type: 'button', on: { click: () => open(v) } },
                  h('span', { class: 'mono' }, v.c),
                  h('b', null, product(v)),
                  h(
                    'small',
                    null,
                    [v.s !== null && `CVSS ${v.s.toFixed(1)}`, v.e !== null && `EPSS ${pct(v.e)}`, day(v.a!)]
                      .filter(Boolean)
                      .join(' · '),
                  ),
                ),
              ),
            ),
          ),
        )
      : '',
    h('p', { class: 'note sec' }, t('v_rank')),
    f.el,
    saver('vulnerabilities', () => ({
      head: 'cve,priority,score,reasons,vendor,product,versions,first_unaffected,cvss,vector,epss,kev,kev_added,ransomware,exploited_enisa,public_exploit,patch,action,published,modified,reference'.split(
        ',',
      ),
      rows: shown.map((v) => [
        v.c,
        `P${v.pr}`,
        total(v),
        v.wy.join(' '),
        v.ve,
        v.p,
        v.ver?.join(' | '),
        fixedIn(v.ver).join(' | '),
        v.s,
        v.vec,
        v.e,
        v.k ? 'yes' : 'no',
        v.a,
        v.r ? 'yes' : '',
        v.eu ? 'yes' : '',
        public_(v) ? 'yes' : '',
        v.fx ? 'yes' : '',
        v.do,
        v.pub,
        v.m,
        `https://nvd.nist.gov/vuln/detail/${v.c}`,
      ]),
    })),
    list.el,
    h(
      'div',
      { class: 'grid2 sec' },
      h(
        'div',
        { class: 'full' },
        figure(
          t('v_scatter'),
          t('v_scatter_s'),
          el,
          () => ({
            head: ['CVE', 'CVSS', 'EPSS'],
            rows: [...dots]
              .sort((a, b) => b.e! - a.e!)
              .slice(0, 200)
              .map((v) => [v.c, v.s!, pct(v.e!, 1)]),
          }),
          h(
            'p',
            { class: 'tags' },
            h('span', { class: 'dotted kev' }, t('v_kev')),
            h('span', { class: 'dotted ransom' }, t('v_ransom')),
          ),
        ),
      ),
      figure(
        t('v_months'),
        'CISA KEV',
        columns({
          label: t('v_kev'),
          color: HUE.kev,
          x: ms.map((m) => m[0]),
          y: ms.map((m) => m[1]),
          name: (i) => month(ms[i][0], true),
          tick: (i) => (i % 9 === 4 ? month(ms[i][0], true) : null),
          val: num,
          height: 240,
        }),
        () => ({ head: [t('r_date'), t('v_kev')], rows: ms.map(([m, n]) => [month(m, true), n]).reverse() }),
      ),
      figure(
        t('v_vendors'),
        'CISA KEV',
        bars({
          rows: vend.slice(0, 12).map(([name, v]) => ({ name, v, key: name })),
          color: HUE.kev,
          val: num,
          pick: (x) => {
            f.set('ve', x);
            f.el.scrollIntoView();
          },
        }),
        () => ({ head: [t('v_vendors'), 'KEV'], rows: vend.slice(0, 80) }),
      ),
    ),
  );
  draw();
  const from = () => {
    const want = vulns.find((v) => `#${v.c}` === location.hash);
    if (want) open(want);
  };
  from();
  addEventListener('hashchange', from);
  flaws(vulns, open);
}
