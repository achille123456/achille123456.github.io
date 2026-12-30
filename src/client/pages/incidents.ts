import type { Ev } from '../lib/data';
import { load, watch } from '../lib/data';
import { $, h } from '../lib/dom';
import { detail, headline, row } from '../lib/events';
import { ago, place, SOURCE, t } from '../lib/fmt';
import { timeline } from '../scenes';
import { filters, fold, grow } from '../lib/table';
const TYPES = ['ransom', 'incident', 'kev', 'cve', 'advisory', 'report', 'c2'] as const,
  SEV = ['critical', 'high', 'medium', 'low'] as const;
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
        id: 'src',
        label: t('f_source'),
        options: [
          ['', t('allf')],
          ...[...new Set(by((e) => SOURCE[e.src] ?? e.src))].sort().map((x) => [x, x] as [string, string]),
        ],
      },
      {
        id: 'st',
        label: t('f_status'),
        options: [
          ['', t('allf')],
          ...(['official', 'reported', 'observed', 'claimed'] as const).map(
            (x) => [x, t(`ss_${x}`)] as [string, string],
          ),
        ],
      },
      {
        id: 'conf',
        label: t('f_conf'),
        options: [['', t('allf')], ...['50', '70', '90'].map((x) => [x, t('c_min', { n: x })] as [string, string])],
      },
    ],
    draw,
  );
  function draw(v = f.read()) {
    const since = Date.now() - (v.p === 'h' ? 36e5 : Number(v.p) * 864e5),
      q = fold(v.q);
    const l = events.filter(
      (e) =>
        Date.parse(e.type === 'c2' || e.type === 'cve' ? e.seen : e.pub) >= since &&
        (!v.type || e.type === v.type) &&
        (!v.c || e.cc === v.c) &&
        (!v.sev || e.sev === v.sev) &&
        (!v.src || (SOURCE[e.src] ?? e.src) === v.src) &&
        (!v.st || e.status === v.st) &&
        (!v.conf || e.conf >= Number(v.conf)) &&
        (!q ||
          fold(
            `${headline(e)} ${e.who ?? ''} ${e.dom ?? ''} ${e.g ?? ''} ${e.sector ?? ''} ${e.cve?.join(' ') ?? ''} ${e.sum ?? ''} ${e.cc ? place(e.cc) : ''} ${e.ip ?? ''} ${e.as?.[1] ?? ''}`,
          ).includes(q)),
    );
    f.count(l.length, events.length);
    list.show(l);
  }
  app.replaceChildren(f.el, list.el);
  stamp();
  draw();
  void timeline(events, detail);
  watch<{ at: string; events: Ev[] }>('events.json', (x) => {
    ({ at, events } = x);
    stamp();
    draw();
    void timeline(events, detail);
  });
}
