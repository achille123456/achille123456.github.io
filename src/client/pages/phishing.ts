/**
 * Reported phishing domains: is this one listed, and which ones imitate a name to protect.
 * The whole list comes to the browser once, so that what is looked for is never sent to anyone. No reported site is ever opened.
 */
import { path } from '../../i18n';
import { alike, BRANDS, own, plain, type Why } from '../../../pipeline/lures.mjs';
import { bars, columns, figure } from '../lib/charts';
import { load, type News } from '../lib/data';
import { $, fill, h } from '../lib/dom';
import { facts } from '../lib/events';
import { ago, day, defang, HUE, lang, num, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { grow, hero, table } from '../lib/table';
import { words } from '../lib/words';
import { article, show } from './news';

const w = words({
  k1: ['Phishing domains reported and active', 'Domaines de phishing signalés et actifs'],
  k1s: ['read {t}', 'lus {t}'],
  k2: ['Added since {d}', 'Ajoutés depuis le {d}'],
  k3: ['Brands imitated, out of {n} watched', 'Marques imitées, sur {n} surveillées'],
  k4: ['Placed on free hosting', 'Placés sur un hébergement gratuit'],
  k4s: ['the first fifteen services', 'les quinze premiers services'],
  soon: ['first day of measure', 'premier jour de mesure'],
  chk: ['Is this address reported?', 'Cette adresse est-elle signalée ?'],
  chk_s: [
    'Paste a domain or a full address. It is compared here, in your browser, and is never sent nor opened. The list weighs about 4 MB: it is only fetched when you press the button.',
    'Collez un domaine ou une adresse complète. La comparaison se fait ici, dans votre navigateur : rien n’est envoyé ni ouvert. La liste pèse environ 4 Mo : elle n’est téléchargée qu’à la demande.',
  ],
  addr: ['Domain or address', 'Domaine ou adresse'],
  check: ['Check', 'Vérifier'],
  bad: ['Reported as phishing', 'Signalé comme phishing'],
  par: ['A parent domain is reported as phishing', 'Un domaine parent est signalé comme phishing'],
  sub: [
    'Not reported itself, but {n} addresses under it are',
    'Pas signalé lui-même, mais {n} adresses placées dessous le sont',
  ],
  ok: ['Not in the list', 'Absent de la liste'],
  ok_s: [
    'This does not mean the address is safe: a new trap takes hours to be reported. Never type a password on a page reached from a message.',
    'Cela ne veut pas dire que l’adresse est sûre : un nouveau piège met des heures à être signalé. Ne tapez jamais un mot de passe sur une page ouverte depuis un message.',
  ],
  bad_s: [
    'Do not open it. If you typed a password there, change it from the real site and turn on two-step sign-in.',
    'Ne l’ouvrez pas. Si vous y avez tapé un mot de passe, changez-le depuis le vrai site et activez la double authentification.',
  ],
  one: [
    'One list says so; a list can be wrong or late.',
    'Une seule liste l’affirme ; une liste peut se tromper ou être en retard.',
  ],
  like: ['It looks like', 'Il ressemble à'],
  not: ['This is not a domain or an address.', 'Ce n’est ni un domaine ni une adresse.'],
  off: ['This is an official domain of {b}.', 'C’est un domaine officiel de {b}.'],
  prot: ['Who imitates your brand?', 'Qui imite votre marque ?'],
  prot_s: [
    'Type the name of your company, bank or product: every reported domain that contains it, or that imitates it by a letter, comes out.',
    'Tapez le nom de votre entreprise, de votre banque ou d’un produit : tous les domaines signalés qui le contiennent, ou l’imitent à une lettre près, ressortent.',
  ],
  name: ['Name to protect', 'Nom à protéger'],
  mine: ['Your own domains, left out (optional)', 'Vos propres domaines, à écarter (facultatif)'],
  look: ['Search', 'Chercher'],
  short: ['At least three letters.', 'Au moins trois lettres.'],
  none: [
    'No reported domain imitates “{n}”. It is good news, not a guarantee.',
    'Aucun domaine signalé n’imite « {n} ». C’est une bonne nouvelle, pas une garantie.',
  ],
  found: ['{n} reported domains look like “{q}”', '{n} domaines signalés ressemblent à « {q} »'],
  same: [
    'A name can also be an ordinary word: read the list before acting.',
    'Un nom peut aussi être un mot courant : lisez la liste avant d’agir.',
  ],
  dom: ['Domain, disarmed', 'Domaine, désarmé'],
  how: ['Resemblance', 'Ressemblance'],
  word: ['Name alone', 'Nom seul'],
  inside: ['Name inside a longer word', 'Nom dans un mot plus long'],
  eyes: ['Digits or letters that fool the eye', 'Chiffres ou lettres qui trompent l’œil'],
  near: ['One letter apart', 'À une lettre près'],
  act: [
    'To have one taken down: write to the abuse address of its registrar and of its host, with a screenshot; browsers also accept reports through Google Safe Browsing and Microsoft.',
    'Pour en faire retirer un : écrivez à l’adresse « abuse » de son bureau d’enregistrement et de son hébergeur, capture à l’appui ; les navigateurs acceptent aussi les signalements auprès de Google Safe Browsing et de Microsoft.',
  ],
  br: ['Most imitated brands', 'Marques les plus imitées'],
  br_s: [
    'Reported domains that carry the name; choose one to see them',
    'Domaines signalés portant le nom ; choisissez-en une pour les voir',
  ],
  sec: ['By sector', 'Par secteur'],
  sec_s: ['Sum of the brands watched', 'Somme des marques surveillées'],
  tld: ['Endings', 'Extensions'],
  host: ['Free hosting used', 'Hébergements gratuits utilisés'],
  bait: ['Words used as bait', 'Mots servant d’appât'],
  doms: ['Domains', 'Domaines'],
  add: ['New at each reading', 'Nouveaux à chaque lecture'],
  wait: ['Fetching the list…', 'Téléchargement de la liste…'],
  fail: [
    'The list could not be read. Try again in a moment.',
    'La liste n’a pas pu être lue. Réessayez dans un instant.',
  ],
  news: ['Current campaigns', 'Campagnes en cours'],
  tech: ['Technique T1566 at MITRE: groups and detections', 'Technique T1566 chez MITRE : groupes et détections'],
  s_tech: ['Technology', 'Technologie'],
  s_social: ['Social networks', 'Réseaux sociaux'],
  s_shop: ['Shopping', 'Commerce'],
  s_bank: ['Banks', 'Banques'],
  s_pay: ['Payment', 'Paiement'],
  s_crypto: ['Cryptocurrency', 'Cryptomonnaie'],
  s_telecom: ['Telecoms', 'Télécoms'],
  s_post: ['Parcels and mail', 'Colis et courrier'],
  s_gov: ['Government', 'Administrations'],
  s_media: ['Entertainment', 'Divertissement'],
  s_games: ['Games', 'Jeux'],
  s_travel: ['Travel', 'Voyage'],
  s_other: ['Other', 'Autres'],
});
interface Lures {
  at: string;
  read: string;
  since: string;
  total: number;
  /** Each new domain, and the reading that brought it. */
  added: [string, string][];
  brands: [string, string, number, string[]][];
  tld: [string, number][];
  host: [string, number][];
  bait: [string, number][];
}
const sectorName = (s: string) => {
  const k = `s_${s}` as Parameters<typeof w>[0];
  try {
    return w(k);
  } catch {
    return w('s_other');
  }
};
/** The name of the host, from anything a reader may paste, armed or not. */
export function hostOf(x: string) {
  const s = x
    .trim()
    .replace(/^h(xx|tt)p/i, 'http')
    .replace(/\[\.\]|\(\.\)/g, '.');
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `http://${s}`),
      d = u.hostname.toLowerCase().replace(/\.$/, '');
    return /^[a-z\d_-]+(\.[a-z\d_-]+)+$/.test(d) && !/^[\d.]+$/.test(d) ? d : null;
  } catch {
    return null;
  }
}
let whole: Promise<{ list: string[]; set: Set<string> }> | null = null;
const all = () =>
  (whole ??= load<{ list: string }>('phish.json', { max: 25e6, ms: 60e3 }).then((d) => {
    const list = d.list.split('\n').filter(Boolean);
    return { list, set: new Set(list) };
  }));
export default async function (app: HTMLElement) {
  const [L, N] = await Promise.all([
    load<Lures>('lures.json'),
    load<{ items: News[] }>('news.json').catch(() => ({ items: [] as News[] })),
  ]);
  $('#stamp')!.textContent = t('updated', { t: ago(L.read) });
  const brands = L.brands.filter((b) => b[2] > 0),
    added = L.added.length,
    ask = (o: {
      label: string;
      go: string;
      more?: string;
      run: (a: string, b: string, say: (...k: (Node | string)[]) => void) => Promise<void>;
    }) => {
      const a = h('input', {
          type: 'text',
          autocomplete: 'off',
          autocapitalize: 'none',
          spellcheck: 'false',
          maxlength: 400,
          required: true,
        }),
        b = o.more
          ? h('input', {
              type: 'text',
              autocomplete: 'off',
              autocapitalize: 'none',
              spellcheck: 'false',
              maxlength: 400,
            })
          : null,
        out = h('div', { class: 'answer', role: 'status' }),
        btn = h('button', { type: 'submit', class: 'cta' }, o.go),
        el = h(
          'form',
          {
            class: 'ask',
            on: {
              submit: async (e: Event) => {
                e.preventDefault();
                btn.disabled = true;
                fill(out, h('p', { class: 'wait' }, w('wait')));
                try {
                  await o.run(a.value, b?.value ?? '', (...k) => fill(out, ...k));
                } catch {
                  whole = null;
                  fill(out, h('p', { class: 'verdict warn' }, w('fail')));
                }
                btn.disabled = false;
              },
            },
          },
          h('label', null, o.label, a),
          b && h('label', null, o.more, b),
          btn,
        );
      return { el, out, a, send: () => el.requestSubmit() };
    };
  const check = ask({
    label: w('addr'),
    go: w('check'),
    run: async (x, _b, say) => {
      const d = hostOf(x);
      if (!d) return say(h('p', { class: 'verdict warn' }, w('not')));
      const home = BRANDS.find(([, , , mine]) => own(d, mine)),
        { list, set } = await all(),
        up = d
          .split('.')
          .map((_, i, p) => p.slice(i).join('.'))
          .slice(1, -1)
          .find((p) => set.has(p)),
        under = set.has(d) || up ? 0 : list.reduce((n, y) => n + (y.endsWith(`.${d}`) ? 1 : 0), 0),
        like = home ? [] : BRANDS.filter(([, , names]) => names.some((n) => alike(d, n))).map((b) => b[0]);
      const bad = set.has(d) || !!up;
      say(
        h(
          'p',
          { class: `verdict ${bad ? 'bad' : under ? 'warn' : 'ok'}` },
          set.has(d) ? w('bad') : up ? w('par') : under ? w('sub', { n: num(under) }) : w('ok'),
        ),
        facts([
          [w('dom'), h('code', null, defang(up ?? d))],
          [w('like'), like.length ? like.join(' · ') : null],
        ]),
        home ? h('p', null, w('off', { b: home[0] })) : '',
        h('p', { class: 'note' }, bad ? w('one') : ''),
        h('p', null, w(bad ? 'bad_s' : 'ok_s')),
      );
    },
  });
  type Hit = [string, Why];
  const guard = ask({
    label: w('name'),
    more: w('mine'),
    go: w('look'),
    run: async (x, mine, say) => {
      const q = plain(x);
      if (q.length < 3) return say(h('p', { class: 'verdict warn' }, w('short')));
      const { list } = await all(),
        skip = mine
          .split(/[\s,;]+/)
          .map(hostOf)
          .filter((d) => !!d) as string[],
        order: Why[] = ['word', 'eyes', 'near', 'inside'],
        hits: Hit[] = [];
      for (const d of list) {
        const y = alike(d, q);
        if (y && !own(d, skip)) hits.push([d, y]);
      }
      hits.sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]) || (a[0] < b[0] ? -1 : 1));
      if (!hits.length) return say(h('p', { class: 'verdict ok' }, w('none', { n: x.trim() })));
      const rows = grow<Hit>(
        ([d, y]) => h('tr', null, h('td', { class: 'cut mono' }, defang(d)), h('td', { 'data-h': w('how') }, w(y))),
        table([[w('dom')], [w('how')]]),
        25,
      );
      rows.show(hits);
      say(
        h('h3', null, w('found', { n: num(hits.length), q: x.trim() })),
        h('p', { class: 'note' }, w('same')),
        saver(`look-alikes-${q}`, () => ({
          head: ['domain', 'resemblance'],
          rows: hits.map(([d, y]) => [defang(d), y]),
        })),
        rows.el,
        h('p', { class: 'note' }, w('act')),
      );
    },
  });
  const choose = (name: string) => {
      const b = BRANDS.find((x) => x[0] === name);
      if (!b) return;
      guard.a.value = b[2][0];
      guard.send();
      guard.el.scrollIntoView({ block: 'center' });
    },
    sectors = new Map<string, number>();
  for (const [, s, n] of brands) sectors.set(s, (sectors.get(s) ?? 0) + n);
  const plainBars = (title: string, l: [string, number][], sub = w('k1')) =>
      figure(
        title,
        sub,
        bars({ rows: l.slice(0, 12).map(([name, v]) => ({ name, v })), color: HUE.phish, val: num }),
        () => ({ head: [title, w('doms')], rows: l }),
      ),
    by = [...sectors].map(([s, n]) => [sectorName(s), n] as [string, number]).sort((a, b) => b[1] - a[1]),
    news = N.items.filter((n) => !n.off && n.cat.includes('phishing')).slice(0, 12),
    hours = [...L.added.reduce((m, [, at]) => m.set(at, (m.get(at) ?? 0) + 1), new Map<string, number>())]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(-72);
  app.replaceChildren(
    hero(
      ['phish', num(L.total), w('k1'), w('k1s', { t: ago(L.read) })],
      ['phish', added ? num(added) : '–', w('k2', { d: day(L.since) }), added ? null : w('soon')],
      ['apt', num(brands.length), w('k3', { n: num(BRANDS.length) })],
      ['kev', num(L.host.reduce((n, [, x]) => n + x, 0)), w('k4'), w('k4s')],
    ),
    h(
      'div',
      { class: 'grid2 sec asks' },
      h(
        'section',
        { class: 'fig' },
        h('h2', null, w('chk')),
        h('p', { class: 'note' }, w('chk_s')),
        check.el,
        check.out,
      ),
      h(
        'section',
        { class: 'fig' },
        h('h2', null, w('prot')),
        h('p', { class: 'note' }, w('prot_s')),
        guard.el,
        guard.out,
      ),
    ),
    h(
      'div',
      { class: 'grid2 sec' },
      figure(
        w('br'),
        w('br_s'),
        bars({
          rows: brands.slice(0, 15).map(([name, , v]) => ({ name, v, key: name })),
          color: HUE.phish,
          val: num,
          pick: choose,
        }),
        () => ({
          head: [w('br'), w('doms')],
          rows: brands.map(([a, , n]) => [a, n] as [string, number]),
        }),
      ),
      plainBars(w('sec'), by, w('sec_s')),
      plainBars(w('host'), L.host),
      plainBars(
        w('tld'),
        L.tld.map(([x, n]) => [`.${x}`, n]),
      ),
      plainBars(w('bait'), L.bait),
      ...(hours.length > 2
        ? [
            figure(
              w('add'),
              w('k2', { d: day(L.since) }),
              columns({
                label: w('add'),
                color: HUE.phish,
                x: hours.map((x) => x[0]),
                y: hours.map((x) => x[1]),
                name: (i) => day(hours[i][0]),
                tick: () => null,
                val: num,
              }),
              () => ({ head: [t('r_date'), w('doms')], rows: hours }),
            ),
          ]
        : []),
    ),
    ...(news.length
      ? [
          h('h2', { class: 'sec' }, w('news')),
          h(
            'ul',
            { class: 'arts' },
            news.map((n) => article(n, show)),
          ),
        ]
      : []),
    h('p', { class: 'go' }, h('a', { href: `${path(lang, 'matrix')}#T1566` }, w('tech'))),
  );
  const q = new URLSearchParams(location.search),
    name = q.get('marque') ?? q.get('brand');
  if (name) ((guard.a.value = name.slice(0, 80)), guard.send());
}
