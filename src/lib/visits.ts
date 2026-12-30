/**
 * Visit counter: the GoatCounter site name (the "name" in name.goatcounter.com), or '' for no counting at all.
 * No cookie and no outside script: each page sends its path, title, origin site and screen width, nothing else.
 */
export const COUNTER: string = import.meta.env.PUBLIC_COUNTER ?? '';
export const COUNTER_URL = /^[a-z\d][a-z\d-]{1,49}$/.test(COUNTER) ? `https://${COUNTER}.goatcounter.com` : '';

export function countVisit() {
  if (!COUNTER_URL || navigator.webdriver || window !== parent) return;
  const page = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  // Only the real site counts: not a test copy, nor the "not found" page.
  if (!page || new URL(page).host !== location.host) return;
  const q = new URLSearchParams({
    p: new URL(page).pathname,
    t: document.title,
    s: String(screen.width),
    rnd: Math.random().toString(36).slice(2, 7),
  });
  if (document.referrer) q.set('r', document.referrer);
  navigator.sendBeacon?.(`${COUNTER_URL}/count?${q}`);
}
