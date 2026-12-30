/** The filters of the live feed: severity, category, country, sector, source, confidence, priority. */
import { sector } from '../i18n';
import type { Ev, EvType } from './lib/data';
import { h } from './lib/dom';
import { lang, place, SOURCE, t } from './lib/fmt';

export const TYPES: EvType[] = [
  'incident',
  'ransom',
  'kev',
  'cve',
  'apt',
  'malware',
  'advisory',
  'ot',
  'pkg',
  'report',
  'c2',
];
const uniq = (l: (string | null | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))];
const abc = (l: [string, string][]) => l.sort((a, b) => a[1].localeCompare(b[1], lang));
export function sift(form: HTMLFormElement, button: HTMLElement, all: () => Ev[], change: () => void) {
  const v: Record<string, string> = {};
  const build = () => {
    const E = all();
    const field = (id: string, label: string, l: [string, string][]) => {
      const s = h(
        'select',
        { name: id },
        h('option', { value: '' }, t('all')),
        l.map(([k, n]) => h('option', { value: k }, n)),
      );
      s.value = v[id] ?? '';
      return h('label', null, label, s);
    };
    form.replaceChildren(
      field(
        'type',
        t('f_cat'),
        TYPES.map((x) => [x, t(`e_${x}`)]),
      ),
      field(
        'sev',
        t('f_sev'),
        (['critical', 'high', 'medium', 'low'] as const).map((x) => [x, t(`s_${x}`)]),
      ),
      field('cc', t('f_country'), abc(uniq(E.map((e) => e.cc)).map((c) => [c, place(c)]))),
      field('sector', t('k_sector'), abc(uniq(E.map((e) => e.sector)).map((x) => [x, sector(lang, x)]))),
      field('src', t('f_source'), abc(uniq(E.map((e) => SOURCE[e.src] ?? e.src)).map((x) => [x, x]))),
      field(
        'conf',
        t('f_conf'),
        ['50', '70', '90'].map((x) => [x, t('c_min', { n: x })]),
      ),
      field(
        'pri',
        t('f_pri'),
        (['1', '2', '3', '4'] as const).map((x) => [x, t(`pr_${x}`)]),
      ),
      h('button', { type: 'reset', class: 'mini' }, t('reset')),
    );
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', (e) => {
    const s = e.target as HTMLSelectElement;
    v[s.name] = s.value;
    change();
  });
  form.addEventListener('reset', () => {
    for (const k of Object.keys(v)) delete v[k];
    change();
  });
  button.addEventListener('click', () => {
    if (form.hidden) build();
    form.hidden = !form.hidden;
    button.setAttribute('aria-expanded', String(!form.hidden));
  });
  return {
    on: () => Object.values(v).some(Boolean),
    fits: (e: Ev) =>
      (!v.type || e.type === v.type) &&
      (!v.sev || e.sev === v.sev) &&
      (!v.cc || e.cc === v.cc) &&
      (!v.sector || e.sector === v.sector) &&
      (!v.src || (SOURCE[e.src] ?? e.src) === v.src) &&
      (!v.conf || e.conf >= Number(v.conf)) &&
      (!v.pri || e.pri === Number(v.pri)),
  };
}
