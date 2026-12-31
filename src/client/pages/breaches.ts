/** Verified breaches: which services lost data, when, how many accounts and what kind. Never whose, and never the data. */
import { path } from '../../i18n';
import { bars, columns, figure } from '../lib/charts';
import { load, moment, watch, type Breach, type Breaches } from '../lib/data';
import { h, out, $ } from '../lib/dom';
import { dialog, facts } from '../lib/events';
import { exposed } from '../lib/exposed';
import { ago, colon, day, HUE, lang, month, num, place, placeUrl, short, t } from '../lib/fmt';
import { saver } from '../lib/save';
import { filters, fold, grow, hero, table } from '../lib/table';
import { words } from '../lib/words';

const w = words({
  k1: ['Added over 30 days', 'Ajoutées en 30 jours'],
  k2: ['Added over 12 months', 'Ajoutées en 12 mois'],
  k3: ['Accounts exposed, 12 months', 'Comptes exposés, 12 mois'],
  k3s: ['a person can appear several times', 'une personne peut y figurer plusieurs fois'],
  k4: ['In the catalogue', 'Dans le catalogue'],
  k4s: ['oldest: {y}', 'la plus ancienne : {y}'],
  what: [
    'These breaches were examined by the team of Have I Been Pwned. They are kept apart from the claims of criminals, which nobody has checked. A service on this list is a victim.',
    'Ces fuites ont été examinées par l’équipe de Have I Been Pwned. Elles restent à part des revendications de criminels, que personne n’a vérifiées. Un service de cette liste est une victime.',
  ],
  mine: ['Is my address in one of them?', 'Mon adresse est-elle dans l’une d’elles ?'],
  mine_s: [
    'Ask Have I Been Pwned itself: this site neither asks for your address nor sees it. If it is there, change the password of that service, and everywhere you used the same one, then turn on two-step sign-in.',
    'Demandez-le à Have I Been Pwned : ce site ne vous demande pas votre adresse et ne la voit pas. Si elle y est, changez le mot de passe de ce service, et partout où vous utilisiez le même, puis activez la double authentification.',
  ],
  mine_a: ['Check on Have I Been Pwned', 'Vérifier sur Have I Been Pwned'],
  time: ['Breaches added, month by month', 'Fuites ajoutées, mois par mois'],
  time_s: [
    'Month when they entered the catalogue. The theft itself is often months older.',
    'Mois d’entrée dans le catalogue. Le vol lui-même date souvent de plusieurs mois avant.',
  ],
  kinds: ['What gets out most often', 'Ce qui fuit le plus souvent'],
  kinds_s: [
    'Kinds of data in the breaches added over 12 months. One breach counts once for each kind.',
    'Types de données des fuites ajoutées en 12 mois. Une fuite compte une fois pour chaque type.',
  ],
  list: ['The breaches', 'Les fuites'],
  find: ['Service or website', 'Service ou site'],
  kind: ['Data exposed', 'Données exposées'],
  since: ['Added', 'Ajoutée'],
  p30: ['Last 30 days', '30 derniers jours'],
  p365: ['Last 12 months', '12 derniers mois'],
  pall: ['All years', 'Toutes les années'],
  who: ['Service', 'Service'],
  acc: ['Accounts', 'Comptes'],
  date: ['Date of the breach', 'Date de la fuite'],
  of: ['Breach', 'Fuite'],
  nd: ['unknown', 'inconnue'],
  seen: ['Added to the catalogue', 'Ajoutée au catalogue'],
  site: ['Website', 'Site'],
  sure: ['Examination', 'Examen'],
  yes: ['Verified', 'Vérifiée'],
  no: ['Likely, not established', 'Probable, non établie'],
  log: ['Infected computers', 'Ordinateurs infectés'],
  log_s: [
    'Gathered by malware on the computers of victims: many services at once, none of which was broken into. Left out of the figures.',
    'Ramassé par des malwares sur les ordinateurs des victimes : beaucoup de services à la fois, dont aucun n’a été piraté. Hors des chiffres.',
  ],
  full: ['The whole notice', 'La notice complète'],
  lim: ['How to read this list', 'Comment lire cette liste'],
  lim_s: [
    'It is far from complete: most breaches are never made public. {n} entries are left out: invented or withdrawn breaches, mere mailing lists, and services whose name alone would expose their members.',
    'Elle est loin d’être complète : la plupart des fuites ne sont jamais rendues publiques. {n} entrées sont laissées de côté : fuites inventées ou retirées, simples listes d’envoi, et services dont le nom seul exposerait les membres.',
  ],
  claims: ['Leaks claimed by criminals', 'Fuites revendiquées par des criminels'],
  by: ['Source: Have I Been Pwned, licence CC BY 4.0', 'Source : Have I Been Pwned, licence CC BY 4.0'],
});
const HIBP = 'https://haveibeenpwned.com/';

export default async function (app: HTMLElement) {
  let D = await load<Breaches>('breaches.json');
  const stamp = () => ($('#stamp')!.textContent = t('updated', { t: ago(D.at) })),
    kinds = (r: Breach) => r[7].map((i) => D.kinds[i]),
    ago_ = (n: number) => new Date(moment() - n * 864e5).toISOString();
  const open = (r: Breach) =>
    dialog(
      r[1],
      h(
        'p',
        { class: 'tags' },
        h('span', { class: `st ${r[8] ? 'confirmed' : ''}` }, r[8] ? w('yes') : w('no')),
        r[9] ? h('span', { class: 'st' }, w('log')) : null,
      ),
      r[9] ? h('p', { class: 'note' }, w('log_s')) : null,
      facts([
        [w('site'), r[2]],
        [t('f_country'), r[3] ? h('a', { href: placeUrl(r[3]) }, place(r[3])) : t('k_none')],
        [w('acc'), num(r[6])],
        [w('date'), r[4] ? day(r[4]) : w('nd')],
        [w('seen'), day(r[5])],
        [w('kind'), kinds(r).map(exposed).join(', ')],
      ]),
      h('p', { class: 'go' }, out(`${HIBP}Breach/${encodeURIComponent(r[0])}`, w('full'))),
      h('p', { class: 'note' }, w('by')),
    );
  const list = grow<Breach>(
    (r) =>
      h(
        'tr',
        null,
        h('td', { class: 'cut' }, h('button', { type: 'button', class: 'k', on: { click: () => open(r) } }, r[1])),
        h('td', { class: 'cut' }, kinds(r).slice(0, 4).map(exposed).join(', '), r[7].length > 4 ? '…' : ''),
        h('td', { class: 'r', 'data-h': `${w('acc')}${colon}` }, short(r[6])),
        h('td', { class: 'r', 'data-h': `${w('of')}${colon}` }, r[4] ? day(r[4]) : w('nd')),
        h('td', { class: 'r', 'data-h': `${w('since')}${colon}` }, day(r[5])),
        h('td', { class: 'r' }, r[9] ? w('log') : r[8] ? w('yes') : w('no')),
      ),
    table([[w('who')], [w('kind')], [w('acc'), 'r'], [w('date'), 'r'], [w('since'), 'r'], [w('sure'), 'r']]),
    40,
  );
  const f = filters(
    [
      { id: 'q', label: w('find'), wide: true },
      {
        id: 'k',
        label: w('kind'),
        options: [
          ['', t('all')],
          ...D.kinds.map((k) => [k, exposed(k)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], lang)),
        ],
      },
      {
        id: 'p',
        label: w('since'),
        options: [
          ['', w('pall')],
          ['30', w('p30')],
          ['365', w('p365')],
        ],
      },
    ],
    draw,
  );
  let shown: Breach[] = [];
  function draw(v = f.read()) {
    const q = fold(v.q),
      k = v.k ? D.kinds.indexOf(v.k) : -1,
      from = v.p ? ago_(Number(v.p)) : '';
    shown = D.rows.filter(
      (r) => (!v.k || r[7].includes(k)) && r[5] > from && (!q || fold(`${r[1]} ${r[2] ?? ''}`).includes(q)),
    );
    f.count(shown.length, D.rows.length);
    list.show(shown);
  }
  const top = h('div');
  function figures() {
    const now = new Date(moment()),
      months = Array.from({ length: 24 }, (_, i) =>
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23 + i, 1)).toISOString().slice(0, 7),
      ),
      per = new Map(months.map((m) => [m, 0]));
    for (const r of D.rows) {
      const m = r[5].slice(0, 7);
      if (r[8] && !r[9] && per.has(m)) per.set(m, per.get(m)! + 1);
    }
    const first = D.rows.reduce((a, r) => (r[4] && r[4] < a ? r[4] : a), D.at).slice(0, 4);
    top.replaceChildren(
      hero(
        ['press', num(D.n30), w('k1')],
        ['press', num(D.n365), w('k2')],
        ['ransom', short(D.a365), w('k3'), w('k3s')],
        ['apt', num(D.all), w('k4'), w('k4s', { y: first })],
      ),
      h('p', { class: 'note' }, w('what')),
      h(
        'div',
        { class: 'grid2 sec' },
        figure(
          w('time'),
          w('time_s'),
          columns({
            label: w('k2'),
            color: HUE.incident,
            x: months,
            y: months.map((m) => per.get(m)!),
            name: (i) => month(months[i], true),
            tick: (i) => (i % 4 ? null : month(months[i])),
            val: num,
          }),
          () => ({
            head: [t('r_date'), w('list')],
            rows: months.toReversed().map((m) => [month(m, true), per.get(m)!]),
          }),
        ),
        figure(
          w('kinds'),
          w('kinds_s'),
          bars({
            rows: D.top.slice(0, 10).map(([k, v]) => ({ name: exposed(k), v, key: k })),
            color: HUE.incident,
            val: num,
            pick: (k) => {
              f.set('k', k);
              f.el.scrollIntoView();
            },
          }),
          () => ({ head: [w('kind'), w('list')], rows: D.top.map(([k, n]) => [exposed(k), n]) }),
        ),
      ),
    );
  }
  app.replaceChildren(
    top,
    h('h2', { class: 'sec' }, w('mine')),
    h('p', { class: 'note' }, w('mine_s')),
    h('p', { class: 'go' }, out(HIBP, w('mine_a'))),
    h('h2', { class: 'sec' }, w('list')),
    f.el,
    saver('verified-breaches', () => ({
      head: 'service,website,country,date_of_breach,added,accounts,data,verified,from_infected_computers,source'.split(
        ',',
      ),
      rows: shown.map((r) => [
        r[1],
        r[2],
        r[3],
        r[4],
        r[5],
        r[6],
        kinds(r).join('; '),
        r[8] ? 'yes' : 'no',
        r[9] ? 'yes' : 'no',
        `Have I Been Pwned (CC BY 4.0) ${HIBP}Breach/${r[0]}`,
      ]),
    })),
    list.el,
    h('p', { class: 'note' }, w('by')),
    h('h2', { class: 'sec' }, w('lim')),
    h('p', { class: 'note' }, w('lim_s', { n: num(D.apart) })),
    h('p', { class: 'chips' }, h('a', { href: path(lang, 'leaks') }, w('claims'))),
  );
  stamp();
  figures();
  draw();
  watch<Breaches>('breaches.json', (x) => {
    D = x;
    stamp();
    figures();
    draw();
  });
}
