/** ransomware.live: what criminal groups claim, and what the press reports. Two different things, never added together. */
import { readFileSync } from 'node:fs';
import { country, date, id, link, list, sha, text } from '../clean.mjs';
import { named, ofDomain, seat } from '../countries.mjs';
import { nature, volume } from '../leaks.mjs';
import { settle } from '../quiet.mjs';
import { guess } from '../sectors.mjs';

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
  const n = text(v.victim, 160)
      .replace(/\s*\(?https?:\/\/[^\s)]*\)?/g, '')
      .trim()
      .slice(0, 110),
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
    // When the list gives none, a sentence that says where the head office is settles it.
    cc: settle(country(v.country), d) ?? seat(v.description),
    sector: sector(v.activity),
    // The address of the page holds the name: it goes when the name goes.
    url: who ? link(v.url) : null,
    press: link(press?.source ?? press?.link) || null,
    v: who,
    d: who ? d : null,
    k: d ? sha(d).slice(0, 12) : null,
    // The text of the claim stops here: only the volume and the kinds of data go further.
    z: volume(v.data_size) ?? volume(v.description),
    n: nature(v.description),
  };
}
/**
 * Lines the list no longer has. Only their skeleton is kept, never the name: it may have been taken down on request.
 * When many vanish at once, the list is more likely cut than corrected: nothing is concluded.
 */
export function withdrawn(before, after, now) {
  const has = new Set(after.flatMap((x) => [x.id, x.v && `${x.g} ${x.v.toLowerCase()}`, x.k && `${x.g} ${x.k}`])),
    l = before.filter(
      (x) =>
        !has.has(x.id) &&
        !(x.v && has.has(`${x.g} ${x.v.toLowerCase()}`)) &&
        !(x.k && has.has(`${x.g} ${x.k}`)) &&
        now - Date.parse(x.pub) > 864e5,
    );
  if (l.length > Math.max(6, before.length * 0.04)) return [];
  return l.map(({ id, g, pub, cc, sector }) => ({ id, g, pub, cc, sector, gone: now }));
}
/** Version of what is kept of a claim: when it changes, the closed months are read once more. */
const FORM = 3;
export const claims = {
  ...base,
  id: 'rlive',
  name: 'ransomware.live',
  kind: 'ransom',
  every: 10,
  async run({ get, now, state, wait }) {
    // Closed months never change: they are read once. The current and previous month are read again.
    const old = state.rlive?.data,
      months = { ...(old?.months ?? {}) },
      form = { ...(old?.form ?? {}) },
      read = { ...(old?.read ?? {}) },
      gone = (old?.gone ?? []).filter((x) => Date.parse(x.pub) > now - 366 * 864e5),
      d = new Date(now),
      want = [];
    for (let i = 0; i < 12; i++)
      want.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
    const full = now - (old?.full ?? 0) > 6 * 36e5;
    for (const [i, m] of want.entries())
      if (!months[m] || (i < 2 && full) || form[m] !== FORM) {
        let rows;
        try {
          rows = list(await get(`${API}/victims/${m.slice(0, 4)}/${m.slice(5)}`, { max: 25e6, ms: 60e3 }), 9000)
            .map((v) => claim(v, now))
            .filter(Boolean);
        } catch (e) {
          // A closed month that is already here can wait for the next visit.
          if (i < 2 || !months[m]) throw e;
          continue;
        }
        if (rows.length || i < 1) {
          gone.push(...withdrawn(months[m] ?? [], rows, now));
          months[m] = rows;
          form[m] = FORM;
          read[m] = now;
        }
        await wait(700);
      }
    for (const v of list(await get(`${API}/recentvictims`), 300)) {
      const c = claim(v, now);
      if (!c) continue;
      const m = (months[c.pub.slice(0, 7)] ??= []);
      if (!m.some((x) => x.id === c.id)) m.push(c);
    }
    for (const m of Object.keys(months)) if (!want.includes(m)) [months, form, read].forEach((x) => delete x[m]);
    return {
      data: { full: full ? now : old.full, months, form, read, gone },
      n: Object.values(months).reduce((a, m) => a + m.length, 0),
    };
  },
};
/** One line of the yearly files, in the words of the rest of the site. The page of a claim is named after it. */
export function filed(v, now) {
  const name = String(v.post_title ?? ''),
    g = String(v.group_name ?? '');
  if (!name || !g) return null;
  const c = claim(
    {
      victim: name,
      group: g,
      discovered: v.discovered,
      attackdate: v.published,
      // Old lines often have no website field, and the name is the website.
      domain: v.website || name.split(' ')[0],
      country: v.country,
      activity: v.activity,
      description: v.description,
      url: `https://www.ransomware.live/id/${Buffer.from(`${name}@${g}`).toString('base64')}`,
    },
    now,
  );
  return c && { id: c.id, g: c.g, pub: c.pub, at: c.at, cc: c.cc, sector: c.sector, url: c.url, v: c.v, d: c.d };
}
const FIRST = 2013;
/**
 * Every claim older than the last twelve months, year by year since 2013. The files of past years are read again once
 * a month, so that a name taken down there also goes away here.
 */
export const archive = {
  ...base,
  hosts: ['data.ransomware.live'],
  id: 'rpast',
  name: 'ransomware.live (yearly files)',
  parent: 'rlive',
  kind: 'ransom',
  every: 24 * 60,
  async run({ get, now, state, wait }) {
    const old = state.rpast?.data,
      years = { ...(old?.years ?? {}) },
      read = { ...(old?.read ?? {}) },
      y = new Date(now).getUTCFullYear(),
      // The monthly files hold twelve months. The oldest of them is kept here too, so that nothing falls between the two.
      edge = new Date(Date.UTC(y, new Date(now).getUTCMonth() - 10, 1)).toISOString();
    let err;
    for (let i = FIRST; i <= y; i++) {
      if (years[i] && now - (read[i] ?? 0) < (i >= y - 1 ? 1 : 30) * 864e5 - 36e5) continue;
      try {
        const rows = list(await get(`https://data.ransomware.live/${i}-victims.json`, { max: 40e6, ms: 60e3 }), 40000)
          .map((v) => filed(v, now))
          .filter((c) => c && c.pub < edge && c.pub.startsWith(String(i)));
        // A file that suddenly holds almost nothing is a broken file.
        if (years[i]?.length > 50 && rows.length < years[i].length * 0.5 && i < y - 1) throw new Error('short file');
        years[i] = [...new Map(rows.map((c) => [c.id, c])).values()];
        read[i] = now;
      } catch (e) {
        err = e;
      }
      await wait(700);
    }
    const n = Object.values(years).reduce((a, l) => a + l.length, 0);
    if (!n) throw err ?? new Error('empty files');
    return { data: { years, read }, n };
  },
};
/** This list uses home-made country codes (PO for Poland, PR for Portugal…): the victim's national domain is checked first. */
const ODD = { PO: 'PL', KO: 'KR', SW: 'SE', KA: 'KZ' };
export function place(cc, domain) {
  return settle(country(ODD[cc] ?? (cc === 'PR' ? null : cc)), domain);
}
/** Registers where organisations file their own breach notices, under legal duty. */
const FILED =
  /(^|\.)(sec\.gov|maine\.gov|ago\.vermont\.gov|oag\.ca\.gov|mass\.gov|atg\.wa\.gov|doj\.nh\.gov|justice\.oregon\.gov|ocrportal\.hhs\.gov|twse\.com\.tw|asx\.com\.au|londonstockexchange\.com)$/;
/** The front page of a website says nothing about an attack: only a page of its own does. */
export const front = (url) => {
  const u = new URL(url);
  return u.pathname.length < 2 && !u.search;
};
/**
 * Did the organisation say it itself? 'site' when the page is on its own website, 'filed' when it is a notice
 * filed with an authority or a stock exchange. Otherwise the attack is reported by others, and stays so.
 */
export function spoken(url, domain) {
  const h = url && new URL(url).hostname.replace(/^www\./, '');
  if (!h || front(url)) return undefined;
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

/** The second tracker, under an open licence. It gives no country and no sector: they stay empty unless the name says them. */
const TRADES = {
  'business services': 'Professional Services',
  manufacturing: 'Manufacturing',
  healthcare: 'Healthcare',
};
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Luxembourg', hour: '2-digit', hourCycle: 'h23' });
/** This tracker writes the time of its own country without saying so: read as UTC, its last posts were in the future. */
export function paris(s) {
  const m = String(s ?? '').match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)/);
  if (!m) return null;
  const t = Date.parse(`${m[1]}T${m[2]}Z`),
    ahead = (Number(CLOCK.format(t)) - new Date(t).getUTCHours() + 24) % 24;
  return new Date(t - ahead * 36e5).toISOString();
}
export function post(p, now) {
  const raw = text(p.post_title, 140),
    pub = date(paris(p.discovered), now),
    g = group(p.group_name);
  if (!raw || !pub || !g || p.private || /\.onion\b/i.test(raw)) return null;
  // Some groups number their victims: "RJ-012 Sanofi".
  const name = raw.replace(/^[A-Z]{2,4}-\d{1,4}\s+/, '').trim(),
    d = host(name),
    land = named(name.match(/\(([^()]{3,40})\)$/)?.[1] ?? ''),
    said = TRADES[text(p.description, 60).toLowerCase()] ?? null,
    who = organisation({ victim: name, domain: d ?? '', activity: said ?? guess(name) ?? '' });
  return {
    id: id('rk', `${g}@${raw}@${pub.slice(0, 10)}`),
    g,
    pub,
    at: null,
    cc: ofDomain(d) ?? land,
    sector: said,
    v: who,
    d: who ? d : null,
    k: d ? sha(d).slice(0, 12) : null,
    z: volume(p.description),
    n: nature(p.description),
  };
}
export const look = {
  id: 'rlook',
  name: 'RansomLook',
  home: 'https://www.ransomlook.io/',
  licence: 'CC BY 4.0',
  hosts: ['www.ransomlook.io'],
  kind: 'ransom',
  every: 30,
  async run({ get, now, state }) {
    const old = state.rlook?.data,
      by = new Map((old?.items ?? []).map((x) => [x.id, x])),
      // The last ten weeks on the first visit, a week once a day, the latest posts otherwise.
      full = now - (old?.full ?? 0) > 864e5,
      rows = list(
        await get(`https://www.ransomlook.io/api/${full ? `last/${old ? 7 : 70}` : 'recent/100'}`, {
          max: 25e6,
          ms: 60e3,
        }),
        9000,
      );
    if (!rows.length) throw new Error('empty list');
    for (const p of rows) {
      const x = post(p, now);
      if (x) by.set(x.id, x);
    }
    const items = [...by.values()].filter((x) => Date.parse(x.pub) > now - 366 * 864e5);
    return { data: { full: full ? now : old.full, items }, n: items.length };
  },
};
