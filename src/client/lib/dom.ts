import { likes } from './prefs';
/**
 * The only way this site puts anything on a page. Text goes in as text, never as markup, and links are
 * checked: a hostile string from a feed can be displayed but cannot run. There is no innerHTML anywhere.
 */
export type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { on?: Record<string, (e: never) => void> };
const SVG = 'http://www.w3.org/2000/svg';
export const safeUrl = (u: unknown) => {
  const s = String(u ?? '');
  return /^(https?:\/\/|\/(?!\/)|#)/.test(s) ? s : '#';
};
/** On an Arabic page, a text without any Arabic is marked: the style sheet keeps its order (addresses, names, article titles). */
const RTL = document.documentElement.dir === 'rtl';
/** Lists are joined with the comma of the page. */
const comma = (s: string) =>
  /[\u0600-\u06ff]/.test(s) ? s.replace(/(?<=[\u0600-\u06ff)]), |, (?=[\u0600-\u06ff])/g, '، ') : s;
const latin = (el: Element) =>
  el.firstChild &&
  !el.firstElementChild &&
  /[\da-z]/i.test(el.textContent ?? '') &&
  !/[\u0600-\u06ff]/.test(el.textContent ?? '');
function put(el: Element, props: Props | null, kids: Child[]) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v as object)) el.addEventListener(e, f as EventListener);
    else if (k === 'style')
      for (const [p, x] of Object.entries(v as object)) (el as HTMLElement).style.setProperty(p, String(x));
    else if (k.startsWith('on') || k === 'srcdoc') throw new Error(`refused attribute ${k}`);
    else if (k === 'href' || k === 'src') el.setAttribute(k, safeUrl(v));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const add = (c: Child): void => {
    if (Array.isArray(c)) c.forEach(add);
    else if (c !== null && c !== undefined && c !== false)
      el.append(c instanceof Node ? c : RTL ? comma(String(c)) : String(c));
  };
  kids.forEach(add);
  if (RTL) el.classList.toggle('lt', !!latin(el));
  return el;
}
export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]) =>
  put(document.createElement(tag), props ?? null, kids) as HTMLElementTagNameMap[K];
export const s = <K extends keyof SVGElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]) =>
  put(document.createElementNS(SVG, tag), props ?? null, kids) as SVGElementTagNameMap[K];
/** Outside link: never tells the other site where the reader came from, never gives it a handle on this page. */
export const out = (href: string, ...kids: Child[]) =>
  h('a', { href, target: '_blank', rel: 'noopener noreferrer nofollow', class: 'out' }, ...kids);
export const $ = <T extends Element = HTMLElement>(q: string, root: ParentNode = document) => root.querySelector<T>(q);
export const fill = (el: Element, ...kids: Child[]) => {
  el.replaceChildren();
  put(el, null, kids);
};
/** Tells when an element changes size, one frame later: drawing during the measure itself would start it again. */
export const resized = (el: Element, f: (e: ResizeObserverEntry) => void) =>
  new ResizeObserver(([e]) => requestAnimationFrame(() => f(e))).observe(el);
/** Runs again when the element changes width; draws nothing while it is hidden. */
export function onWidth(el: Element, draw: (w: number) => void) {
  let last = 0;
  resized(el, (e) => {
    const w = Math.round(e.contentRect.width);
    if (w > 0 && w !== last) {
      last = w;
      draw(w);
    }
  });
}
/** Marks what comes into view, once: the style sheet plays its entrance then. */
const eyes = new IntersectionObserver(
  (l) =>
    l.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        eyes.unobserve(e.target);
      }
    }),
  { rootMargin: '0px 0px -8% 0px' },
);
export const enter = <T extends Element>(el: T) => (eyes.observe(el), el);
/** No movement: asked by the system, or in the settings of this site. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || likes('calm') === '1';
