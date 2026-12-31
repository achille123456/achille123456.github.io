/** Files the visitor keeps: built in the page, from what the page already shows. Nothing is sent anywhere. */
import { h } from './dom';
import type { Deck } from './pptx';
import { t } from './fmt';

export type Cell = string | number | null | undefined;
/** A cell that starts like a formula would be run by a spreadsheet: names come from outside, so it is made plain text. */
const cell = (x: Cell) => {
  let v = String(x ?? '');
  if (typeof x === 'string' && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
};
export const csv = (head: string[], rows: Cell[][]) =>
  `\ufeff${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
export function save(name: string, type: string, text: string | Blob) {
  const url = URL.createObjectURL(typeof text === 'string' ? new Blob([text], { type }) : text),
    a = h('a', { download: name }) as HTMLAnchorElement;
  // The shared helper refuses every address but http(s), and must go on doing so: this one was made two lines above.
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2e4);
}
export const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
export interface Out {
  head: string[];
  rows: Cell[][];
  /** Objects for the JSON file; the rows are used when it is missing. */
  json?: unknown[];
  /** Builds the STIX objects, when the content lends itself to it. */
  stix?: () => Promise<unknown>;
  /** What goes on the slides of a presentation. */
  deck?: Deck;
}
/** CSV and JSON buttons, and STIX when it makes sense. The JSON says where the data comes from and when it was made. */
export function saver(name: string, get: () => Out | Promise<Out>, stix = false, slides = false) {
  const go = async (kind: 'csv' | 'json' | 'stix' | 'pptx' | 'docx' | 'html') => {
    const o = await get(),
      f = `tellurion-${name}-${stamp()}`;
    if (kind === 'csv') return save(`${f}.csv`, 'text/csv;charset=utf-8', csv(o.head, o.rows));
    if (kind === 'pptx') return save(`${f}.pptx`, '', (await import('./pptx')).pptx(o.deck!));
    if (kind === 'docx') return save(`${f}.docx`, '', (await import('./docx')).docx(o.deck!));
    if (kind === 'html')
      return save(`${f}.html`, 'text/html;charset=utf-8', (await import('./sheet')).sheet(o.deck!, t('sv_note')));
    if (kind === 'stix') return save(`${f}.stix.json`, 'application/json', JSON.stringify(await o.stix!(), null, 1));
    save(
      `${f}.json`,
      'application/json',
      JSON.stringify(
        {
          from: `Tellurion, ${location.origin}/`,
          made: new Date().toISOString(),
          note: t('sv_note'),
          count: o.rows.length,
          items: o.json ?? o.rows.map((r) => Object.fromEntries(o.head.map((k, i) => [k, r[i] ?? null]))),
        },
        null,
        1,
      ),
    );
  };
  return h(
    'p',
    { class: 'save' },
    h('span', null, t('sv_get')),
    (
      [
        'csv',
        'json',
        ...(stix ? ['stix' as const] : []),
        ...(slides ? (['pptx', 'docx', 'html'] as const) : []),
      ] as const
    ).map((k) =>
      h(
        'button',
        { type: 'button', class: 'mini', on: { click: () => void go(k) } },
        { stix: 'STIX 2.1', pptx: 'PowerPoint', docx: 'Word', html: 'HTML', csv: 'CSV', json: 'JSON' }[k],
      ),
    ),
  );
}
