/** Industrial systems, public exploits, malware families, malicious packages, and what Europe says is exploited. */
import { cve, cves, date, indicator, link, list, text } from '../clean.mjs';

const RAW = 'https://raw.githubusercontent.com';
/** Runs a job on each item, a few at a time. A failed item is skipped: it will be asked for again next time. */
async function each(items, job, width = 8) {
  const q = [...items];
  let bad = 0;
  await Promise.all(
    Array.from({ length: Math.min(width, q.length) }, async () => {
      while (q.length)
        try {
          await job(q.shift());
        } catch {
          bad++;
        }
    }),
  );
  return bad;
}

// ── industrial systems ────────────────────────────────────────────────────
const flat = (tree, kind, out = []) => {
  for (const b of list(tree?.branches, 400)) {
    if (b.category === kind) out.push(text(b.name, 80));
    flat(b, kind, out);
  }
  return out;
};
/** One CISA ICS advisory, in the CSAF format. */
export function readCsaf(j, now) {
  const D = j?.document ?? {},
    T = D.tracking ?? {},
    ref = text(T.id, 20).toUpperCase(),
    notes = list(D.notes, 60),
    note = (re) => text(notes.find((n) => re.test(n.title ?? ''))?.text, 300);
  if (!/^ICSM?A-\d\d-\d{3}-\d\d$/.test(ref)) return null;
  const flaws = list(j.vulnerabilities, 200),
    marks = flaws
      .flatMap((v) => list(v.scores))
      .map((s) => s.cvss_v4 ?? s.cvss_v3)
      .filter((s) => s?.baseScore >= 0 && s.baseScore <= 10)
      .sort((a, b) => b.baseScore - a.baseScore);
  // CISA writes this sentence when nothing is known; anything else is left unsaid rather than guessed.
  const quiet = notes.some((n) => /no known public exploitation/i.test(n.text ?? ''));
  return {
    id: ref,
    title: text(D.title, 160),
    at: date(T.initial_release_date, now),
    mod: date(T.current_release_date, now),
    vendor: flat(j.product_tree, 'vendor')[0] ?? '',
    products: [...new Set(flat(j.product_tree, 'product_name'))].slice(0, 6),
    sum: text(notes.find((n) => n.category === 'summary')?.text, 420).replace(/^Advisory Summary\s*/i, ''),
    sectors: note(/critical infrastructure sectors/i)
      .split(/\s*[,;]\s*/)
      .filter((s) => s && s.length < 60)
      .slice(0, 12),
    where: note(/deployed/i),
    from: note(/headquarters/i),
    cves: [...new Set(flaws.map((v) => cve(v.cve)).filter(Boolean))].slice(0, 40),
    cvss: marks[0]?.baseScore ?? null,
    vec: /^CVSS:[34]\.\d\/[A-Za-z:/]+$/.test(marks[0]?.vectorString ?? '') ? marks[0].vectorString.slice(0, 160) : null,
    fix: flaws.some((v) => list(v.remediations).some((r) => r.category === 'vendor_fix')) || undefined,
    quiet: quiet || undefined,
    med: ref.startsWith('ICSMA') || undefined,
  };
}
export const csaf = {
  id: 'csaf',
  name: 'CISA ICS advisories (CSAF)',
  kind: 'ot',
  parent: 'cisa',
  home: 'https://www.cisa.gov/news-events/ics-advisories',
  licence: 'Public domain (US)',
  every: 180,
  hosts: ['raw.githubusercontent.com'],
  async run({ get, now, state }) {
    const base = `${RAW}/cisagov/CSAF/develop/csaf_files/OT/white/`,
      every = [
        ...(await get(`${base}changes.csv`, { as: 'text', max: 4e6 })).matchAll(
          /^"(\d{4}\/icsm?a-\d\d-\d{3}-\d\d\.json)","([^"]{10,40})"/gm,
        ),
      ],
      rows = every.filter(([, f]) => Number(f.slice(0, 4)) >= new Date(now).getUTCFullYear() - 1).slice(0, 420),
      old = state.csaf?.data?.list ?? {},
      by = {},
      out = {};
    // The number of an advisory holds its day (year, then day of the year): every month is counted, even what is not read yet.
    for (const [, f] of every) {
      const [, y, d] = f.match(/a-(\d\d)-(\d{3})-/),
        m = new Date(Date.UTC(2000 + Number(y), 0, Number(d))).toISOString().slice(0, 7);
      by[m] = (by[m] ?? 0) + 1;
    }
    for (const [, f, mod] of rows) if (old[f]?.v === mod) out[f] = old[f];
    await each(rows.filter(([, f]) => !out[f]).slice(0, 180), async ([, f, mod]) => {
      const a = readCsaf(await get(base + f, { max: 12e6 }), now);
      if (a?.title && a.at) out[f] = { ...a, v: mod };
    });
    // What was read before stays when its new version did not come through.
    for (const [, f] of rows) out[f] ??= old[f];
    for (const f of Object.keys(out)) if (!out[f]) delete out[f];
    const n = Object.keys(out).length;
    if (!n) throw new Error('no advisory read');
    return { data: { list: out, by }, n };
  },
};

// ── public exploits ───────────────────────────────────────────────────────
export function readMetasploit(j) {
  const by = {};
  let n = 0;
  for (const m of Object.values(j ?? {})) {
    if (!['exploit', 'auxiliary'].includes(m?.type)) continue;
    for (const r of Array.isArray(m.references) ? m.references : []) {
      const c = cve(String(r));
      if (!c) continue;
      const l = (by[c] ??= []);
      if (l.length < 3) l.push(text(m.fullname, 110));
      n++;
    }
  }
  return { by, n };
}
export const metasploit = {
  id: 'msf',
  name: 'Metasploit',
  kind: 'exploit',
  home: 'https://github.com/rapid7/metasploit-framework',
  licence: 'BSD 3-Clause',
  every: 1440,
  hosts: ['raw.githubusercontent.com'],
  async run({ get }) {
    const { by, n } = readMetasploit(
      await get(`${RAW}/rapid7/metasploit-framework/master/db/modules_metadata_base.json`, { max: 40e6, ms: 60e3 }),
    );
    if (Object.keys(by).length < 1000) throw new Error('list looks truncated');
    return { data: by, n };
  },
};
/** Only numbers and dates are kept: no exploit is downloaded, no link leads to one. */
export function readExploitDb(csv) {
  const by = {};
  let n = 0;
  for (const l of String(csv).split('\n')) {
    const num = l.match(/^(\d{1,7}),/)?.[1],
      found = num ? cves(l) : [];
    if (!found.length) continue;
    n++;
    for (const c of found) {
      const k = (by[c] ??= []);
      if (k.length < 3) k.push(Number(num));
    }
  }
  return { by, n };
}
export const exploitdb = {
  id: 'edb',
  name: 'Exploit-DB',
  kind: 'exploit',
  home: 'https://www.exploit-db.com/',
  licence: 'GPL-2.0 (index only)',
  every: 1440,
  hosts: ['gitlab.com'],
  async run({ get }) {
    const { by, n } = readExploitDb(
      await get('https://gitlab.com/exploit-database/exploitdb/-/raw/main/files_exploits.csv', {
        as: 'text',
        max: 40e6,
        ms: 60e3,
      }),
    );
    if (n < 5000) throw new Error('list looks truncated');
    return { data: by, n };
  },
};
const EX = ['none', 'poc', 'active'];
/** CISA's own reading of a flaw: [exploitation 0-2, can it be automated 0-1, total impact 0-1, day]. */
export function readSsvc(j) {
  for (const a of list(j?.containers?.adp, 20))
    for (const m of list(a.metrics, 20)) {
      if (m.other?.type !== 'ssvc') continue;
      const o = Object.assign({}, ...list(m.other.content?.options, 10)),
        e = EX.indexOf(o.Exploitation);
      if (e >= 0)
        return [
          e,
          o.Automatable === 'yes' ? 1 : 0,
          o['Technical Impact'] === 'total' ? 1 : 0,
          date(m.other.content.timestamp)?.slice(0, 10) ?? null,
        ];
    }
  return null;
}
export const ssvc = {
  id: 'ssvc',
  name: 'CISA Vulnrichment (SSVC)',
  kind: 'vuln',
  parent: 'cisa',
  home: 'https://github.com/cisagov/vulnrichment',
  licence: 'CC0 1.0',
  every: 120,
  hosts: ['raw.githubusercontent.com'],
  after: ['kev', 'nvd'],
  async run({ get, now, state }) {
    const recent = new Date(now - 365 * 864e5).toISOString().slice(0, 10),
      want = [
        ...new Set([
          ...(state.nvd?.data?.items ?? []).map((v) => v.cve),
          ...(state.kev?.data ?? []).filter((v) => v.added > recent).map((v) => v.cve),
        ]),
      ],
      old = state.ssvc?.data ?? {},
      out = Object.fromEntries(want.filter((c) => old[c]).map((c) => [c, old[c]]));
    // Known answers are asked again after ten days, missing ones after half a day.
    const due = want.filter((c) => !out[c] || now - out[c][1] > (out[c][0] ? 240 : 12) * 36e5).slice(0, 260);
    let bad = 0;
    await each(
      due,
      async (c) => {
        const [, y, n] = c.split('-');
        try {
          out[c] = [
            readSsvc(
              await get(`${RAW}/cisagov/vulnrichment/develop/${y}/${n.slice(0, -3)}xxx/${c}.json`, { max: 4e6 }),
            ),
            now,
          ];
        } catch (e) {
          if (!/404/.test(e.message)) return void bad++;
          out[c] = [null, now];
        }
      },
      12,
    );
    if (due.length && bad === due.length) throw new Error('no record could be read');
    return { data: out, n: Object.values(out).filter((x) => x[0]).length };
  },
};
const day = (s, now) => date(String(s ?? '').replace(/(\d{4}),/, '$1'), now)?.slice(0, 10) ?? null;
export function readEuvd(l, now) {
  const out = {};
  for (const x of list(l, 5000)) {
    const eu = String(x.id).match(/^EUVD-\d{4}-\d{1,7}$/)?.[0],
      since = day(x.exploitedSince, now);
    if (eu && since) for (const c of cves(x.aliases)) out[c] = [eu, since];
  }
  return out;
}
export const euvd = {
  id: 'euvd',
  name: 'ENISA EUVD',
  kind: 'vuln',
  home: 'https://euvd.enisa.europa.eu/',
  licence: 'CC BY 4.0 (ENISA)',
  every: 240,
  hosts: ['euvdservices.enisa.europa.eu'],
  async run({ get, now, state, wait }) {
    const out = { ...(state.euvd?.data ?? {}) };
    // The first reading goes back in time; later ones only need the latest pages.
    const pages = Object.keys(out).length > 500 ? 2 : 20;
    for (let p = 0; p < pages; p++) {
      const j = await get(`https://euvdservices.enisa.europa.eu/api/search?exploited=true&page=${p}&size=100`, {
          max: 8e6,
        }),
        got = list(j.items);
      Object.assign(out, readEuvd(got, now));
      if (got.length < 100) break;
      await wait(900);
    }
    const n = Object.keys(out).length;
    if (!n) throw new Error('empty answer');
    return { data: out, n };
  },
};

// ── malware families ──────────────────────────────────────────────────────
/** File of the MISP galaxy → our kind. The general lists come last: a precise one says more. */
const LISTS = [
  ['stealer', 'stealer'],
  ['banker', 'banker'],
  ['rat', 'rat'],
  ['backdoor', 'backdoor'],
  ['botnet', 'botnet'],
  ['ransomware', 'ransomware'],
  ['tool', ''],
  ['malpedia', ''],
];
/** The kind written in a description, when the list itself does not say it. */
const SAYS = [
  ['ransomware', /\bransomware\b/i],
  ['stealer', /\b(info(rmation)?[- ]?)?stealer\b/i],
  ['loader', /\b(loader|dropper|downloader)\b/i],
  ['rat', /\bremote access (trojan|tool)|\bRAT\b/],
  ['banker', /\bbanking (trojan|malware)|\bbanker\b/i],
  ['wiper', /\bwiper\b/i],
  ['botnet', /\bbotnet\b/i],
  ['backdoor', /\bbackdoor\b/i],
  ['miner', /\b(coin|crypto)[- ]?min(er|ing)\b/i],
  ['spyware', /\bspyware|surveillanceware\b/i],
];
/** Written as what the family is, not as something it brings along: "is a worm", not "spreads a worm". */
const IS = [
  ['rootkit', /\b(is|as) (an? |the )?([\w-]+[ ,]+){0,5}(rootkit|bootkit)\b|^(an? )?([\w-]+ ){0,3}(rootkit|bootkit)\b/i],
  ['worm', /\b(is|as) (an? |the )?([\w-]+[ ,]+){0,5}worm\b|^(an? )?([\w-]+ ){0,3}worm\b/i],
];
export const isA = (s) => IS.find(([, re]) => re.test((s ?? '').slice(0, 220)))?.[0] ?? '';
export const kindOf = (s) => SAYS.find(([, re]) => re.test(s ?? ''))?.[0] ?? '';
const flatName = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
export function readFamilies(files) {
  const by = new Map();
  for (const [file, kind, json] of files)
    for (const v of list(json?.values, 20000)) {
      const name = text(v.value, 60),
        k = flatName(name);
      // Some entries of the ransomware list are the address of a leak site: they are left out.
      if (k.length < 3 || /\b[a-z2-7]{16,}\b/i.test(name)) continue;
      const m = v.meta ?? {},
        what = text(v.description, 420),
        x = by.get(k) ?? by.set(k, { n: name, k: '', a: [], w: '', r: [], y: '', f: [] }).get(k);
      x.k ||= kind || kindOf(what);
      if (what.length > x.w.length && what.toLowerCase() !== 'ransomware') x.w = what;
      x.a = [...new Set([...x.a, ...(Array.isArray(m.synonyms) ? m.synonyms : []).map((s) => text(s, 40))])]
        .filter((s) => s && flatName(s) !== k)
        .slice(0, 8);
      // Only the documentation is kept. The fields with addresses of criminal sites are never read.
      x.r = [...new Set([...x.r, ...(Array.isArray(m.refs) ? m.refs : []).map(link)])].filter(Boolean).slice(0, 4);
      x.y ||= String(m.date ?? '').match(/\b(19|20)\d\d\b/)?.[0] ?? '';
      x.f.push(file);
    }
  return [...by.values()];
}
export const families = {
  id: 'families',
  name: 'MISP Galaxy (malware)',
  kind: 'malware',
  parent: 'misp',
  home: 'https://github.com/MISP/misp-galaxy',
  licence: 'CC0 1.0 ; Malpedia CC BY-NC-SA 3.0',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get }) {
    const files = [];
    for (const [f, k] of LISTS)
      files.push([f, k, await get(`${RAW}/MISP/misp-galaxy/main/clusters/${f}.json`, { max: 20e6 })]);
    const d = readFamilies(files);
    if (d.length < 1500) throw new Error('catalogue looks truncated');
    return { data: d, n: d.length };
  },
};

// ── malicious packages ────────────────────────────────────────────────────
const ECO = ['npm', 'PyPI', 'RubyGems', 'crates.io', 'NuGet'];
export function readPackage(j, now) {
  const p = list(j?.affected)[0],
    name = text(p?.package?.name, 120),
    eco = ECO.find((e) => e === p?.package?.ecosystem);
  if (!/^MAL-\d{4}-\d{1,8}$/.test(j?.id ?? '') || j.withdrawn || !eco || !/^[@\w./~-]{1,120}$/.test(name)) return null;
  return {
    id: j.id,
    name,
    eco,
    at: date(j.published, now),
    mod: date(j.modified, now),
    ver: Array.isArray(p.versions) ? p.versions.length : 0,
    v: (Array.isArray(p.versions) ? p.versions : []).slice(0, 4).map((x) => text(x, 24)),
    by: [...new Set(list(j.database_specific?.['malicious-packages-origins']).map((o) => text(o.source, 30)))].slice(
      0,
      4,
    ),
  };
}
export const packages = {
  id: 'osv',
  name: 'OpenSSF malicious packages (OSV)',
  kind: 'supply',
  home: 'https://github.com/ossf/malicious-packages',
  licence: 'Apache-2.0',
  every: 60,
  hosts: ['osv-vulnerabilities.storage.googleapis.com', 'api.osv.dev'],
  async run({ get, now, state }) {
    const by = new Map((state.osv?.data ?? []).map((x) => [x.id, x])),
      since = new Date(now - 90 * 864e5).toISOString(),
      ids = [];
    let read = 0;
    for (const e of ECO) {
      // The list starts with what changed last: its first part is enough.
      const t = await get(`https://osv-vulnerabilities.storage.googleapis.com/${e}/modified_id.csv`, {
        as: 'text',
        max: 14e6,
        headers: { range: 'bytes=0-250000' },
      });
      read += t.length;
      for (const m of t.matchAll(/^(\d{4}-\d\d-\d\dT[\d:.]+Z),(MAL-\d{4}-\d{1,8})$/gm))
        if (m[1] > since && by.get(m[2])?.mod?.slice(0, 19) !== m[1].slice(0, 19)) ids.push([m[1], m[2]]);
    }
    if (!read) throw new Error('empty lists');
    await each(
      ids
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .slice(0, 240)
        .map((x) => x[1]),
      async (k) => {
        const p = readPackage(await get(`https://api.osv.dev/v1/vulns/${k}`, { max: 3e6 }), now);
        if (p?.at) by.set(k, p);
        else by.delete(k);
      },
    );
    const items = [...by.values()]
      .filter((x) => x.at > since)
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 1500);
    if (!items.length) throw new Error('no package read');
    return { data: items, n: items.length };
  },
};

// ── addresses that reports quote and that harm nobody ─────────────────────
const QUIET = {
  ip: ['public-dns-v4', 'public-dns-v6'],
  name: ['whats-my-ip', 'url-shortener', 'security-provider-blogpost', 'microsoft-office365'],
  hash: ['common-ioc-false-positive'],
};
/** Well-known services that stay out even when the lists cannot be read. */
export const ALWAYS = [
  '8.8.8.8',
  '8.8.4.4',
  '1.1.1.1',
  '1.0.0.1',
  '9.9.9.9',
  '149.112.112.112',
  '208.67.222.222',
  '208.67.220.220',
  '114.114.114.114',
  '223.5.5.5',
  // Written in examples, and left in some lists by mistake.
  '1.2.3.4',
  'dns.google',
  'one.one.one.one',
  'storage.googleapis.com',
  'api.ipify.org',
  'ipinfo.io',
  'login.microsoftonline.com',
];
/**
 * Services that everybody uses and that attackers use too: free hosting, file drops, public resolvers, blockchain gateways,
 * "what is my address" pages. A report names them to tell a story; blocking them would cut off honest people. Only the bare
 * service is left out: a page made by an attacker on one of them ("trap.pages.dev", "gofile.io/d/…") stays an indicator.
 */
export const SHARED = new Set(
  `render.com onrender.com pages.dev workers.dev vercel.app netlify.app web.app firebaseapp.com firebaseio.com github.io gitlab.io
  herokuapp.com blogspot.com wordpress.com weebly.com wixsite.com trycloudflare.com ngrok.io ngrok-free.app nip.io sslip.io
  ddns.net ddns.me duckdns.org zapto.org azurewebsites.net cloudapp.azure.com blob.core.windows.net amazonaws.com
  s3.amazonaws.com cloudfront.net bcebos.com hkg.bcebos.com myqcloud.com aliyuncs.com backblazeb2.com r2.dev
  catbox.moe files.catbox.moe litterbox.catbox.moe gofile.io store1.gofile.io pixeldrain.com transfer.sh file.io temp.sh mega.nz
  mediafire.com wetransfer.com anonfiles.com pastebin.com rentry.co paste.ee ghostbin.com telegra.ph
  api.telegram.org discordapp.com cdn.discordapp.com raw.githubusercontent.com codeload.github.com gist.github.com
  bitbucket.org gitlab.com sourceforge.net nodejs.org npmjs.com registry.npmjs.org pypi.org files.pythonhosted.org python.org
  obfuscator.io microsoft.ai cloudflare-dns.com dns.alidns.com doh.pub dns.quad9.net doh.opendns.com
  ipwho.is ip-api.com ipapi.co ifconfig.me icanhazip.com ipv4.icanhazip.com ipify.org api64.ipify.org checkip.amazonaws.com
  chiark.greenend.org.uk putty.org tonapi.io toncenter.com eth.drpc.org eth.merkle.io eth-mainnet.public.blastapi.io
  ethereum-rpc.publicnode.com polygon-bor-rpc.publicnode.com polygon.api.onfinality.io polygon-rpc.com
  mainnet.gateway.tenderly.co polygon.gateway.tenderly.co rpc.flashbots.net rpc.mevblocker.io rpc.ankr.com cloudflare-eth.com
  infura.io mainnet.infura.io bsc-dataseed.binance.org api.trongrid.io`.split(/\s+/),
);
/** "cmd.exe", "process.env", "data.zip": a file or a line of code that is spelled like a site. When in doubt, it is not one. */
const FILE =
  /\.(?:exe|dll|sys|bat|cmd|ps1|psm1|vbs|vbe|js|jse|mjs|cjs|ts|wsf|hta|lnk|msi|msix|ahk|pyc|rb|php|aspx?|jsp|jar|war|bin|dat|tmp|log|ini|cfg|conf|json|xml|yml|yaml|txt|csv|html?|css|ico|png|jpe?g|gif|bmp|svg|wav|zip|rar|7z|gz|tar|iso|img|vhdx?|dmg|pkg|deb|rpm|apk|ipa|docx?|docm|xlsx?|xlsm|pptx?|pdf|rtf|env|load|webclient|service|local|lan|internal|localdomain)$|^[^.]+\.py$/;
const CODE = new Set([
  'server.host',
  'location.host',
  'window.name',
  'system.net',
  'request.host',
  'socket.io',
  'asp.net',
]);
/** False when a bare name cannot honestly be handed to somebody who will block it. */
export const blockable = (v) => /[:/]/.test(v) || !(SHARED.has(v) || CODE.has(v) || FILE.test(v));
export const harmless = (d) => new Set([...ALWAYS, ...(d?.ip ?? []), ...(d?.name ?? []), ...(d?.hash ?? [])]);
export const warn = {
  id: 'warn',
  name: 'MISP warning lists',
  kind: 'check',
  parent: 'misp',
  home: 'https://github.com/MISP/misp-warninglists',
  licence: 'CC0 1.0',
  every: 10080,
  hosts: ['raw.githubusercontent.com'],
  async run({ get }) {
    const data = {};
    for (const [k, names] of Object.entries(QUIET)) {
      data[k] = [];
      for (const n of names)
        for (const x of (await get(`${RAW}/MISP/misp-warninglists/main/lists/${n}/list.json`, { max: 6e6 })).list ??
          []) {
          const v = indicator(String(x).replace(/^\./, ''));
          if (v) data[k].push(v.value);
        }
    }
    const n = data.ip.length + data.name.length + data.hash.length;
    if (data.ip.length < 1000) throw new Error('list looks truncated');
    return { data, n };
  },
};
