# Diagnostic technique et plan de refonte CTI

Date : 30 décembre 2026. Périmètre : branches `source`, `main` et `live` du dépôt public.

## 1. Existant

| Élément | Constat | Décision |
| --- | --- | --- |
| Architecture | Astro 7, 27 pages statiques, TypeScript, sans serveur. `main` sert le site, `live` les données, `source` le code | Conservée |
| Globe (`src/client/globe.ts`) | WebGL2 maison, 430 lignes, sans bibliothèque : texture satellite, lumières nocturnes, frontières, atmosphère, Soleil réel, zoom haute définition NASA | **Conservé et étendu.** Three.js (environ 700 Ko) ou Cesium (plusieurs Mo) n'apporteraient rien que le moteur n'ait déjà |
| Interface (`src/client/app.ts`) | 2 430 lignes dans un seul fichier, centrées sur les séismes, avions et caméras | Remplacée par des modules courts |
| Collecte | `blocklist.de`, `ransomware.live`, Cloudflare Radar (sans jeton) ; aucun historique, aucun schéma d'événement, aucune supervision | Remplacée par un vrai pipeline |
| Protections de collecte (`guard.mjs`) | Délais, taille maximale, https | Reprises et renforcées (liste blanche de destinations, redirections contrôlées) |
| Workflows | Collecte toutes les 10 min, publication toutes les 3 h, droits minimaux, actions épinglées par empreinte | Conservés, plus analyses de sécurité |
| CSP | Stricte, dans la page (GitHub Pages n'envoie pas d'en-têtes) | Resserrée : les vidéos, cartes météo, etc. disparaissent de la liste |
| Tests | 24 tests (analyseurs, attaques connues) | Étendus au pipeline et à la recherche d'IOC |

Rubriques retirées, car hors sujet : actualités générales, caméras, télés, avions, séismes, incendies, tempêtes, volcans, aurores, station spatiale. Elles restent dans l'historique Git et la branche `archive-v1`.

## 2. Architecture retenue

```
Fournisseurs ──► connecteurs ──► normalisation ──► déduplication, corrélation, confiance ──► historique
                (GitHub Actions, secrets chiffrés, liste blanche réseau)                       │
Navigateur ◄── CDN ◄── API statique en lecture seule (branche live, /v1/*.json) ◄──────────────┘
```

Pourquoi pas un serveur avec PostgreSQL/PostGIS et Redis ? Ils demandent un hébergement et un compte que le projet n'a pas. Le volume (quelques dizaines de milliers d'indicateurs) tient dans des fichiers. Surtout, une API en lecture seule sur CDN n'a ni base à injecter, ni session à voler, ni serveur à saturer. Limites acceptées : pas d'enrichissement à la demande, fraîcheur d'environ 10 minutes au mieux.

La recherche d'IOC se fait par tranches : le navigateur calcule l'empreinte SHA-256 de la valeur et ne télécharge que la tranche correspondante. **Personne ne voit ce que l'analyste cherche.**

## 3. Règles de vérité

1. Une source non connectée est affichée comme telle, jamais remplacée par des chiffres d'exemple.
2. Observations réseau, revendications criminelles et incidents rapportés par la presse ont des compteurs séparés.
3. Le pays d'une adresse IP est celui de son enregistrement. Ce n'est pas une attribution.
4. Un arc exige une origine et une destination publiées. Les liens APT viennent d'attributions publiques présumées et sont historiques : la légende le dit.
5. Les organisations citées par des criminels sont nommées, toujours comme des **revendications**. Restent cachés : les noms masqués, les particuliers probables et les noms retirés sur demande (`pipeline/withheld.json`). Jamais de données volées, de texte des criminels ni d'adresse `.onion`.
6. Une page n'ouvre jamais un indicateur malveillant : ils sont affichés désarmés (`hxxp`, `[.]`) et sans lien.

## 4. Étapes

1. Pipeline, connecteurs, historique, supervision.
2. Globe : teinte par pays, sélection d'un pays, points, arcs, relecture.
3. Les huit modules, en français et en anglais.
4. Sécurité : tests, CodeQL, Semgrep, Dependabot, SBOM, ZAP, modèle de menaces, rapport.
5. Vérifications sur navigateurs et mobiles, puis remise en ligne.
