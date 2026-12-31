/** Writes docs/SOURCES.md from the connectors themselves, so that the document cannot drift from the code. */
import { writeFile } from 'node:fs/promises';
import { CONNECTORS, REFUSED } from '../pipeline/connectors/index.mjs';

const every = (m) => (m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} j`);
const esc = (s) => String(s ?? '–').replaceAll('|', '\\|');
const line = (...c) => `| ${c.map(esc).join(' | ')} |`;
const on = CONNECTORS.filter((c) => !c.key && !c.untested),
  key = CONNECTORS.filter((c) => c.key),
  dry = CONNECTORS.filter((c) => c.untested && !c.key);
const table = (l) =>
  [
    '| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |',
    '| --- | --- | --- | --- | --- |',
    ...l.map((c) => line(`[${c.name}](${c.home})`, c.kind, c.licence, every(c.every), c.hosts.join(', '))),
  ].join('\n');
await writeFile(
  new URL('../docs/SOURCES.md', import.meta.url),
  `# Sources et licences

Fichier produit par \`node scripts/sources.mjs\` à partir des connecteurs. L'état réel de chaque source (dernière réponse, erreurs, disponibilité) est dans \`v1/health.json\`.

## Connectées, sans clé (${on.length})

${table(on)}

## Prêtes, en attente d'une clé gratuite (${key.length})

Rien n'est lu et rien n'est affiché comme connecté tant que la clé n'existe pas.

${table(key)}

${
  dry.length
    ? `## Écrites, jamais essayées contre le vrai service (${dry.length})\n\nÉteintes par défaut. La variable \`EXTRA_FEEDS=1\` les allume ; la page Sources dit alors si elles répondent.\n\n${table(dry)}\n\n`
    : ''
}## Non connectées, et pourquoi (${REFUSED.length})

| Source | Raison |
| --- | --- |
${REFUSED.map((r) => line(`[${r.name}](${r.home})`, { terms: 'ses conditions interdisent la reprise des données', paid: 'nécessite un contrat et une clé API ; ses conditions interdisent la copie de ses pages', lookup: 'nécessite une clé ; répond adresse par adresse, avec un quota trop faible pour une plateforme publique', vt: 'nécessite une clé ; la clé gratuite interdit la republication et l’usage dans un service public', rights: 'tous droits réservés, aucune licence publiée : un accord écrit est nécessaire', ended: 'projet arrêté : plus aucune donnée publiée', copy: 'ses mentions légales interdisent toute reproduction sans autorisation, titres compris', noise: 'essayé : trop de résultats hors sujet pour servir d’alerte, et un service souvent injoignable', private: 'flux interne : le reprendre serait un détournement' }[r.why] ?? r.why)).join('\n')}

Plusieurs licences (SANS ISC, C2IntelFeeds, Cloudflare Radar, abuse.ch) réservent l'usage **non commercial** : pas de publicité ni de revente sans leur accord.
`,
);
