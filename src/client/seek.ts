/**
 * The search box of the whole site. Its index is one file, the same for everybody, read once:
 * what is typed is compared here and goes nowhere.
 */
import { indicator } from '../../pipeline/indicator.mjs';
import { GROUPS, nameKey, path, type Key, type Module, type Spot } from '../i18n';
import { load } from './lib/data';
import { fill, h } from './lib/dom';
import { groupName } from './lib/events';
import { lang, place, placeUrl, t } from './lib/fmt';
import { fold } from './lib/table';
import { acts, w } from './palette';
import { put, shelf } from './lib/shelf';
import { COUNTRIES } from './spots';

type Row = [kind: 'g' | 'a' | 'm' | 'v' | 't' | 'k' | 'o', key: string, name: string, more: string | number];
type Hit = { head: Key; name: string; more: string; href: string; code?: boolean };
const HEADS = { g: 'q_g', a: 'q_a', m: 'q_m', v: 'q_v', t: 'q_t', k: 'q_k', o: 'q_o' } as const,
  PAGE: Record<Row[0], Module> = {
    g: 'ransomware',
    a: 'actors',
    m: 'malware',
    v: 'vulns',
    t: 'matrix',
    k: 'campaigns',
    o: 'ransomware',
  };
const pageUrl = (m: Spot) => (m === 'world' ? (lang === 'fr' ? '/fr/monde/' : '/world/') : path(lang, m));
const link = ([k, key, name]: Row) =>
  k === 'o'
    ? `${path(lang, 'ransomware')}?p=60&q=${encodeURIComponent(name)}`
    : `${path(lang, PAGE[k])}#${encodeURIComponent(key)}`;

let box: HTMLDialogElement | null = null,
  input: HTMLInputElement,
  got: HTMLElement,
  rows: [Row, string][] | null = null,
  hits: HTMLElement[] = [],
  at = -1;

/** The best matches come first: the whole word, then its beginning, then anywhere inside. */
const rank = (s: string, q: string) => {
  const i = s.indexOf(q);
  return i < 0 ? 9 : s === q || s.startsWith(`${q} `) ? 0 : i === 0 ? 1 : /[^a-z\d]/.test(s[i - 1]) ? 2 : 3;
};
function find(text: string): Hit[] {
  const q = fold(text),
    out: Hit[] = [],
    pages = GROUPS.flatMap(([, l]) => l);
  for (const m of pages)
    if (fold(t(nameKey(m))).includes(q)) out.push({ head: 'q_p', name: t(nameKey(m)), more: '', href: pageUrl(m) });
  for (const [cc] of COUNTRIES)
    if (fold(place(cc)).startsWith(q)) out.push({ head: 'q_c', name: place(cc), more: cc, href: placeUrl(cc) });
  const by: Partial<Record<Row[0], [number, Row][]>> = {};
  for (const [r, s] of rows ?? []) {
    const k = rank(s, q);
    if (k < 9) (by[r[0]] ??= []).push([k, r]);
  }
  for (const k of ['g', 'a', 'm', 'v', 't', 'k', 'o'] as const)
    for (const [, r] of (by[k] ?? []).sort((a, b) => a[0] - b[0]).slice(0, 7))
      out.push({
        head: HEADS[k],
        name: k === 'g' ? groupName(r[1]) : k === 'v' || k === 'm' ? r[1] : k === 't' ? `${r[1]} ${r[2]}` : r[2],
        more: k === 'g' ? t('q_n30', { n: r[3] }) : k === 'o' ? groupName(String(r[3])) : String(r[3]),
        href: link(r),
        code: k === 'v',
      });
  return out;
}
function draw() {
  const text = input.value.trim(),
    nodes: Node[] = [];
  hits = [];
  at = -1;
  const add = (x: Hit) => {
    const a = h(
      'a',
      { href: x.href, class: x.code ? 'code' : '' },
      h('span', null, x.name),
      x.more ? h('small', null, x.more) : null,
    );
    hits.push(a);
    return a;
  };
  const run = () => {
    const l = acts(text);
    if (!l.length) return;
    nodes.push(h('h3', null, w('acts')));
    for (const a of l) {
      const el =
        typeof a.go === 'string'
          ? h('a', { href: a.go }, h('span', null, a.name))
          : h(
              'button',
              { type: 'button', on: { click: () => (box!.close(), (a.go as () => void)()) } },
              h('span', null, a.name),
            );
      hits.push(el);
      nodes.push(el);
    }
  };
  if (text.length < 2 || text[0] === '>') {
    const past = text ? [] : shelf().asked.slice(0, 6);
    if (past.length) {
      nodes.push(h('h3', null, w('asked')));
      for (const q of past) {
        const el = h(
          'button',
          { type: 'button', on: { click: () => ((input.value = q), draw(), input.focus()) } },
          h('span', null, q),
        );
        hits.push(el);
        nodes.push(el);
      }
    }
    run();
    return fill(got, text ? null : h('p', null, t('q_hint')), nodes);
  }
  // An address or a fingerprint is never searched here: the indicator page has its own, more private, way.
  const ioc = indicator(text);
  if (ioc && ioc.kind !== 'cve')
    nodes.push(
      h('h3', null, t('ioc')),
      add({ head: 'q_ioc', name: t('q_ioc'), more: text, href: `${path(lang, 'ioc')}#${encodeURIComponent(text)}` }),
    );
  const l = find(text);
  let head = '';
  for (const x of l) {
    if (x.head !== head) nodes.push(h('h3', null, t((head = x.head) as Key)));
    nodes.push(add(x));
  }
  if (!nodes.length) nodes.push(h('p', { role: 'status' }, rows ? t('q_none', { q: text }) : t('loading')));
  run();
  fill(got, nodes);
  if (hits.length) move(0);
}
function move(i: number) {
  hits[at]?.classList.remove('on');
  at = (i + hits.length) % hits.length;
  hits[at].classList.add('on');
  hits[at].scrollIntoView({ block: 'nearest' });
}
export function open() {
  if (!box) {
    input = h('input', {
      type: 'search',
      'aria-label': t('q_open'),
      placeholder: t('q_ph'),
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: 200,
    });
    got = h('div', { class: 'got' });
    box = h(
      'dialog',
      { class: 'seek', 'aria-label': t('q_open') },
      h(
        'form',
        {
          on: {
            submit: (e: Event) => {
              e.preventDefault();
              hits[Math.max(0, at)]?.click();
            },
          },
        },
        input,
        h('button', { type: 'button', class: 'x', 'aria-label': t('close'), on: { click: () => box!.close() } }, '×'),
      ),
      got,
    );
    box.addEventListener('click', (e) => {
      if (e.target === box) box!.close();
      // A result on the page already open only changes the end of the address: the box must close by itself.
      if ((e.target as Element).closest('.got a')) {
        const q = input.value.trim();
        // An address or a fingerprint that is being checked is nobody's business: it is never kept.
        if (q.length > 2 && q[0] !== '>' && !indicator(q))
          put((s) => (s.asked = [q, ...s.asked.filter((x) => x !== q)]));
        box!.close();
      }
    });
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      // Some browsers keep Escape to empty the field: here it closes, at the first press.
      if (e.key === 'Escape') {
        e.preventDefault();
        return box!.close();
      }
      if (!hits.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      move(at + (e.key === 'ArrowDown' ? 1 : -1));
    });
    document.body.append(box);
    load<{ rows: Row[] }>('find.json').then(
      (x) => {
        rows = x.rows.map((r) => [
          r,
          fold(`${r[2] || r[1]} ${r[2] ? r[1] : ''} ${typeof r[3] === 'string' ? r[3] : ''}`).trim(),
        ]);
        draw();
      },
      () => {
        rows = [];
        draw();
      },
    );
  }
  input.value = '';
  draw();
  box.showModal();
}
