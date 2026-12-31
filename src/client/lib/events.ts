import { path, sector } from '../../i18n';
import type { Ev } from './data';
import { h, out } from './dom';
import { effects, kindsOf, own, story, todo, w } from './attack';
import { follow, keep } from './shelf';
import { ago, cap, defang, lang, place, SOURCE, t, when } from './fmt';

export const groupName = (g: string) => (g === g.toLowerCase() ? cap(g) : g);
export const headline = (e: Ev) =>
  e.type === 'ransom'
    ? e.who
      ? t('claim_v', { g: groupName(e.g!), v: e.who })
      : e.sector
        ? t('claim_s', { g: groupName(e.g!), s: sector(lang, e.sector).toLocaleLowerCase(lang) })
        : t('claim', { g: groupName(e.g!) })
    : (e.title ?? '');
export const sevTag = (e: Pick<Ev, 'sev'>) => h('span', { class: `sev ${e.sev}` }, t(`s_${e.sev}`));
export const typeTag = (e: Pick<Ev, 'type'>) => h('span', { class: `type ${e.type}` }, t(`e_${e.type}`));
export const priTag = (n: 1 | 2 | 3 | 4) =>
  h('span', { class: `pri p${n}`, title: `${t(`pr_${n}`)}. ${t('pr_s')}` }, `P${n}`);
/** Severity, confidence, priority: three questions, three answers, always under their own name. */
export const measures = (sev: Ev['sev'], conf: number | null, pri: 1 | 2 | 3 | 4) =>
  h(
    'dl',
    { class: 'measures' },
    h('div', null, h('dt', null, t('f_sev')), h('dd', null, sevTag({ sev }))),
    conf === null ? null : h('div', null, h('dt', null, t('f_conf')), h('dd', null, meter(conf))),
    h('div', null, h('dt', null, t('f_pri')), h('dd', null, h('span', { class: `pri p${pri}` }, t(`pr_${pri}`)))),
  );

export function row(e: Ev, open: (e: Ev) => void) {
  return h(
    'li',
    { class: `ev ${e.type}` },
    h(
      'button',
      { type: 'button', on: { click: () => open(e) } },
      h('span', { class: 'l1' }, typeTag(e), h('time', { datetime: e.pub }, ago(e.pub))),
      h('span', { class: 'l2' }, headline(e)),
      h(
        'span',
        { class: 'l3' },
        sevTag(e),
        e.cc || e.type === 'ransom' || e.type === 'incident'
          ? h('span', null, e.cc ? place(e.cc) : t('c_unknown'))
          : null,
        h('span', { class: `st ${e.status}` }, t(`ss_${e.status}`)),
        e.pri < 4 ? priTag(e.pri) : null,
      ),
    ),
  );
}
/** The same event in three columns: how serious, what and when. */
export const alert = (e: Ev, open: (e: Ev) => void, i = 0) =>
  h(
    'li',
    { style: { '--i': Math.min(i, 12) } },
    h(
      'button',
      { type: 'button', class: `al ${e.type}`, on: { click: () => open(e) } },
      h('span', { class: `pill ${e.sev}` }, t(`s_${e.sev}`)),
      h(
        'span',
        { class: 'what' },
        h('b', null, headline(e)),
        h(
          'small',
          null,
          [t(`e_${e.type}`), e.cc ? place(e.cc) : '', e.type === 'ransom' ? '' : t(`ss_${e.status}`)]
            .filter(Boolean)
            .join(' · '),
        ),
      ),
      h('span', { class: 'when' }, h('time', { datetime: e.pub }, ago(e.pub))),
    ),
  );
type Cell = Node | string | number | null | undefined | false | Cell[];
export const facts = (rows: [string, Cell][]) =>
  h(
    'dl',
    { class: 'facts' },
    rows.filter((r) => r[1]).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))),
  );
export const meter = (n: number) => h('span', { class: 'meter', style: { '--v': `${n}%` } }, h('i'), `${n}/100`);

let box: HTMLDialogElement | null = null;
/** One dialog for the whole page: focus goes in, Escape closes, focus comes back. */
export function dialog(title: string, ...kids: (Node | string | null | false | undefined)[]) {
  if (!box) {
    box = h('dialog', { class: 'sheet', 'aria-labelledby': 'dlg-t' });
    box.addEventListener('click', (e) => e.target === box && box!.close());
    document.body.append(box);
  }
  box.replaceChildren(
    h(
      'header',
      null,
      h('h2', { id: 'dlg-t' }, title),
      h('button', { type: 'button', class: 'x', 'aria-label': t('close'), on: { click: () => box!.close() } }, '×'),
    ),
    h('div', { class: 'in' }, kids as Node[]),
  );
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  return box;
}
export function detail(e: Ev) {
  const attack = e.type === 'ransom' || e.type === 'incident',
    kinds = kindsOf(e);
  const links = [
    out(e.url, t('k_original')),
    e.press ? out(e.press, t('k_press')) : null,
    e.via ? out(e.via, t('seen_ref')) : null,
    ...(e.cve ?? []).slice(0, 4).map((c) => out(`https://nvd.nist.gov/vuln/detail/${c}`, `NVD ${c}`)),
  ];
  dialog(
    headline(e),
    h('p', { class: 'tags' }, typeTag(e)),
    h(
      'p',
      { class: 'acts' },
      keep(
        e.id,
        headline(e),
        `${path(lang, 'incidents')}?p=45&q=${encodeURIComponent((e.cve?.[0] ?? e.who ?? e.title ?? '').slice(0, 60))}`,
      ),
      e.g ? follow('g', e.g, groupName(e.g)) : null,
      e.cc && e.loc !== 'host' ? follow('cc', e.cc, place(e.cc)) : null,
    ),
    h('p', { class: `verdict ${e.status}` }, t(`st_${e.status}`)),
    e.ok && h('p', { class: 'note' }, t(`k_ok_${e.ok}`)),
    measures(e.sev, e.conf, e.pri),
    e.sum && h('p', null, e.sum),
    facts([
      [w('k'), kinds.map((k) => w(`k_${k}`)).join(', ') || (attack && w('none'))],
      [w('hit'), effects(e) || (attack && w('none'))],
      [t('k_ip'), e.ip && h('code', null, defang(e.ip), e.port ? `:${e.port}` : '')],
      [t('k_as'), e.as && `${e.as[1]} (AS${e.as[0]})`],
      [t('k_host'), e.type === 'c2' && (e.cc ? place(e.cc) : t('k_none'))],
      [t('k_group'), e.g && h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(e.g)}` }, groupName(e.g))],
      [
        t('k_actor'),
        (e.act?.length || e.grp) && [
          (e.act ?? []).map(([id, n], i) => [i ? ', ' : '', h('a', { href: `${path(lang, 'actors')}#${id}` }, n)]),
          e.grp && !e.act?.some(([, n]) => n === e.grp) ? e.grp : null,
        ],
      ],
      [
        t('k_mal'),
        e.mal?.length &&
          e.mal.map((m, i) => [
            i ? ', ' : '',
            h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(m)}` }, m),
          ]),
      ],
      [
        t('a_tech'),
        (!e.t?.length && attack && w('tech_none')) ||
          e.t?.map((x, i) => [i ? ', ' : '', h('a', { class: 'mono', href: `${path(lang, 'matrix')}#${x}` }, x)]),
      ],
      [t('k_sector'), e.sector && `${sector(lang, e.sector)}${e.by ? ` (${t('k_by')})` : ''}`],
      [t('k_who'), e.who ?? (attack && t('k_nameless'))],
      [t('k_site'), e.dom],
      [t('k_where'), (e.type === 'ransom' || e.type === 'incident') && (e.cc ? place(e.cc) : t('k_none'))],
      [
        'CVE',
        e.cve?.length &&
          e.cve.map((c, i) => [i ? ', ' : '', h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${c}` }, c)]),
      ],
      ['CVSS', e.cvss ? String(e.cvss) : null],
      [t('k_ransomuse'), e.ransom && '✓'],
      [
        w('ioc'),
        e.n
          ? w('ioc_n', { n: e.n })
          : attack &&
            (e.g
              ? h('a', { href: `${path(lang, 'ransomware')}#${encodeURIComponent(e.g)}` }, w('ioc_g'))
              : w('ioc_none')),
      ],
      [t('k_seen'), when(e.seen)],
      [t('source'), SOURCE[e.src] ?? e.src],
      [t('k_id'), h('code', null, e.id)],
    ]),
    attack ? h('p', { class: 'note' }, w('read')) : null,
    story(e),
    todo(e),
    e.type === 'ransom' && h('p', { class: 'note' }, t('k_named')),
    e.type === 'c2' && h('p', { class: 'note' }, t('k_host_n')),
    h('h3', null, t('k_refs')),
    h(
      'p',
      { class: 'go' },
      links as Node[],
      h('a', { href: own(e) }, w('link')),
      e.ip ? h('a', { href: `${path(lang, 'ioc')}#${e.ip}` }, t('k_check')) : null,
    ),
  );
}
