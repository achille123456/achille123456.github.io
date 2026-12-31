# Tellurion · Global Cyber Intelligence Center

Projet algérien 🇩🇿. Plateforme publique de renseignement sur les menaces cyber : ransomwares, IP malveillantes, vulnérabilités exploitées, groupes APT, recherche d'IOC, presse spécialisée. Une rubrique Monde suit aussi l'actualité, les caméras, les avions, les séismes, les incendies, les tempêtes, les volcans, les aurores et la station spatiale. Données réelles et sourcées, en arabe, en français et en anglais, sans compte ni traceur.

**https://tellurion-dz.github.io**

| Rubrique | Contenu |
| --- | --- |
| Vue globale | Cinq chiffres avec leur courbe sur 30 jours et leur définition, planisphère animé qui devient globe, dix couches, alertes récentes, tendances, secteurs, groupes, rapports, briefing ; Afrique et Maghreb ; Algérie ; Monde |
| Alerte précoce | Ce qui a changé depuis quatorze jours : gravité, confiance, date, source et justification ; flux Atom et JSON |
| Cyberattaques | Incidents des 45 derniers jours, systèmes industriels (OT/ICS), chaîne d'approvisionnement |
| Ransomwares | Revendications, groupes, comparaison, tendances à 7, 30 et 90 jours |
| Fuites et dark web | Revendications suivies d'instantané en instantané, jamais mêlées aux incidents confirmés ; aucune donnée volée |
| Vulnérabilités | KEV, liste européenne, CVSS, EPSS, exploits publics, versions, correctifs, priorité P1 à P4 |
| IP et IOC | Recherche d'un ou de 200 indicateurs dans le navigateur, adresses malveillantes, opérateurs |
| Acteurs et campagnes | Groupes, graphe des relations, campagnes, matrice MITRE ATT&CK entreprise et ICS |
| Malware | Familles, alias, groupes et outils liés |
| Corrélation | Graphe : chaque lien avec sa preuve, sa source, sa date et sa confiance |
| Secteurs | Douze dossiers, pour le monde et ses régions |
| Analyses et rapports | Tendances, sept modèles de rapport (PDF, PowerPoint, CSV, JSON, STIX), actualités cyber |
| API et formats | JSON, STIX 2.1, flux MISP, TAXII 2.1 (à lancer chez soi), CSV et ECS pour un SIEM |
| Mentions légales | Corrections, vie privée, règles de lecture, crédits exigés par les licences |

Tout se télécharge en CSV et en JSON, et en STIX 2.1 quand cela a un sens.

Les pages principales ont leur scène 3D : **un point = une donnée réelle** (une revendication, une adresse, une faille). Rien n'y est simulé.

## Architecture

```
Fournisseurs → connecteurs → nettoyage → fusion, corrélation, confiance → historique
              (GitHub Actions, toutes les 10 min, clés chiffrées)              │
Navigateur  ←  CDN  ←  API en lecture seule (branche live, v1/*.json)  ←───────┘
```

| Dossier | Rôle |
| --- | --- |
| `pipeline/connectors/` | Un connecteur par source : hôtes autorisés, fréquence, licence |
| `pipeline/net.mjs`, `clean.mjs`, `indicator.mjs` | Porte réseau, nettoyage des textes, reconnaissance des IOC |
| `pipeline/build.mjs`, `modules.mjs` | Fusion, corrélation, fichiers publics |
| `pipeline/score.mjs`, `priority.mjs`, `state.mjs` | Confiance, priorité, état des sources |
| `pipeline/warning.mjs`, `fields.mjs`, `graph.mjs` | Alertes précoces, secteurs, graphe de corrélation |
| `pipeline/stix.mjs`, `interop.mjs` | STIX 2.1, flux MISP, fichiers pour un SIEM |
| `tools/taxii.mjs` | Serveur TAXII 2.1 en lecture seule, sans dépendance |
| `src/client/lib/save.ts`, `stix.ts`, `pptx.ts`, `docx.ts` | Exports CSV, JSON, STIX 2.1, PowerPoint et Word |
| `src/client/globe.ts`, `stage.ts` | Moteur de la carte et du globe |
| `src/client/board.ts`, `lib/charts.ts` | Panneaux de l'accueil, graphiques |
| `src/client/settings.ts` | Réglages : animations, carte ou globe (gardés dans le navigateur) |
| `src/client/scene.ts`, `shapes.ts`, `scenes.ts` | Moteur des scènes 3D et mise en espace des données |
| `src/client/pages/` | Une page, un module |
| `src/world/`, `pipeline/world/` | Rubrique Monde, avec sa propre politique de sécurité |
| `test/`, `e2e/` | Tests unitaires, d'intégration, de sécurité ; tests dans un vrai navigateur |

Documents : [audit et architecture](docs/AUDIT.md) · [état et limites](docs/ETAT.md) · [choix de conception](docs/CHOIX.md) · [sources et licences](docs/SOURCES.md) · [sécurité, modèle de menaces, résultats des tests](docs/SECURITY.md)

## Lancer chez soi

Node 22 ou plus récent.

```bash
npm ci
```

```bash
npm run collect
```

```bash
npm run build && npm run preview
```

`npm run collect` lit les sources dans `live/`. Aucune clé n'est nécessaire. Les réglages facultatifs sont dans [.env.example](.env.example).

```bash
npm test
```

```bash
npm run e2e
```

## Mise en ligne

Tout est gratuit et sans serveur. Le dépôt public `<pseudo>.github.io` contient quatre branches :

| Branche | Contenu |
| --- | --- |
| `source` | Ce code. C'est ici qu'on travaille |
| `main` | Le dernier site construit à la main et une copie de `.github/` (GitHub n'exécute les tâches planifiées que depuis la branche par défaut) |
| `live` | Les données, remplacées toutes les 10 minutes environ |
| `live-backup` | Une copie des données par jour |

| Tâche | Quand | Rôle |
| --- | --- | --- |
| `live.yml` | toutes les 10 min | Collecte. Seule à voir les clés |
| `site.yml` | toutes les 3 h, et à chaque changement de `main` | Image satellite du jour, tests, construction, publication |
| `security.yml` | à chaque changement de `source`, et le lundi | CodeQL, Semgrep, Gitleaks, npm audit, SBOM, quatre navigateurs, ZAP |

Modifier le site : pousser `source`, puis **Actions → Site → Run workflow**. Si `.github/` change, le copier aussi dans `main`.

**Page de maintenance** : copier `scripts/maintenance/` dans `main` sous le nom `maintenance/`. Tant que ce dossier existe, il est servi à la place du site. Le supprimer remet le site en ligne.

Revenir aux données de la veille : **Actions → Live data → Disable**, puis remettre `live-backup` à la place de `live`, puis réactiver.

```bash
git fetch origin live-backup && git push --force origin FETCH_HEAD:refs/heads/live
```

**Ajouter une clé** : dépôt → Settings → Secrets and variables → Actions → New repository secret, avec un nom de `.env.example`. La source s'allume à la collecte suivante. Pour changer une clé : la révoquer chez le fournisseur, puis remplacer le secret.

**Limites de l'offre gratuite** : GitHub retarde parfois les tâches planifiées, ou ne les lance pas du tout. Chaque collecte vérifie donc que le calendrier fonctionne ; sinon elle lance elle-même la suivante, environ dix minutes après, et la reconstruction du site toutes les trois heures. GitHub suspend aussi les tâches après 60 jours sans activité (un e-mail prévient) et conseille moins de 100 Go de trafic par mois. Usage non commercial, comme plusieurs licences de données.

## Règles

1. Une revendication criminelle n'est pas un incident confirmé. Les compteurs ne sont jamais mélangés.
2. Le pays d'une adresse IP est celui de son enregistrement. Ce n'est pas une attribution.
3. Un arc relie deux pays publiés par une source, sinon il n'existe pas.
4. Une source non connectée est affichée comme telle.
5. Un indicateur malveillant n'est jamais cliquable.
6. Gravité, confiance et priorité sont trois mesures séparées.

Retirer un nom : l'ajouter à `pipeline/withheld.json`. Ne rien publier ni compter pour les organisations d'un pays : l'ajouter à `pipeline/quiet-list.mjs` (aujourd'hui, l'Algérie).

## Droits

© 2026 AIT BENAMAR IBRAHIM. Tous droits réservés. Le dépôt est public pour être lu, pas pour être repris : voir [LICENSE](LICENSE). Les données, cartes et polices d'autrui gardent leurs licences.
