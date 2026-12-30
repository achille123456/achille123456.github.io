import { path } from '../../i18n';
import { indicator, type Kind } from '../../../pipeline/indicator.mjs';
import { confidence } from '../../../pipeline/score.mjs';
import { load, type Infra, type Ip, type Knowledge, type Summary, type Vuln } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { facts, meter } from '../lib/events';
import { ago, day, defang, lang, num, pct, place, SOURCE, t, when } from '../lib/fmt';
import { vault } from '../scenes';
import { grow, table } from '../lib/table';
import { saver, type Cell } from '../lib/save';
import { bundle, flaw, indicators } from '../lib/stix';
type Rec = [src: string, tag: string, first: string | null, last: string | null, cc: string | null];
type Shard = Record<string, Rec[]>;
const full = (s: string | null) => (s ? (s.length > 10 ? `${s.slice(0, 13)}:00:00Z` : `${s}T00:00:00Z`) : null);
const hex = async (v: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
async function find(value: string): Promise<Rec[]> {
  const k = await hex(value),
    [a, b] = await Promise.all(['ioc', 'seen'].map((d) => load<Shard>(`${d}/${k.slice(0, 2)}.json`)));
  return [...(a[k.slice(2, 14)] ?? []), ...(b[k.slice(2, 14)] ?? [])];
}
export default async function (app: HTMLElement) {
  const [S, I] = await Promise.all([load<Summary>('summary.json'), load<Infra>('infra.json')]);
  $('#stamp')!.textContent = `${t('i_types', { n: num(S.kpi.indicators) })} · ${t('updated', { t: ago(S.at) })}`;
  const input = h('input', {
      name: 'q',
      type: 'text',
      'aria-label': t('ioc'),
      placeholder: t('i_ph'),
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      maxlength: 2048,
    }),
    box = h('div', { role: 'status' });
  const say = (r: Rec, K: Knowledge | null) => {
    const [src, tag] = r;
    if (src === 'blocklist') return t('i_service', { s: tag.replaceAll(',', ', ') });
    if (src === 'dshield') return t('i_shield', { n: num(Number(tag)) });
    if (src === 'ipsum') return t('i_lists', { n: tag });
    if (src === 'phishdb') return t('i_phish');
    if (src === 'c2intel') return `${t('x_c')} · ${tag}`;
    if (src === 'feodo') return `${t('x_c')} · ${tag}`;
    if (src === 'tweetfeed') return t('i_tweet', { s: tag || '–' });
    const p = K?.reports.find((x) => x.id === tag);
    return p
      ? h('a', { href: `${path(lang, 'campaigns')}#${encodeURIComponent(p.id)}` }, `${t('i_camp')} · ${p.title}`)
      : tag;
  };
  let turn = 0;
  let lit: (shard: number) => void = () => {};
  async function ask(raw: string) {
    const me = ++turn,
      x = indicator(raw);
    if (!raw.trim()) return fill(box);
    if (!x) return fill(box, h('div', { class: 'res' }, h('p', null, t('i_bad'))));
    fill(box, h('div', { class: 'res' }, t('loading')));
    void hex(x.value).then((k) => me === turn && lit(parseInt(k.slice(0, 2), 16)));
    try {
      if (x.kind === 'cve') {
        const v = (await load<{ vulns: Vuln[] }>('vulns.json')).vulns.find((y) => y.c === x.value);
        if (me !== turn) return;
        return fill(
          box,
          h(
            'div',
            { class: 'res' },
            h('p', { class: 'val' }, x.value),
            v
              ? [
                  h('p', { class: `verdict ${v.k ? 'bad' : 'claimed'}` }, v.k ? t('v_kev') : t('v_new')),
                  h('p', null, v.w),
                  facts([
                    ['CVSS', v.s !== null && String(v.s)],
                    ['EPSS', v.e !== null && pct(v.e, 1)],
                  ]),
                  h('p', { class: 'go' }, h('a', { href: `${path(lang, 'vulns')}#${v.c}` }, t('details'))),
                ]
              : h('p', null, t('i_cveno')),
            h('p', { class: 'go' }, out(`https://nvd.nist.gov/vuln/detail/${x.value}`, 'NVD')),
          ),
        );
      }
      let recs = await find(x.value),
        dom = false;
      if (!recs.length && x.kind === 'url') {
        const d = indicator(x.value.replace(/[:/?].*$/, ''));
        if (d) [recs, dom] = [await find(d.value), true];
      }
      const K = recs.some((r) => ['talos', 'unit42', 'eset', 'otx'].includes(r[0]))
        ? await load<Knowledge>('actors.json')
        : null;
      if (me !== turn) return;
      const conf = confidence(
          recs.map((r) => ({ src: r[0], n: r[0] === 'ipsum' ? Number(r[1]) : undefined, last: full(r[3]) })),
          x.kind,
        ),
        soft = recs.find((r) => r[0] === 'c2intel'),
        tool = soft && I.c2.find((c) => c.v === x.value)?.soft;
      const users = tool ? (await load<Knowledge>('actors.json')).actors.filter((a) => a.s.includes(tool)).length : 0;
      const srcs = new Set(recs.map((r) => r[0])).size;
      // The operator of the network is only looked up when the address is known: it is a big file.
      const net =
        recs.length && x.kind === 'ip'
          ? await load<{ rows: Ip[]; nets: Record<string, string> }>('ips.json').then((d) => {
              const y = d.rows.find((y) => y[0] === x.value);
              return y?.[7] ? `${d.nets[y[7]] ?? ''} (AS${y[7]})` : null;
            })
          : null;
      if (me !== turn) return;
      const from = K ? recs.map((r) => K.reports.find((y) => y.id === r[1])).filter((y) => !!y) : [],
        ties = [
          ...from.flatMap((y) =>
            (y.act ?? []).map((g) =>
              h('a', { href: `${path(lang, 'actors')}#${g}` }, K!.actors.find((a) => a.id === g)?.name ?? g),
            ),
          ),
          ...from.flatMap((y) =>
            (y.mal ?? []).map((m) => h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(m)}` }, m)),
          ),
          ...from.flatMap((y) =>
            (y.v ?? []).map((c) => h('a', { class: 'mono', href: `${path(lang, 'vulns')}#${c}` }, c)),
          ),
          ...(soft
            ? [h('a', { href: `${path(lang, 'malware')}#${encodeURIComponent(soft[1].split(' · ')[0])}` }, soft[1])]
            : []),
        ],
        seen = (i: 2 | 3) =>
          recs
            .map((r) => full(r[i]))
            .filter((y) => !!y)
            .sort() as string[];
      const NAME: Record<Kind, string> = {
        ip: x.value.includes(':') ? 'IPv6' : 'IPv4',
        domain: 'Domain',
        url: 'URL',
        md5: 'MD5',
        sha1: 'SHA-1',
        sha256: 'SHA-256',
        cve: 'CVE',
      };
      const copy = h(
        'button',
        {
          type: 'button',
          class: 'mini',
          on: {
            click: () =>
              void navigator.clipboard?.writeText(defang(x.value)).then(() => (copy.textContent = t('i_copied'))),
          },
        },
        t('i_copy'),
      );
      const cc = recs.find((r) => r[4])?.[4];
      fill(
        box,
        h(
          'div',
          { class: 'res' },
          h('p', { class: 'val' }, defang(x.kind === 'url' ? `http://${x.value}` : x.value)),
          recs.length
            ? [
                h(
                  'p',
                  { class: `verdict ${conf >= 50 ? 'bad' : 'claimed'}` },
                  conf < 50 ? t('i_low') : srcs > 1 ? t('i_hit', { n: srcs }) : t('i_strong'),
                ),
                srcs < 2 ? h('p', null, t('i_one')) : null,
              ]
            : [h('p', { class: 'verdict' }, t('i_none')), h('p', null, t('i_none_s'))],
          dom ? h('p', { class: 'note' }, t('i_domain')) : null,
          recs.length
            ? facts([
                [t('i_kind'), NAME[x.kind]],
                [t('i_rep'), meter(conf)],
                [t('source'), num(srcs)],
                [t('f_country'), cc && place(cc)],
                [t('x_op'), net],
                [
                  t('i_seen_all'),
                  seen(2).length + seen(3).length > 0 &&
                    [seen(2)[0] && day(seen(2)[0]), seen(3).at(-1) && day(seen(3).at(-1)!)].filter(Boolean).join(' – '),
                ],
                [t('i_rel'), ties.length > 0 && h('p', { class: 'chips' }, ties.slice(0, 24))],
              ])
            : null,
          recs.length
            ? h(
                'div',
                { class: 'scroll' },
                h(
                  'table',
                  { class: 'tb' },
                  h(
                    'thead',
                    null,
                    h(
                      'tr',
                      null,
                      [t('source'), t('i_what'), t('i_first'), t('i_last')].map((n) => h('th', { scope: 'col' }, n)),
                    ),
                  ),
                  h(
                    'tbody',
                    null,
                    recs.map((r) =>
                      h(
                        'tr',
                        null,
                        h('td', null, SOURCE[r[0]] ?? r[0]),
                        h('td', { class: 'cut' }, say(r, K)),
                        h('td', null, full(r[2]) ? day(full(r[2])!) : '–'),
                        h('td', null, full(r[3]) ? when(full(r[3])!) : '–'),
                      ),
                    ),
                  ),
                ),
              )
            : null,
          users && soft ? h('p', { class: 'note' }, t('i_uses', { s: soft[1], n: users })) : null,
          h('p', { class: 'btns' }, copy, h('span', { class: 'note' }, t('i_never'))),
          recs.length ? h('p', { class: 'note' }, t('i_block')) : null,
        ),
      );
    } catch {
      if (me === turn) fill(box, h('div', { class: 'res' }, t('failed')));
    }
  }
  // ── several at once ──
  interface Hit {
    raw: string;
    v: string;
    kind: Kind | '';
    conf: number;
    recs: Rec[];
    flaw?: Vuln;
  }
  const lot = h('div', { role: 'status' }),
    area = h('textarea', { spellcheck: 'false', autocomplete: 'off', maxlength: 60000, 'aria-label': t('i_many') });
  const verdict = (x: Hit) =>
    !x.kind
      ? t('i_v_bad')
      : x.flaw
        ? t(x.flaw.k ? 'v_kev' : 'v_new')
        : !x.recs.length
          ? t('i_v_no')
          : x.conf >= 50
            ? t('i_v_known')
            : t('i_v_weak');
  async function askAll() {
    const l = [...new Set(area.value.split(/[\s,;]+/).filter(Boolean))].slice(0, 200);
    if (!l.length) return lot.replaceChildren();
    lot.replaceChildren(h('p', { class: 'note' }, t('loading')));
    try {
      const cves = l.some((x) => indicator(x)?.kind === 'cve')
        ? new Map((await load<{ vulns: Vuln[] }>('vulns.json')).vulns.map((v) => [v.c, v]))
        : null;
      const got: Hit[] = await Promise.all(
        l.map(async (raw) => {
          const x = indicator(raw);
          if (!x) return { raw, v: raw, kind: '' as const, conf: 0, recs: [] };
          if (x.kind === 'cve') return { raw, v: x.value, kind: x.kind, conf: 0, recs: [], flaw: cves?.get(x.value) };
          const recs = await find(x.value);
          return {
            raw,
            v: x.value,
            kind: x.kind,
            recs,
            conf: recs.length
              ? confidence(
                  recs.map((r) => ({ src: r[0], n: r[0] === 'ipsum' ? Number(r[1]) : undefined, last: full(r[3]) })),
                  x.kind,
                )
              : 0,
          };
        }),
      );
      const names = (x: Hit) => [...new Set(x.recs.map((r) => SOURCE[r[0]] ?? r[0]))],
        last = (x: Hit) =>
          x.recs
            .map((r) => full(r[3]))
            .filter((y) => !!y)
            .sort()
            .at(-1) ?? null,
        first = (x: Hit) =>
          x.recs
            .map((r) => full(r[2]))
            .filter((y) => !!y)
            .sort()[0] ?? null;
      const list = grow<Hit>(
        (x) =>
          h(
            'tr',
            { class: x.conf >= 50 || x.flaw?.k ? 'act' : '' },
            h(
              'td',
              { class: 'cut' },
              x.kind
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'k mono',
                      on: {
                        click: () => {
                          go(x.v);
                          scrollTo({ top: 0 });
                        },
                      },
                    },
                    defang(x.v),
                  )
                : h('span', { class: 'mono' }, x.raw.slice(0, 80)),
            ),
            h('td', null, x.kind ? x.kind.toUpperCase() : '–'),
            h('td', null, verdict(x)),
            h('td', { class: 'cut' }, names(x).join(', ') || '–'),
            h('td', { class: 'r' }, x.recs.length ? meter(x.conf) : '–'),
            h('td', { class: 'r' }, last(x) ? day(last(x)!) : '–'),
          ),
        table([[t('ca_iocs')], [t('i_kind')], [t('i_rep')], [t('source')], [t('f_conf'), 'r'], [t('i_last'), 'r']]),
      );
      list.show(got.toSorted((a, b) => b.conf - a.conf || Number(!!b.flaw) - Number(!!a.flaw)));
      lot.replaceChildren(
        h(
          'p',
          { class: 'count' },
          t('i_many_r', {
            n: num(got.filter((x) => x.kind).length),
            h: num(got.filter((x) => x.recs.length || x.flaw).length),
            b: num(got.filter((x) => !x.kind).length),
          }),
        ),
        saver(
          'indicators',
          () => ({
            head: ['indicator', 'kind', 'result', 'confidence', 'sources', 'first_seen', 'last_seen', 'country'],
            rows: got.map((x): Cell[] => [
              x.v,
              x.kind,
              verdict(x),
              x.recs.length ? x.conf : null,
              names(x).join(' | '),
              first(x),
              last(x),
              x.recs.find((r) => r[4])?.[4],
            ]),
            // One weak source is not enough to call an address malicious in a file that machines will read.
            stix: async () =>
              bundle([
                ...(await indicators(
                  got
                    .filter((x) => x.conf >= 50)
                    .map((x) => ({
                      v: x.v,
                      from: first(x) ?? last(x) ?? S.at,
                      why: `Reported by ${names(x).join(', ')}`,
                      src: names(x)[0],
                      conf: x.conf,
                    })),
                )),
                ...(await Promise.all(got.filter((x) => x.flaw).map((x) => flaw(x.flaw!)))),
              ]),
          }),
          true,
        ),
        list.el,
        h('p', { class: 'note' }, t('i_block')),
      );
    } catch {
      lot.replaceChildren(h('p', { class: 'note' }, t('failed')));
    }
  }
  const many = h(
    'details',
    { class: 'many' },
    h('summary', null, t('i_many')),
    h('p', { class: 'note' }, t('i_many_s')),
    area,
    h('button', { type: 'button', class: 'btn', on: { click: () => void askAll() } }, t('i_many_go')),
    lot,
  );
  // The query sits after the #, which browsers never send to a server.
  const go = (v: string) => {
    input.value = v;
    history.replaceState(null, '', v ? `#${encodeURIComponent(v)}` : location.pathname);
    void ask(v);
  };
  const sample = [I.top[0]?.v, I.c2.find((c) => c.k === 'domain')?.v, I.c2.find((c) => c.k === 'ip')?.v].filter(
    Boolean,
  ) as string[];
  const c2 = grow<Infra['c2'][number]>(
    (c) =>
      h(
        'tr',
        null,
        h(
          'td',
          { class: 'cut' },
          h(
            'button',
            {
              type: 'button',
              class: 'k mono',
              on: {
                click: () => {
                  go(c.v);
                  scrollTo({ top: 0 });
                },
              },
            },
            defang(c.v),
          ),
        ),
        h('td', null, c.tool),
        h('td', null, c.port ?? '–'),
        h('td', null, c.cc ? place(c.cc) : '–'),
      ),
    table([[t('i_kind')], [t('i_what')], ['Port'], [t('f_country')]]),
    15,
  );
  const top = grow<Infra['top'][number]>(
    (c) =>
      h(
        'tr',
        null,
        h(
          'td',
          null,
          h(
            'button',
            {
              type: 'button',
              class: 'k mono',
              on: {
                click: () => {
                  go(c.v);
                  scrollTo({ top: 0 });
                },
              },
            },
            defang(c.v),
          ),
        ),
        h('td', { class: 'cut' }, t('i_reports', { n: num(c.n), m: num(c.t) })),
        h('td', null, c.cc ? place(c.cc) : '–'),
      ),
    table([['IP'], [t('i_what')], [t('f_country')]]),
    15,
  );
  c2.show(I.c2);
  top.show(I.top);
  app.replaceChildren(
    h(
      'form',
      {
        class: 'ask',
        role: 'search',
        on: {
          submit: (e: Event) => {
            e.preventDefault();
            go(input.value.trim());
          },
        },
      },
      input,
      h('button', { type: 'submit' }, t('i_go')),
    ),
    h(
      'p',
      { class: 'try' },
      t('i_try'),
      sample.map((v) => h('button', { type: 'button', class: 'mini mono', on: { click: () => go(v) } }, defang(v))),
    ),
    box,
    many,
    h(
      'div',
      { class: 'grid2' },
      h('section', null, h('h2', null, t('i_c2')), h('p', { class: 'note sec' }, t('i_c2_s')), c2.el),
      h(
        'section',
        null,
        h('h2', null, t('i_top')),
        h('p', { class: 'note sec' }, t('i_top_s')),
        top.el,
        h('p', { class: 'more sec' }, h('a', { class: 'btn', href: path(lang, 'ips') }, t('ips'))),
      ),
    ),
  );
  lit = vault(S.shards ?? []);
  const from = () => {
    try {
      const v = decodeURIComponent(location.hash.slice(1));
      if (v) {
        input.value = v;
        void ask(v);
      }
    } catch {}
  };
  addEventListener('hashchange', from);
  from();
  if (!location.hash) input.focus({ preventScroll: true });
}
