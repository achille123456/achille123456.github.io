/** Algeria: what to do after an attack, who does what, and what the law says. Every statement was read in the Official Journal. */
import { h, out } from '../lib/dom';
import { lang } from '../lib/fmt';
import { words } from '../lib/words';

const w = words({
  help: ['Hit by a cyberattack: what to do?', 'Victime d’une cyberattaque : que faire ?'],
  help_s: ['In this order. The first hour matters most.', 'Dans cet ordre. La première heure compte le plus.'],
  s1: ['Cut the network, not the power', 'Couper le réseau, pas le courant'],
  s1_t: [
    'Unplug the cable and turn Wi-Fi off on the machines concerned. Leave them on: their memory may hold traces that vanish when they are switched off.',
    'Débranchez le câble et coupez le Wi-Fi des machines touchées. Laissez-les allumées : leur mémoire peut garder des traces qui disparaissent à l’extinction.',
  ],
  s2: ['Keep the evidence', 'Garder les preuves'],
  s2_t: [
    'Screenshots, messages, sender addresses, logs, dates and times. Delete nothing, and copy the disks before reinstalling.',
    'Captures d’écran, messages, adresses des expéditeurs, journaux, dates et heures. N’effacez rien, et copiez les disques avant de réinstaller.',
  ],
  s3: ['Change passwords from a clean device', 'Changer les mots de passe depuis un appareil sain'],
  s3_t: [
    'Start with the e-mail account, then the bank and administrator accounts. Turn on two-step verification. If a card or an account is concerned, tell your bank straight away.',
    'Commencez par la messagerie, puis la banque et les comptes d’administration. Activez la double vérification. Si une carte ou un compte est concerné, prévenez aussitôt votre banque.',
  ],
  s4: ['Do not pay the ransom', 'Ne pas payer la rançon'],
  s4_t: [
    'Paying does not guarantee that the files come back. Free tools exist for some ransomware: look there first.',
    'Payer ne garantit pas de retrouver ses fichiers. Des outils gratuits existent pour certains ransomwares : regardez d’abord là.',
  ],
  s4_a: ['Free decryption tools (No More Ransom)', 'Outils de déchiffrement gratuits (No More Ransom)'],
  s5: ['File a complaint', 'Porter plainte'],
  s5_t: [
    'With the police, the gendarmerie or the public prosecutor, bringing the evidence kept. Breaking into a computer system is an offence under the penal code.',
    'Auprès de la police, de la gendarmerie ou du procureur de la République, avec les preuves gardées. Entrer sans droit dans un système informatique est un délit prévu par le code pénal.',
  ],
  s6: ['Personal data leaked: tell the authority', 'Données personnelles touchées : prévenir l’autorité'],
  s6_t: [
    'The organisation that holds the data must inform the ANPDP within five days of learning about it, and the people concerned when the risk to them is high. Anyone can also complain to the ANPDP.',
    'L’organisme qui détient les données doit informer l’ANPDP au plus tard cinq jours après en avoir pris connaissance, et les personnes concernées si le risque pour elles est élevé. Chacun peut aussi se plaindre à l’ANPDP.',
  ],
  s6_a: ['Complaints page of the ANPDP', 'Page des plaintes de l’ANPDP'],
  s7: ['Restore, once the way in is closed', 'Restaurer, une fois l’entrée refermée'],
  s7_t: [
    'Find out how the attacker came in, fix it, then restore from a backup made before the attack. Otherwise they come back.',
    'Trouvez par où l’attaquant est entré, corrigez, puis restaurez une sauvegarde antérieure à l’attaque. Sinon, il revient.',
  ],
  who: ['Who does what in Algeria', 'Qui fait quoi en Algérie'],
  who_s: [
    'Tellurion is an independent project: it is not linked to any of these bodies and receives no report on their behalf.',
    'Tellurion est un projet indépendant : il n’est lié à aucun de ces organismes et ne reçoit aucun signalement en leur nom.',
  ],
  anpdp: [
    'National authority for the protection of personal data. Receives data breach notices and complaints from citizens.',
    'Autorité nationale de protection des données à caractère personnel. Reçoit les notifications de fuites et les plaintes des citoyens.',
  ],
  assi: [
    'Information systems security agency, under the Ministry of National Defence. It published the national strategy 2025-2029.',
    'Agence de la sécurité des systèmes d’information, rattachée au ministère de la Défense nationale. Elle a publié la stratégie nationale 2025-2029.',
  ],
  cert: [
    'Incident response team listed for Algeria by AfricaCERT, at the research centre CERIST.',
    'Équipe de réponse aux incidents référencée pour l’Algérie par AfricaCERT, au centre de recherche CERIST.',
  ],
  organ: ['National body against ICT crime', 'Organe national de lutte contre la criminalité liée aux TIC'],
  organ_t: [
    'Created by law 09-04. Coordinates prevention and assists judges and the judicial police.',
    'Créé par la loi 09-04. Coordonne la prévention et assiste la justice et la police judiciaire.',
  ],
  law: ['What the law says', 'Ce que dit la loi'],
  law_s: [
    'Read in the French edition of the Official Journal on 31 December 2026. General information, not legal advice: the Arabic text prevails, and later texts may have changed it.',
    'Lu dans l’édition française du Journal officiel le 31 décembre 2026. Information générale, pas un conseil juridique : le texte arabe fait foi, et des textes plus récents ont pu le modifier.',
  ],
  l1: ['Law 04-15, 10 November 2004', 'Loi 04-15, 10 novembre 2004'],
  l1_t: [
    'Brings attacks on computer systems into the penal code: entering or staying in a system without the right to do so is punished, and more severely when data are deleted or changed.',
    'Fait entrer les atteintes aux systèmes informatiques dans le code pénal : accéder ou se maintenir frauduleusement dans un système est puni, plus sévèrement si des données sont supprimées ou modifiées.',
  ],
  l2: ['Law 09-04, 5 August 2009', 'Loi 09-04, 5 août 2009'],
  l2_t: [
    'Special rules to prevent and fight offences linked to information and communication technologies.',
    'Règles particulières pour prévenir et combattre les infractions liées aux technologies de l’information et de la communication.',
  ],
  l3: ['Law 18-07, 10 June 2018', 'Loi 18-07, 10 juin 2018'],
  l3_t: [
    'Protects people when their personal data are processed, and sets out the missions of the ANPDP.',
    'Protège les personnes lors du traitement de leurs données personnelles, et fixe les missions de l’ANPDP.',
  ],
  l4: ['Law 25-11, 24 July 2025', 'Loi 25-11, 24 juillet 2025'],
  l4_t: [
    'Completes law 18-07: data breaches must be notified within five days and documented, and a data protection officer appears.',
    'Complète la loi 18-07 : notification des violations de données sous cinq jours, obligation de les documenter, et création du délégué à la protection des données.',
  ],
  l5: ['Decree 25-321, 30 December 2025', 'Décret 25-321, 30 décembre 2025'],
  l5_t: [
    'Approves the national strategy for the security of information systems, 2025-2029.',
    'Approuve la stratégie nationale de la sécurité des systèmes d’information 2025-2029.',
  ],
  l6: ['Decree 26-07, 7 January 2026', 'Décret 26-07, 7 janvier 2026'],
  l6_t: [
    'Every public institution must have a unit in charge of information security and data protection, which reports any cyber incident immediately to the competent authorities.',
    'Chaque institution publique doit avoir une structure chargée de la sécurité informatique et de la protection des données, qui signale immédiatement tout incident aux autorités compétentes.',
  ],
  read: ['Official text (PDF)', 'Texte officiel (PDF)'],
  site: ['Official website', 'Site officiel'],
  // Short summaries of the original English notes, for the two groups the open catalogue links to Algeria.
  SNOWGLOBE: [
    'Also known as Animal Farm. In 2014, Kaspersky researchers reported three flaws unknown until then, used in real attacks: two of them are associated with this group.',
    'Aussi appelé Animal Farm. En 2014, des chercheurs de Kaspersky ont signalé trois failles encore inconnues, utilisées dans de vraies attaques : deux d’entre elles sont associées à ce groupe.',
  ],
  'Equation Group': [
    'Described by Kaspersky as one of the most sophisticated attack groups in the world, active alongside the creators of Stuxnet, but always from a position of superiority.',
    'Décrit par Kaspersky comme l’un des groupes d’attaque les plus sophistiqués au monde, actif aux côtés des créateurs de Stuxnet, mais toujours en position de supériorité.',
  ],
});
/** The note of a group in the language of the page, when one was written. */
export const noteOf = (name: string) =>
  lang !== 'en' && (name === 'SNOWGLOBE' || name === 'Equation Group') ? w(name) : null;

const JO = (year: number, issue: string) => `https://www.joradp.dz/FTP/JO-FRANCAIS/${year}/F${year}${issue}.pdf`,
  LAWS = [
    ['l6', JO(2026, '004')],
    ['l5', JO(2025, '087')],
    ['l4', JO(2025, '048')],
    ['l3', JO(2018, '034')],
    ['l2', JO(2009, '047')],
    ['l1', JO(2004, '071')],
  ] as const,
  BODIES = [
    ['ANPDP', w('anpdp'), 'https://anpdp.dz/', w('site')],
    ['ASSI', w('assi'), JO(2025, '087'), w('l5')],
    ['DZ-CERT', w('cert'), 'https://www.cerist.dz/', w('site')],
    [w('organ'), w('organ_t'), JO(2009, '047'), w('l2')],
  ] as const,
  STEPS = [
    ['s1'],
    ['s2'],
    ['s3'],
    ['s4', `https://www.nomoreransom.org/${lang}/index.html`],
    ['s5'],
    ['s6', 'https://plaintes.anpdp.dz/notice.php'],
    ['s7'],
  ] as const;
type Box = (title: string, sub: string, ...x: Node[]) => HTMLElement;
export const guide = (box: Box) =>
  box(
    w('help'),
    w('help_s'),
    h(
      'ol',
      { class: 'help' },
      STEPS.map(([k, url]) =>
        h(
          'li',
          null,
          h('h3', null, w(k)),
          h('p', null, w(`${k}_t`)),
          url ? h('p', { class: 'go' }, out(url, w(k === 's4' ? 's4_a' : 's6_a'))) : null,
        ),
      ),
    ),
  );
export const bodies = (box: Box) =>
  box(
    w('who'),
    w('who_s'),
    h(
      'ul',
      { class: 'laws pair' },
      BODIES.map(([name, what, url, label]) =>
        h('li', null, h('h3', null, name), h('p', null, what), h('p', { class: 'go' }, out(url, label))),
      ),
    ),
  );
export const laws = (box: Box) =>
  box(
    w('law'),
    w('law_s'),
    h(
      'ul',
      { class: 'laws' },
      LAWS.map(([k, url]) =>
        h('li', null, h('h3', null, w(k)), h('p', null, w(`${k}_t`)), h('p', { class: 'go' }, out(url, w('read')))),
      ),
    ),
  );
