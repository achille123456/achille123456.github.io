/** What the keyboard can do, from the search box or with one key: the same list for both, and its help. */
import { open, LANGS, NAMES, path, type Module } from '../i18n';
import { calm, h } from './lib/dom';
import { dialog } from './lib/events';
import { lang, t } from './lib/fmt';
import { prefer } from './lib/prefs';
import { fold } from './lib/table';
import { words } from './lib/words';

export const w = words({
  acts: ['Actions', 'Actions'],
  asked: ['Recent searches', 'Recherches récentes'],
  ask: ['Ask the Copilot: {q}', 'Demander au Copilot : {q}'],
  follow: ['Follow the word: {q}', 'Suivre le mot : {q}'],
  followed: ['“{q}” is now followed', '« {q} » est maintenant suivi'],
  alerts: ['Show the alerts from my watch', 'Afficher les alertes de ma veille'],
  watch: ['Open my watch', 'Ouvrir ma veille'],
  compare: ['Compare groups, countries or flaws', 'Comparer des groupes, pays ou failles'],
  report: ['Make a report', 'Produire un rapport'],
  present: ['Presentation mode', 'Mode présentation'],
  still: ['Stop the animations', 'Arrêter les animations'],
  move: ['Turn the animations on', 'Activer les animations'],
  set: ['Settings', 'Réglages'],
  keys: ['Keyboard shortcuts', 'Raccourcis clavier'],
  lang: ['Read in {l}', 'Lire en {l}'],
  k_find: ['Search the whole site and run an action', 'Chercher dans tout le site et lancer une action'],
  k_help: ['This help', 'Cette aide'],
  k_bell: ['Alerts from my watch', 'Alertes de ma veille'],
  k_go: ['then a letter: go to a page', 'puis une lettre : aller à une page'],
  k_esc: ['Close, or leave the presentation mode', 'Fermer, ou quitter le mode présentation'],
  k_note: [
    'Shortcuts of one letter can be turned off in the settings.',
    'Les raccourcis d’une seule lettre peuvent être désactivés dans les réglages.',
  ],
  leave: ['Leave the presentation mode (Escape)', 'Quitter le mode présentation (Échap)'],
});
const KEYS: Record<string, Module> = {
  h: 'map',
  s: 'situation',
  w: 'watch',
  c: 'copilot',
  i: 'incidents',
  r: 'ransomware',
  d: 'leaks',
  v: 'vulns',
  o: 'ioc',
  a: 'actors',
  g: 'graph',
  m: 'malware',
  p: 'reports',
};
export const PLACES = Object.fromEntries(Object.entries(KEYS).filter(([, m]) => open(m)));
/** Only the content, as wide as the screen: for a wall or a meeting room. */
export function present() {
  const root = document.documentElement;
  if (root.classList.toggle('show')) {
    void root.requestFullscreen?.().catch(() => {});
    const out = h(
      'button',
      { type: 'button', class: 'mini leave', on: { click: () => root.classList.contains('show') && present() } },
      w('leave'),
    );
    document.body.append(out);
  } else {
    document.querySelector('.leave')?.remove();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }
}
export function help() {
  const key = (...k: string[]) =>
    h(
      'dt',
      null,
      k.map((x, i) => [i ? ' ' : '', h('kbd', null, x)]),
    );
  dialog(
    w('keys'),
    h(
      'dl',
      { class: 'keyboard' },
      h('div', null, key('/', 'Ctrl K'), h('dd', null, w('k_find'))),
      h('div', null, key('?'), h('dd', null, w('k_help'))),
      h('div', null, key('n'), h('dd', null, w('k_bell'))),
      h('div', null, key('f'), h('dd', null, w('present'))),
      h('div', null, key('Esc'), h('dd', null, w('k_esc'))),
      h('div', null, key('g'), h('dd', null, w('k_go'))),
      Object.entries(PLACES).map(([k, m]) =>
        h('div', null, key('g', k), h('dd', null, h('a', { href: path(lang, m) }, t(m)))),
      ),
    ),
    h('p', { class: 'note' }, w('k_note')),
  );
}
export interface Act {
  name: string;
  go: string | (() => void);
}
/** Actions that fit what is typed; with nothing typed, all of them. */
export function acts(q: string): Act[] {
  const f = fold(q.replace(/^>\s*/, '')),
    other = LANGS.find((l) => l !== lang)!,
    all: Act[] = [
      { name: w('alerts'), go: () => void import('./bell').then((m) => m.open()) },
      { name: w('watch'), go: path(lang, 'watch') },
      { name: w('compare'), go: `${path(lang, 'watch')}#compare` },
      { name: w('report'), go: path(lang, 'reports') },
      { name: w('present'), go: present },
      { name: w(calm ? 'move' : 'still'), go: () => (prefer('calm', calm ? '0' : '1'), location.reload()) },
      { name: w('set'), go: () => void import('./settings').then((m) => m.open()) },
      { name: w('keys'), go: help },
      {
        name: w('lang', { l: NAMES[other] }),
        go: document.querySelector<HTMLAnchorElement>('.top .lang')?.getAttribute('href') ?? path(other),
      },
    ];
  const l = all.filter((a) => fold(a.name).includes(f));
  if (f.length > 2 && !q.startsWith('>')) {
    if (open('copilot')) l.push({ name: w('ask', { q }), go: `${path(lang, 'copilot')}?q=${encodeURIComponent(q)}` });
    l.push({
      name: w('follow', { q }),
      go: () =>
        void import('./lib/shelf').then(
          (m) => (
            m.addRule('word', q, q),
            dialog(
              t('watch'),
              h('p', { role: 'status' }, w('followed', { q })),
              h('p', { class: 'go' }, h('a', { href: path(lang, 'watch') }, w('watch'))),
            )
          ),
        ),
    });
  }
  return l;
}
