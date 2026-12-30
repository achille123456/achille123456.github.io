# Tellurion · Global Cyber Intelligence Center

Projet algérien 🇩🇿. Plateforme publique de renseignement sur les menaces cyber : rançongiciels, IP malveillantes, vulnérabilités exploitées, groupes APT, recherche d'IOC, presse spécialisée. Une rubrique Monde suit aussi l'actualité, les caméras, les avions, les séismes, les incendies, les tempêtes, les volcans, les aurores et la station spatiale. Données réelles et sourcées, en français et en anglais, sans compte ni traceur.

**https://achille123456.github.io**

| Page | Contenu |
| --- | --- |
| Carte | Globe WebGL, neuf couches, périodes 1 h, 24 h, 7 j et 30 j, fiche par pays, relecture de l'année, briefing du jour |
| Algérie | Ce que les sources publient sur le pays, voisins, numéros à appeler après une attaque |
| Incidents | Tous les événements des 45 derniers jours, filtres, fiche avec IP, opérateur, pays, confiance et références |
| Rançongiciels | Organisations citées par les groupes (revendications), profils des groupes |
| Vulnérabilités | CISA KEV, NVD, EPSS, correctif, date de modification, filtre par éditeur, failles exploitées récentes |
| IP malveillantes | IPv4 et IPv6, opérateur (ASN), pays, confiance, export |
| Acteurs | Groupes MITRE ATT&CK et MISP : motivation, niveau d'attribution, techniques, outils, campagnes, CVE exploitées |
| Recherche IOC | IP, domaine, URL, empreinte, CVE ; la requête ne quitte pas le navigateur |
| Actualités cyber | 14 sources, doublons regroupés, lien vers l'article d'origine |
| Analyses | Un an de tendances, comparaison avec la période précédente |
| Rapports | Semaine et mois, à imprimer ou enregistrer en PDF |
| Monde | Observatoire : caméras, avions, séismes, incendies, tempêtes, volcans, aurores, satellites, actualités |
| Sources | État réel de chaque source à chaque collecte |
| Méthode | Règles, limites, API ouverte |

Chaque page a sa scène 3D : **un point = une donnée réelle** (une revendication, une adresse, une faille). Rien n'y est simulé.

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
| `pipeline/build.mjs`, `score.mjs` | Fusion, corrélation, confiance, fichiers publics |
| `src/client/globe.ts`, `stage.ts` | Moteur du globe |
| `src/client/scene.ts`, `shapes.ts`, `scenes.ts` | Moteur des scènes 3D et mise en espace des données |
| `src/client/pages/` | Une page, un module |
| `src/world/`, `pipeline/world/` | Rubrique Monde, avec sa propre politique de sécurité |
| `test/`, `e2e/` | Tests unitaires, d'intégration, de sécurité ; tests dans un vrai navigateur |

Documents : [audit et architecture](docs/AUDIT.md) · [sources et licences](docs/SOURCES.md) · [sécurité, modèle de menaces, résultats des tests](docs/SECURITY.md)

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

Revenir aux données de la veille : **Actions → Live data → Disable**, puis remettre `live-backup` à la place de `live`, puis réactiver.

```bash
git fetch origin live-backup && git push --force origin FETCH_HEAD:refs/heads/live
```

**Ajouter une clé** : dépôt → Settings → Secrets and variables → Actions → New repository secret, avec un nom de `.env.example`. La source s'allume à la collecte suivante. Pour changer une clé : la révoquer chez le fournisseur, puis remplacer le secret.

**Limites de l'offre gratuite** : GitHub retarde parfois les tâches planifiées de plusieurs minutes, les suspend après 60 jours sans activité (un e-mail prévient) et conseille moins de 100 Go de trafic par mois. Usage non commercial, comme plusieurs licences de données.

## Règles

1. Une revendication criminelle n'est pas un incident confirmé. Les compteurs ne sont jamais mélangés.
2. Le pays d'une adresse IP est celui de son enregistrement. Ce n'est pas une attribution.
3. Un arc relie deux pays publiés par une source, sinon il n'existe pas.
4. Une source non connectée est affichée comme telle.
5. Un indicateur malveillant n'est jamais cliquable.

Retirer un nom : l'ajouter à `pipeline/withheld.json`.
