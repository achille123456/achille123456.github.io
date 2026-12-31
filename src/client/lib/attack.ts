/** What a sheet adds to an event: kinds of attack, what it did, how the story unfolded, and what to do about it. */
import { path } from '../../i18n';
import { load, type AttackKind, type Ev } from './data';
import { h, out } from './dom';
import { lang, SOURCE, t, when } from './fmt';
import { words } from './words';

export const KINDS: AttackKind[] = [
  'ransomware',
  'leak',
  'spying',
  'phishing',
  'bec',
  'credentials',
  'ddos',
  'botnet',
  'supply',
  'cloud',
  'exploit',
  'zeroday',
  'defaced',
  'ot',
];
const GIVEN: Partial<Record<Ev['type'], AttackKind>> = {
  ransom: 'ransomware',
  kev: 'exploit',
  ot: 'ot',
  pkg: 'supply',
  c2: 'botnet',
};
export const kindsOf = (e: Pick<Ev, 'type' | 'k'>): AttackKind[] => [
  ...new Set([...(GIVEN[e.type] ? [GIVEN[e.type]!] : []), ...(e.k ?? [])]),
];
export const w = words({
  k: ['Kind of attack', 'Type d’attaque'],
  k_ransomware: ['Ransomware', 'Rançongiciel'],
  k_leak: ['Data theft or leak', 'Vol ou fuite de données'],
  k_spying: ['Espionage', 'Espionnage'],
  k_phishing: ['Phishing', 'Phishing'],
  k_bec: ['Fraud by business e-mail', 'Fraude au président, faux virement'],
  k_credentials: ['Theft of credentials', 'Vol d’identifiants'],
  k_ddos: ['Denial of service (DDoS)', 'Déni de service (DDoS)'],
  k_botnet: ['Botnet or command server', 'Botnet ou serveur de commande'],
  k_supply: ['Through a supplier', 'Par un fournisseur'],
  k_cloud: ['Cloud', 'Cloud'],
  k_exploit: ['Flaw exploited', 'Faille exploitée'],
  k_zeroday: ['Zero-day', 'Zero-day'],
  k_defaced: ['Website defaced', 'Site défiguré'],
  k_ot: ['Industrial systems (OT)', 'Systèmes industriels (OT)'],
  hit: ['Known effects', 'Impact connu'],
  h_stopped: ['services or activity disrupted', 'services ou activité perturbés'],
  h_people: [
    'number of people or records given in the headline',
    'nombre de personnes ou de dossiers donné dans le titre',
  ],
  h_money: ['financial loss', 'perte financière'],
  h_maybe: ['data leak possible, not established', 'fuite de données possible, non établie'],
  h_leak: ['data taken or exposed', 'données volées ou exposées'],
  none: ['Not stated', 'Non précisé'],
  tech_none: ['None published with this attack', 'Aucune publiée avec cette attaque'],
  ioc: ['Indicators (IOC)', 'Indicateurs (IOC)'],
  ioc_n: [
    '{n} [indicator|indicators] published with this investigation',
    '{n} [indicateur publié|indicateurs publiés] avec cette enquête',
  ],
  ioc_none: ['None published with this attack', 'Aucun publié avec cette attaque'],
  ioc_g: ['None for this attack. See the sheet of the group', 'Aucun pour cette attaque. Voir la fiche du groupe'],
  story: ['Timeline', 'Chronologie'],
  s_at: ['Date given for the attack', 'Date donnée pour l’attaque'],
  s_claim: ['Published by the group on its leak site', 'Publié par le groupe sur son site de fuite'],
  s_pub: ['Published by {s}', 'Publié par {s}'],
  s_press: ['Told by the press', 'Relaté par la presse'],
  s_ok: [
    'Confirmed by the organisation or a notice to an authority',
    'Confirmé par l’organisation ou un avis à une autorité',
  ],
  s_deny: ['Contested by the organisation', 'Contesté par l’organisation'],
  s_first: ['First collected by Tellurion', 'Collecté pour la première fois par Tellurion'],
  s_was: ['Status changed: {a} → {b}', 'Changement de statut : {a} → {b}'],
  s_other: ['Another article on the same attack', 'Autre article sur la même attaque'],
  todo: ['What to do', 'Mesures recommandées'],
  todo_s: [
    'General measures against this kind of attack, with their number in MITRE ATT&CK. They do not say how this organisation was hit.',
    'Mesures générales contre ce type d’attaque, avec leur numéro dans MITRE ATT&CK. Elles ne disent pas comment cette organisation a été touchée.',
  ],
  read: [
    'Kind and effects are read in the headline. What it does not say is not guessed.',
    'Le type et l’impact sont lus dans le titre. Ce qu’il ne dit pas n’est pas deviné.',
  ],
  link: ['Link to this sheet', 'Lien vers cette fiche'],
  gone: ['This sheet is no longer in the feed', 'Cette fiche n’est plus dans le fil'],
  gone_s: [
    'The feed keeps 45 days. Older claims stay on the ransomware page.',
    'Le fil garde 45 jours. Les revendications plus anciennes restent sur la page des rançongiciels.',
  ],
  m_patch: [
    'Install the fix, first on what faces the internet.',
    'Installer le correctif, d’abord sur ce qui est exposé à Internet.',
  ],
  m_mfa: [
    'Require a second factor, resistant to phishing where possible.',
    'Exiger un deuxième facteur, résistant au phishing si possible.',
  ],
  m_backup: [
    'Keep backups offline and test their restoration.',
    'Garder des sauvegardes hors ligne et tester leur restauration.',
  ],
  m_split: [
    'Separate networks, so that one machine does not open all the others.',
    'Séparer les réseaux, pour qu’une machine n’ouvre pas toutes les autres.',
  ],
  m_admin: [
    'Reduce administrator rights and watch their use.',
    'Réduire les droits d’administrateur et surveiller leur usage.',
  ],
  m_train: ['Teach people to recognise and report a trap.', 'Apprendre à reconnaître et à signaler un piège.'],
  m_out: ['Watch and limit large outgoing transfers.', 'Surveiller et limiter les gros transferts sortants.'],
  m_encrypt: [
    'Encrypt sensitive data, and keep only what is needed.',
    'Chiffrer les données sensibles et ne garder que le nécessaire.',
  ],
  m_edr: [
    'Detect behaviour on machines, not only known files.',
    'Détecter les comportements sur les postes, pas seulement les fichiers connus.',
  ],
  m_filter: [
    'Filter traffic upstream, with the network provider or an anti-DDoS service.',
    'Filtrer le trafic en amont, avec l’opérateur ou un service anti-DDoS.',
  ],
  m_call: [
    'Check any payment or new bank details by phone, on a number already known.',
    'Vérifier tout paiement ou nouveau RIB par téléphone, sur un numéro déjà connu.',
  ],
  m_reset: [
    'Change exposed passwords and close open sessions.',
    'Changer les mots de passe exposés et fermer les sessions ouvertes.',
  ],
  m_supplier: [
    'List what each supplier can reach, and cut what it does not need.',
    'Recenser ce que chaque fournisseur peut atteindre et couper le superflu.',
  ],
  m_audit: [
    'Review settings, access keys and connected applications.',
    'Contrôler les réglages, les clés d’accès et les applications connectées.',
  ],
  m_hide: ['Take control systems off the internet.', 'Retirer d’Internet les systèmes de pilotage.'],
  m_block: [
    'Block known addresses at the network edge, after checking them.',
    'Bloquer les adresses connues en bordure du réseau, après vérification.',
  ],
});
type Do =
  | 'patch'
  | 'mfa'
  | 'backup'
  | 'split'
  | 'admin'
  | 'train'
  | 'out'
  | 'encrypt'
  | 'edr'
  | 'filter'
  | 'call'
  | 'reset'
  | 'supplier'
  | 'audit'
  | 'hide'
  | 'block';
const ATT: Partial<Record<Do, string>> = {
  patch: 'M1051',
  mfa: 'M1032',
  backup: 'M1053',
  split: 'M1030',
  admin: 'M1026',
  train: 'M1017',
  out: 'M1057',
  encrypt: 'M1041',
  edr: 'M1040',
  filter: 'M1037',
  audit: 'M1047',
  hide: 'M0930',
  block: 'M1031',
  reset: 'M1027',
};
const TODO: Record<AttackKind, Do[]> = {
  ransomware: ['backup', 'mfa', 'split', 'patch', 'edr'],
  leak: ['out', 'encrypt', 'admin', 'mfa'],
  spying: ['edr', 'admin', 'out', 'mfa'],
  phishing: ['mfa', 'train', 'reset'],
  bec: ['call', 'mfa', 'train'],
  credentials: ['reset', 'mfa', 'edr'],
  ddos: ['filter'],
  botnet: ['block', 'edr'],
  supply: ['supplier', 'audit', 'admin'],
  cloud: ['audit', 'mfa', 'admin'],
  exploit: ['patch', 'split', 'edr'],
  zeroday: ['patch', 'split', 'edr'],
  defaced: ['patch', 'admin'],
  ot: ['hide', 'split', 'patch'],
};
export function todo(e: Ev) {
  const kinds = kindsOf(e),
    // One measure of each kind first, then the rest: a sheet with two kinds is not filled by the first alone.
    all = [0, 1, 2, 3, 4].flatMap((i) => kinds.flatMap((k) => TODO[k][i] ?? [])),
    list = [...new Set(all)].slice(0, 5);
  return list.length
    ? h(
        'div',
        { class: 'todo' },
        h('h3', null, w('todo')),
        h('p', { class: 'note' }, w('todo_s')),
        h(
          'ul',
          null,
          list.map((x) =>
            h(
              'li',
              null,
              w(`m_${x}`),
              ATT[x] ? h('small', null, ' ', out(`https://attack.mitre.org/mitigations/${ATT[x]}/`, ATT[x]!)) : null,
            ),
          ),
        ),
      )
    : null;
}
/** What is known of the effects, or that nothing is. */
export const effects = (e: Ev) =>
  [
    ...(kindsOf(e).includes('leak') && !e.hit?.includes('maybe') ? [w('h_leak')] : []),
    ...(e.hit ?? []).map((x) => w(`h_${x}`)),
  ].join(', ');
type Step = [at: string, what: string, url?: string, day?: boolean];
/** The steps known, oldest first. Related articles are looked for in the feed once the sheet is open. */
export function story(e: Ev) {
  const el = h('ol', { class: 'steps' }),
    name = SOURCE[e.src] ?? e.src;
  const steps: Step[] = [];
  if (e.at !== e.pub) steps.push([e.at, w('s_at'), undefined, !!e.day]);
  steps.push([
    e.pub,
    e.type === 'ransom'
      ? w('s_claim')
      : e.status === 'confirmed'
        ? w('s_ok')
        : e.status === 'disputed'
          ? w('s_deny')
          : e.type === 'incident'
            ? w('s_press')
            : w('s_pub', { s: name }),
    e.url,
    !!e.day,
  ]);
  if (e.first) steps.push([e.first, w('s_first')]);
  if (e.was) steps.push([e.was[1], w('s_was', { a: t(`ss_${e.was[0]}`), b: t(`ss_${e.status}`) })]);
  const draw = () =>
    el.replaceChildren(
      ...steps
        .toSorted((a, b) => (a[0] < b[0] ? -1 : 1))
        .map(([at, what, url, day]) =>
          h('li', null, h('time', { datetime: at }, when(at, day)), h('span', null, url ? out(url, what) : what)),
        ),
    );
  draw();
  if (e.type === 'ransom' || e.type === 'incident')
    void load<{ events: Ev[] }>('events.json')
      .then(({ events }) => {
        const near = events.filter((x) => x.id !== e.id && (e.rel?.includes(x.id) || x.rel?.includes(e.id)));
        for (const x of near)
          steps.push([
            x.pub,
            x.type === 'ransom'
              ? w('s_claim')
              : x.status === 'confirmed'
                ? w('s_ok')
                : x.status === 'disputed'
                  ? w('s_deny')
                  : e.type === 'incident'
                    ? w('s_other')
                    : w('s_press'),
            x.url,
          ]);
        if (near.length) draw();
      })
      .catch(() => {});
  return h('div', null, h('h3', null, w('story')), el);
}
export const own = (e: Ev) => `${path(lang, 'incidents')}#${e.id}`;
