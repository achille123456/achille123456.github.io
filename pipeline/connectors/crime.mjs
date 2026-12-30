/** ransomware.live: what criminal groups claim, and what the press reports. Two different things, never added together. */
import { readFileSync } from 'node:fs';
import { country, date, id, link, list, sha, text } from '../clean.mjs';
import { ofDomain } from '../countries.mjs';

const API = 'https://api.ransomware.live/v2',
  base = { home: 'https://www.ransomware.live/', licence: 'Free API, attribution', hosts: ['api.ransomware.live'] };
const SECTORS = { 'Not Found': null, Other: null, '': null };
const sector = (s) => {
  const t = text(s, 50);
  return t in SECTORS || !/^[\p{L}\p{N} ,.&'’()/-]+$/u.test(t) || t.includes('..') ? null : t;
};
/** The name of a group: letters, digits and a little punctuation. Never an address, a path or code. */
const group = (s) => {
  const t = text(s, 40).toLowerCase();
  return /^[\p{L}\p{N} _.$&'’@()+!-]+$/u.test(t) && !t.includes('..') ? t : '';
};
/** Names removed at the request of the people concerned (see docs/METHOD). */
const WITHHELD = new Set(
  JSON.parse(readFileSync(new URL('../withheld.json', import.meta.url), 'utf8')).map((x) => String(x).toLowerCase()),
);
export const host = (d) => {
  const t = text(d, 253)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');
  return /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+(?=[a-z\d-]*[a-z])[a-z\d-]{2,40}$/.test(t) ? t : null;
};
/**
 * The organisation named by the criminals, always published as their claim and never as a fact.
 * Left out: names the group itself masks to put pressure on the victim, names that look like those of a
 * private person (nothing else identifies an organisation), and names removed on request.
 */
export function organisation(v) {
  const n = text(v.victim, 110),
    d = host(v.domain),
    low = n.toLowerCase();
  if (
    !n ||
    /[*_]{2}|_ |\*|\bredacted\b|^(company|victim|unknown|suspended)\s*[#-]|^\[suspended\]|^unknown$/i.test(n) ||
    WITHHELD.has(low) ||
    (d && WITHHELD.has(d))
  )
    return null;
  if (!d && !sector(v.activity) && /^\p{Lu}[\p{Ll}'’-]+(\s\p{Lu}\.?)?\s\p{Lu}[\p{Ll}'’-]+$/u.test(n)) return null;
  return n;
}
export function claim(v, now) {
  const pub = date(v.discovered, now),
    g = group(v.group);
  // A post that points to an onion address is the group advertising itself, not a victim.
  if (!pub || !g || /\.onion\b/i.test(`${v.victim} ${v.domain}`)) return null;
  const at = date(v.attackdate, now),
    who = organisation(v),
    d = host(v.domain);
  const press = Array.isArray(v.press) ? v.press[0] : v.press;
  return {
    id: id('rw', `${v.url || `${v.victim}@${v.group}`}`),
    g,
    pub,
    at: at && Date.parse(at) <= Date.parse(pub) + 864e5 ? at : pub,
    // The national domain of the victim is firmer than the country typed in the list.
    cc: ofDomain(d) ?? country(v.country),
    sector: sector(v.activity),
    url: link(v.url),
    press: link(press?.source ?? press?.link) || null,
    v: who,
    d: who ? d : null,
    k: d ? sha(d).slice(0, 12) : null,
  };
}
export const claims = {
  ...base,
  id: 'rlive',
  name: 'ransomware.live',
  kind: 'ransom',
  every: 10,
  async run({ get, now, state, wait }) {
    // Closed months never change: they are read once. The current and previous month are read again.
    const months = { ...(state.rlive?.data?.months ?? {}) },
      d = new Date(now),
      want = [];
    for (let i = 0; i < 12; i++)
      want.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
    const full = now - (state.rlive?.data?.full ?? 0) > 6 * 36e5;
    for (const [i, m] of want.entries())
      if (!months[m] || (i < 2 && full)) {
        const rows = list(await get(`${API}/victims/${m.slice(0, 4)}/${m.slice(5)}`, { max: 25e6, ms: 60e3 }), 9000)
          .map((v) => claim(v, now))
          .filter(Boolean);
        if (rows.length || i < 1) months[m] = rows;
        await wait(700);
      }
    for (const v of list(await get(`${API}/recentvictims`), 300)) {
      const c = claim(v, now);
      if (!c) continue;
      const m = (months[c.pub.slice(0, 7)] ??= []);
      if (!m.some((x) => x.id === c.id)) m.push(c);
    }
    for (const m of Object.keys(months)) if (!want.includes(m)) delete months[m];
    return {
      data: { full: full ? now : state.rlive.data.full, months },
      n: Object.values(months).reduce((a, m) => a + m.length, 0),
    };
  },
};
/** This list uses home-made country codes (PO for Poland, PR for Portugal…): the victim's national domain is checked first. */
const ODD = { PO: 'PL', KO: 'KR', SW: 'SE', KA: 'KZ' };
export function place(cc, domain) {
  const d = ofDomain(domain);
  if (d) return d;
  return country(ODD[cc] ?? (cc === 'PR' ? null : cc));
}
/** Registers where organisations file their own breach notices, under legal duty. */
const FILED =
  /(^|\.)(sec\.gov|maine\.gov|ago\.vermont\.gov|oag\.ca\.gov|mass\.gov|atg\.wa\.gov|doj\.nh\.gov|justice\.oregon\.gov|ocrportal\.hhs\.gov|twse\.com\.tw|asx\.com\.au|londonstockexchange\.com)$/;
/**
 * Did the organisation say it itself? 'site' when the page is on its own website, 'filed' when it is a notice
 * filed with an authority or a stock exchange. Otherwise the attack is reported by others, and stays so.
 */
export function spoken(url, domain) {
  const h = url && new URL(url).hostname.replace(/^www\./, '');
  if (!h) return undefined;
  if (domain && (h === domain || h.endsWith(`.${domain}`))) return 'site';
  return FILED.test(h) ? 'filed' : undefined;
}
/** An attack told by the press: here the victim is named, because an article already names it. */
export function report(v, now) {
  const x = {
    id: id('in', String(v.link)),
    // Some links lead to a stock exchange form whose title says nothing: the name of the organisation is clearer.
    title: /^(today'?s information|home|news|untitled|.{0,11})$/i.test(text(v.title, 180))
      ? text(v.victim, 100)
      : text(v.title, 180),
    victim: text(v.victim, 100),
    // The list writes ME (Montenegro) for Mexico now and then: the text settles it.
    cc: v.country === 'ME' && /m[eé]xic/i.test(`${v.title} ${v.victim} ${v.url}`) ? 'MX' : place(v.country, v.domain),
    at: date(v.date, now),
    pub: date(v.added, now) ?? date(v.date, now),
    url: link(v.url),
    via: link(v.link),
    g: typeof v.claim_gang === 'string' ? group(v.claim_gang) || null : null,
    k: host(v.domain) ? sha(host(v.domain)).slice(0, 12) : null,
    ok: spoken(link(v.url), host(v.domain)),
  };
  return x.title && x.at && x.pub && x.url ? x : null;
}
export const incidents = {
  ...base,
  id: 'rpress',
  shape: 2,
  name: 'ransomware.live (press)',
  parent: 'rlive',
  kind: 'incident',
  every: 30,
  async run({ get, now, state, wait }) {
    const old = state.rpress?.data,
      full = now - (old?.full ?? 0) > 12 * 36e5,
      by = new Map((old?.items ?? []).map((x) => [x.id, x]));
    let read = old?.full ?? 0;
    if (full)
      // The whole history is heavy and sometimes slow: when it does not come, the recent list still does, and we ask again in an hour.
      try {
        for (const v of list(await get(`${API}/allcyberattacks`, { max: 40e6, ms: 45e3 }), 60000)) {
          const x = report(v, now);
          if (x) by.set(x.id, x);
        }
        read = now;
        await wait(700);
      } catch {
        read = now - 11 * 36e5;
      }
    for (const v of list(await get(`${API}/recentcyberattacks`, { max: 8e6 }), 400)) {
      const x = report(v, now);
      if (x) by.set(x.id, x);
    }
    const items = [...by.values()].filter((x) => Date.parse(x.pub) > now - 366 * 864e5);
    if (!items.length) throw new Error('empty list');
    return { data: { full: read, items }, n: items.length };
  },
};
export const groups = {
  ...base,
  id: 'rgroups',
  name: 'ransomware.live (groups)',
  parent: 'rlive',
  kind: 'actor',
  every: 1440,
  async run({ get, now }) {
    const items = list(await get(`${API}/groups`, { max: 20e6, ms: 60e3 }), 2000)
      .map((g) => ({
        g: group(g.name),
        alt: text(g.altname === 'None' ? '' : g.altname, 80),
        what: text(g.description, 500),
        added: date(g.added_date, now)?.slice(0, 10) ?? null,
        url: link(g.url),
        ttp: [
          ...new Set(
            list(g.ttps, 40)
              .flatMap((t) => list(t.techniques, 80).map((x) => x.technique_id))
              .filter((x) => /^T\d{4}(\.\d{3})?$/.test(x)),
          ),
        ].slice(0, 60),
      }))
      .filter((g) => g.g);
    if (!items.length) throw new Error('empty list');
    return { data: items, n: items.length };
  },
};
