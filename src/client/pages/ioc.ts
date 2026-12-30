import { path } from '../../i18n';
import { indicator, type Kind } from '../../../pipeline/indicator.mjs';
import { confidence } from '../../../pipeline/score.mjs';
import { load, type Infra, type Knowledge, type Summary, type Vuln } from '../lib/data';
import { $, fill, h, out } from '../lib/dom';
import { facts, meter } from '../lib/events';
import { ago, day, defang, lang, num, pct, place, SOURCE, t, when } from '../lib/fmt';
import { vault } from '../scenes';
import { grow, table } from '../lib/table';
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
    return p ? out(p.url, `${t('i_camp')} · ${p.title}`) : tag;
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
        ),
      );
    } catch {
      if (me === turn) fill(box, h('div', { class: 'res' }, t('failed')));
    }
  }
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
