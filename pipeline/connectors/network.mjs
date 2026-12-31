/** Addresses reported or measured by sensor networks and scanners. A location is the country of registration, nothing finer. */
import { figures } from '../lures.mjs';
import { country, date, indicator, ip4, ip6, link, list, text } from '../clean.mjs';
import { SHARED } from './threat.mjs';

const pub = (s) => ip4(s) || ip6(s);
const lines = (s) => String(s).split(/\r?\n/);
const hour = (now) => Math.floor(now / 36e5);

// Order matters: it is a bit number in the stored state.
export const SERVICES = ['ssh', 'mail', 'apache', 'imap', 'ftp', 'sip', 'bots', 'strongips', 'bruteforcelogin'];
// Shodan, Censys and similar scan the whole Internet for research: counting them as attackers would be wrong.
const RESEARCH =
  /^(66\.240\.(192|205|219|236)|71\.6\.(135|146|158|165|167|199)|80\.82\.77|198\.20\.(69|70|87|99)|207\.90\.244|162\.142\.125|167\.94\.(138|145|146)|167\.248\.133|206\.168\.3[2-5]|199\.45\.15[45]|185\.142\.236|93\.174\.95|94\.102\.49|82\.221\.105)\./;
export const blocklist = {
  id: 'blocklist',
  name: 'blocklist.de',
  kind: 'attack',
  home: 'https://www.blocklist.de/en/index.html',
  licence: 'Free, attribution',
  every: 60,
  hosts: ['api.blocklist.de'],
  async run({ get, now, state, wait }) {
    const h = hour(now),
      ips = {};
    // Seven days of memory, then an address is forgotten: it may have changed hands.
    for (const [ip, r] of Object.entries(state.blocklist?.data ?? {})) if (r[2] > h - 168) ips[ip] = r;
    let n = 0;
    for (const [bit, s] of SERVICES.entries()) {
      for (const l of lines(
        await get(`https://api.blocklist.de/getlast.php?time=3600&service=${s}`, { as: 'text', max: 3e6 }),
      ).slice(0, 60000)) {
        const ip = pub(l.trim());
        if (!ip || RESEARCH.test(ip)) continue;
        const r = (ips[ip] ??= [0, h, h]);
        ips[ip] = [r[0] | (1 << bit), r[1], h];
        n++;
      }
      await wait(300);
    }
    if (!n) throw new Error('empty lists');
    return { data: ips, n: Object.values(ips).filter((r) => r[2] === h).length };
  },
};
export const dshield = {
  id: 'dshield',
  name: 'SANS ISC / DShield',
  kind: 'attack',
  home: 'https://isc.sans.edu/',
  licence: 'CC BY-NC-SA 4.0',
  every: 180,
  hosts: ['isc.sans.edu'],
  async run({ get, wait }) {
    const info = await get('https://isc.sans.edu/api/infocon?json');
    await wait(1000);
    const ports = Object.values(await get('https://isc.sans.edu/api/topports/records/20?json'));
    await wait(1000);
    const ips = await get('https://isc.sans.edu/api/topips/records/500?json');
    const pos = (x) => (Number(x) >= 0 ? Number(x) : 0);
    const out = {
      level: /^(green|yellow|orange|red)$/.test(info?.status) ? info.status : null,
      ports: list(ports, 20)
        .map((p) => ({ port: pos(p.targetport), n: pos(p.records), src: pos(p.sources), dst: pos(p.targets) }))
        .filter((p) => p.port > 0 && p.port < 65536),
      ips: list(ips, 500)
        .map((x) => [ip4(String(x.source)), pos(x.reports), pos(x.targets)])
        .filter((x) => x[0] && !RESEARCH.test(x[0])),
    };
    if (!out.ips.length && !out.ports.length) throw new Error('empty answer');
    return { data: out, n: out.ips.length };
  },
};
/** Remembers when each indicator first appeared. On the very first run nothing is "new": we simply do not know. */
function since(now, old, keys) {
  const out = {};
  for (const k of keys) out[k] = old ? (old[k] ?? hour(now)) : 0;
  return out;
}
export const c2 = {
  id: 'c2intel',
  name: 'C2IntelFeeds',
  kind: 'c2',
  home: 'https://github.com/drb-ra/C2IntelFeeds',
  licence: 'CC BY-NC-SA 4.0',
  every: 360,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now, state }) {
    const B = 'https://raw.githubusercontent.com/drb-ra/C2IntelFeeds/master/feeds/',
      m = new Map();
    const tool = (s) =>
      text(s, 80)
        .replace(/^Possible\s+/i, '')
        .replace(/\s*C2\b.*$/i, '')
        .replace(/^Cobalt ?strike$/i, 'Cobalt Strike') || 'C2';
    for (const l of lines(await get(`${B}IPPortC2s-30day.csv`, { as: 'text' }))) {
      const [a, port, what] = l.split(','),
        ip = ip4(a?.trim() ?? '');
      if (ip && what)
        m.set(ip, {
          v: ip,
          k: 'ip',
          tool: tool(what),
          port: Number(port) > 0 && Number(port) < 65536 ? Number(port) : null,
        });
    }
    for (const l of lines(await get(`${B}IPC2s-30day.csv`, { as: 'text' }))) {
      const [a, what] = l.split(','),
        ip = ip4(a?.trim() ?? '');
      if (ip && what && !m.has(ip)) m.set(ip, { v: ip, k: 'ip', tool: tool(what), port: null });
    }
    for (const l of lines(await get(`${B}domainC2s-30day-filter-abused.csv`, { as: 'text' }))) {
      const [a, what] = l.split(','),
        d = a?.trim().toLowerCase();
      // "Fronted" domains belong to somebody else: they are not the attacker's.
      if (what && !/front/i.test(what) && /^[a-z\d.-]+\.[a-z]{2,24}$/.test(d))
        m.set(d, { v: d, k: 'domain', tool: tool(what), port: null });
    }
    if (!m.size) throw new Error('empty feed');
    return { data: { items: [...m.values()], first: since(now, state.c2intel?.data?.first, m.keys()) }, n: m.size };
  },
};
/** Botnet command servers followed by abuse.ch. A short list, with the operator and the last time each one answered. */
export const feodo = {
  id: 'feodo',
  name: 'abuse.ch Feodo Tracker',
  kind: 'c2',
  home: 'https://feodotracker.abuse.ch/',
  licence: 'CC0 1.0',
  every: 60,
  hosts: ['feodotracker.abuse.ch'],
  async run({ get, now }) {
    const items = list(await get('https://feodotracker.abuse.ch/downloads/ipblocklist.json'), 5000)
      .map((x) => ({
        v: pub(String(x.ip_address)),
        tool: text(x.malware, 40) || 'C2',
        port: Number(x.port) > 0 && Number(x.port) < 65536 ? Number(x.port) : null,
        on: x.status === 'online',
        first: date(x.first_seen, now),
        last: date(x.last_online, now),
      }))
      .filter((x) => x.v);
    if (!items.length) throw new Error('empty list');
    return { data: items, n: items.length };
  },
};
export const phishing = {
  id: 'phishdb',
  name: 'Phishing.Database',
  kind: 'phishing',
  home: 'https://github.com/Phishing-Database/Phishing.Database',
  licence: 'MIT',
  every: 720,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now, state }) {
    const B = 'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/',
      ips = new Set();
    const parts = lines(await get(`${B}phishing-IPs-ACTIVE/phishing-IPs-ACTIVE.manifest.txt`, { as: 'text', max: 1e4 }))
      .map((s) => s.trim())
      .filter((s) => /^phishing-IPs-ACTIVE\d{1,3}\.txt$/.test(s));
    for (const p of [...new Set(parts)].slice(0, 6))
      for (const l of lines(await get(`${B}phishing-IPs-ACTIVE/${p}`, { as: 'text', max: 6e6 }))) {
        const ip = ip4(l.trim());
        if (ip) ips.add(ip);
      }
    if (!ips.size) throw new Error('empty list');
    return {
      data: { items: [...ips].slice(0, 60000), first: since(now, state.phishdb?.data?.first, ips) },
      n: ips.size,
    };
  },
};
/** The names themselves, from the same project: about four hundred thousand, tested as still active by its authors. */
export const lure = {
  id: 'phishdom',
  name: 'Phishing.Database (domains)',
  parent: 'phishdb',
  kind: 'phishing',
  home: 'https://github.com/Phishing-Database/Phishing.Database',
  licence: 'MIT',
  every: 720,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now, state }) {
    const B =
        'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE/phishing-domains-ACTIVE',
      parts = lines(await get(`${B}.manifest.txt`, { as: 'text', max: 1e4 }))
        .map((s) => /^phishing-domains-ACTIVE(\d{1,3})\.txt$/.exec(s.trim())?.[1])
        .filter(Boolean),
      all = new Set();
    for (const p of [...new Set(parts)].slice(0, 6))
      for (const l of lines(await get(`${B}${p}.txt`, { as: 'text', max: 16e6, ms: 60e3 }))) {
        const d = l.trim().toLowerCase();
        if (d.length < 101 && /^(?=.*[a-z])[a-z\d_]([a-z\d_-]*[a-z\d_])?(\.[a-z\d_-]+)+$/.test(d)) all.add(d);
        if (all.size >= 700000) break;
      }
    if (all.size < 1000) throw new Error('empty list');
    for (const d of SHARED) all.delete(d);
    const list = [...all].sort(),
      old = state.phishdom?.data,
      had = old ? new Set(old.list.split('\n')) : null,
      h = hour(now),
      added = Object.fromEntries(Object.entries(old?.added ?? {}).filter(([d, t]) => t > h - 720 && all.has(d)));
    if (had) for (const d of list.filter((x) => !had.has(x)).slice(0, 5000)) added[d] = h;
    return {
      data: { list: list.join('\n'), added, since: old?.since ?? h, stats: figures(list) },
      n: list.length,
    };
  },
};
export const ipsum = {
  id: 'ipsum',
  name: 'IPsum',
  kind: 'reputation',
  home: 'https://github.com/stamparm/ipsum',
  licence: 'Unlicense',
  every: 1440,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now }) {
    const out = {},
      s = await get('https://raw.githubusercontent.com/stamparm/ipsum/master/ipsum.txt', { as: 'text', max: 12e6 });
    for (const l of lines(s)) {
      const [a, k] = l.split('\t'),
        n = Number(k),
        ip = n >= 3 ? ip4(a) : '';
      if (ip) out[ip] = Math.min(n, 99);
    }
    if (!Object.keys(out).length) throw new Error('empty list');
    return {
      data: { at: date(s.match(/Last update: ([^\n]+)/)?.[1] ?? '', now), ips: out },
      n: Object.keys(out).length,
    };
  },
};
/** What researchers post publicly on X, gathered under CC0. Unchecked, but often hours ahead of every other list. Handles are not kept. */
export const tweetfeed = {
  id: 'tweetfeed',
  name: 'TweetFeed',
  kind: 'ioc',
  home: 'https://github.com/0xDanielLopez/TweetFeed',
  licence: 'CC0 1.0',
  every: 30,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now, state }) {
    const old = state.tweetfeed?.data ?? [],
      by = new Map(old.filter((x) => Date.parse(x.at) > now - 7 * 864e5).map((x) => [x.x, x]));
    for (const l of lines(
      await get(
        `https://raw.githubusercontent.com/0xDanielLopez/TweetFeed/master/${old.length ? 'today' : 'week'}.csv`,
        { as: 'text', max: 8e6 },
      ),
    ).slice(0, 40000)) {
      const f = l.split(','),
        at = date(f[0] ?? '', now),
        x = f.length >= 6 ? indicator(f.slice(3, -2).join(',')) : null;
      if (!x || !at || x.kind === 'cve' || by.has(x.value)) continue;
      const tags = (f.at(-2).match(/#[\w-]{2,30}/g) ?? []).map((t) => t.slice(1));
      by.set(x.value, { x: x.value, tag: text(tags.join(' '), 60), at, ip: x.kind === 'ip' ? x.value : null });
    }
    if (!by.size) throw new Error('empty list');
    return { data: [...by.values()], n: by.size };
  },
};
/** An internet outage: where, from when to when, how wide and why. One line per country. */
const cut = (a, now) => {
  const from = date(a.startDate, now),
    word = (s) => (/^[A-Z_]{2,40}$/.test(s ?? '') ? s.toLowerCase() : null);
  return (Array.isArray(a.locations) ? a.locations : [])
    .filter((c) => country(c) && from)
    .map((cc) => ({
      cc,
      from,
      to: date(a.endDate, now),
      why: word(a.outage?.outageCause),
      wide: word(a.outage?.outageType),
      where: text(a.scope, 80) || null,
      url: link(a.linkedUrl) || null,
    }));
};
/** Cloudflare Radar: the one source here that publishes both ends of an attack, as shares of blocked traffic. */
export const radar = {
  id: 'radar',
  name: 'Cloudflare Radar',
  kind: 'flow',
  home: 'https://radar.cloudflare.com/security',
  licence: 'CC BY-NC 4.0',
  every: 60,
  hosts: ['api.cloudflare.com'],
  key: 'CLOUDFLARE_RADAR_TOKEN',
  async run({ get, env, wait, now, state }) {
    const B = 'https://api.cloudflare.com/client/v4/radar/attacks/',
      o = { headers: { authorization: `Bearer ${env.CLOUDFLARE_RADAR_TOKEN}` } };
    const cc = (c) => /^[A-Z]{2}$/.test(c),
      share = (v) => Math.round(Number(v) * 1000) / 1000,
      good = (v) => v > 0 && v <= 100;
    const pairs = (j) =>
      list(j?.result?.top_0, 200)
        .map((r) => [r.originCountryAlpha2, r.targetCountryAlpha2, share(r.value)])
        .filter((r) => cc(r[0]) && cc(r[1]) && good(r[2]));
    const tops = (j, k) =>
      list(j?.result?.top_0, 200)
        .map((r) => [r[k], share(r.value)])
        .filter((r) => cc(r[0]) && good(r[1]));
    const web = pairs(await get(`${B}layer7/top/attacks?dateRange=1d&limit=60&format=json`, o));
    await wait(400);
    const ddos = pairs(await get(`${B}layer3/top/attacks?dateRange=1d&limit=60&format=json`, o));
    await wait(400);
    const target = tops(
      await get(`${B}layer3/top/locations/target?dateRange=1d&limit=60&format=json`, o),
      'targetCountryAlpha2',
    );
    if (!web.length && !ddos.length) throw new Error('empty answer');
    await wait(400);
    // Outages checked by its team, with their cause when it is known. An extra: without it, the rest still stands.
    const cuts = await get(`${B.replace('attacks/', 'annotations/outages')}?dateRange=28d&limit=200&format=json`, o)
      .then((j) => list(j?.result?.annotations, 200).flatMap((a) => cut(a, now)))
      .catch(() => state.radar?.data?.cuts ?? []);
    return { data: { web, ddos, target, cuts }, n: web.length + ddos.length };
  },
};
