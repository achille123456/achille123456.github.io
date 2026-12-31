import type { AttackKind, Ev } from '../lib/data';
import { KINDS, kindsOf, w } from '../lib/attack';
import { load, watch, moment } from '../lib/data';
import { $, h } from '../lib/dom';
import { detail, dialog, headline, row } from '../lib/events';
import { ago, place, SOURCE, t } from '../lib/fmt';
import { timeline } from '../scenes';
import { TYPES } from '../sift';
import { saver } from '../lib/save';
import { lang } from '../lib/fmt';
import { sector } from '../../i18n';
import { filters, fold, grow } from '../lib/table';
const STATUS = ['confirmed', 'reported', 'unverified', 'claimed', 'disputed', 'official', 'observed'] as const;
const SEV = ['critical', 'high', 'medium', 'low'] as const;
export default async function (app: HTMLElement) {
  let { at, events } = await load<{ at: string; events: Ev[] }>('events.json');
  const by = <T>(f: (e: Ev) => T | null | undefined) => [
    ...new Set(events.map(f).filter((x): x is NonNullable<T> => !!x)),
  ];
  const stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(at) })),
    list = grow<Ev>(
      (e) => row(e, detail),
      () => {
        const el = h('ul', { class: 'evs' });
        return { el, into: el };
      },
    );
  const f = filters(
    [
      { id: 'q', label: t('f_search'), wide: true },
      {
        id: 'p',
        label: t('f_period'),
        value: '7',
        options: [
          ['h', t('p_h1')],
          ['1', t('p_1')],
          ['7', t('p_7')],
          ['30', t('p_30')],
          ['45', t('p_45')],
        ],
      },
      {
        id: 'type',
        label: t('f_type'),
        options: [['', t('all')], ...TYPES.map((x) => [x, t(`e_${x}`)] as [string, string])],
      },
      {
        id: 'k',
        label: w('k'),
        options: [['', t('all')], ...KINDS.map((x) => [x, w(`k_${x}`)] as [string, string])],
      },
      {
        id: 'c',
        label: t('f_country'),
        options: [
          ['', t('all')],
          ...by((e) => e.cc)
            .map((c) => [c, place(c)] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
      {
        id: 'sev',
        label: t('f_sev'),
        options: [['', t('allf')], ...SEV.map((x) => [x, t(`s_${x}`)] as [string, string])],
      },
      {
        id: 'st',
        label: t('f_status'),
        options: [['', t('allf')], ...STATUS.map((x) => [x, t(`ss_${x}`)] as [string, string])],
      },
      {
        id: 'conf',
        label: t('f_conf'),
        options: [['', t('allf')], ...['50', '70', '90'].map((x) => [x, t('c_min', { n: x })] as [string, string])],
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
        id: 's',
        label: t('k_sector'),
        options: [
          ['', t('all')],
          ...by((e) => e.sector)
            .map((x) => [x, sector(lang, x)] as [string, string])
            .sort((a, b) => a[1].localeCompare(b[1])),
        ],
      },
    ],
    draw,
  );
  let shown: Ev[] = [];
  function draw(v = f.read()) {
    const since = moment() - (v.p === 'h' ? 36e5 : Number(v.p) * 864e5),
      q = fold(v.q);
    shown = events.filter(
      (e) =>
        Date.parse(e.type === 'c2' || e.type === 'cve' ? e.seen : e.pub) >= since &&
        (!v.type || e.type === v.type) &&
        (!v.k || kindsOf(e).includes(v.k as AttackKind)) &&
        (!v.c || e.cc === v.c) &&
        (!v.sev || e.sev === v.sev) &&
        (!v.st || e.status === v.st) &&
        (!v.conf || e.conf >= Number(v.conf)) &&
        (!v.pri || e.pri === Number(v.pri)) &&
        (!v.s || e.sector === v.s) &&
        (!q ||
          fold(
            `${headline(e)} ${e.who ?? ''} ${e.dom ?? ''} ${e.g ?? ''} ${e.sector ?? ''} ${e.cve?.join(' ') ?? ''} ${e.sum ?? ''} ${e.cc ? place(e.cc) : ''} ${e.ip ?? ''} ${e.as?.[1] ?? ''}`,
          ).includes(q)),
    );
    f.count(shown.length, events.length);
    list.show(shown);
  }
  const HEAD =
    'id,type,kinds_of_attack,effects,status,severity,confidence,priority,title,organisation,country,sector,sector_basis,group,event_date,published,collected,source,url,cve,techniques'.split(
      ',',
    );
  app.replaceChildren(
    h(
      'ul',
      { class: 'keys' },
      STATUS.map((x) => h('li', null, h('b', { class: `st ${x}` }, t(`ss_${x}`)), ` ${t(`st_${x}`)}`)),
    ),
    f.el,
    saver('incidents', () => ({
      head: HEAD,
      rows: shown.map((e) => [
        e.id,
        e.type,
        kindsOf(e).join(' '),
        e.hit?.join(' '),
        e.status,
        e.sev,
        e.conf,
        `P${e.pri}`,
        headline(e),
        e.who,
        e.cc,
        e.sector,
        e.sector ? (e.by ? 'name' : 'source') : null,
        e.g ?? e.act?.map((a) => a[1]).join(' '),
        e.at,
        e.pub,
        e.seen,
        SOURCE[e.src] ?? e.src,
        e.url,
        e.cve?.join(' '),
        e.t?.join(' '),
      ]),
    })),
    list.el,
  );
  stamp();
  draw();
  void timeline(events, detail);
  // A sheet has its own address: #incident-…
  const open = () => {
    const id = decodeURIComponent(location.hash.slice(1)),
      e = id && events.find((x) => x.id === id);
    if (e) detail(e);
    else if (/^[a-z\d]{2,10}-[\da-f]{14}$/.test(id)) dialog(w('gone'), h('p', null, w('gone_s')));
  };
  addEventListener('hashchange', open);
  open();
  watch<{ at: string; events: Ev[] }>('events.json', (x) => {
    ({ at, events } = x);
    stamp();
    draw();
    void timeline(events, detail);
  });
}
