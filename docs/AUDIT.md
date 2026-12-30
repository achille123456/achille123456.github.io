# Audit et architecture cible

Fait le 30 décembre 2026, avant toute modification. État de départ : étiquette `sauvegarde-2026-12-30`, branche `production`. Le travail se fait sur `dev`. Le site public garde sa version actuelle jusqu'à la validation.

## 1. Ce qui existe et fonctionne

| Élément | État |
| --- | --- |
| Pages statiques (Astro, TypeScript), 389 pages, français et anglais | Bon |
| Globe WebGL2 fait maison : pays cliquables, colonnes, arcs, relecture d'un an, briefing | Bon |
| Collecte toutes les 10 minutes environ, 21 sources, validation, déduplication, historique, confiance | Bon |
| Incidents, ransomware, vulnérabilités, IP, acteurs, IOC, analyses, sources, pages par pays | Bon |
| Sécurité : CSP stricte, aucun script externe, 44 tests, attaque simulée dans un navigateur | Bon |
| Téléphone, tablette, clavier, sans WebGL, mouvement réduit | Bon |

## 2. Écarts avec la demande

| Phase | Manque | Décision |
| --- | --- | --- |
| 2 | Titre, palette graphite et nuit, Inter, identité algérienne | À faire |
| 3 | Filtres 1 h, 24 h, 7 j, 30 j sur la carte ; opérateur (ASN) des adresses ; reconnaissance distinguée ; références et preuves dans chaque fiche | À faire |
| 3 | DDoS et malware géolocalisés | Aucune source libre. Prêt, avec une clé Cloudflare Radar et abuse.ch gratuites. Affiché « non connecté » d'ici là |
| 4 | Campagnes et techniques dans les fiches de groupes | À compléter |
| 5 | Date de dernière modification, correctif disponible, filtre par éditeur | À faire |
| 6 | Motivation, vulnérabilités exploitées, distinction confirmé / évalué / non corroboré | À faire |
| 7 | IPv6 ; phrase de prudence quand une seule source parle | À faire |
| 8 | Aucun flux de presse cyber | 14 flux essayés avec succès : nouveau module |
| 9 | Comparaison entre périodes, rapports hebdomadaires et mensuels | À faire |
| 12 | Actualités, caméras, avions, séismes, incendies, tempêtes, volcans, aurores et station spatiale retirés lors de la refonte « CTI seulement » | À rétablir, rubrique « Monde », mêmes adresses qu'avant |

## 3. Architecture cible

```
sources publiques ─► GitHub Actions (collecte, clés, contrôle, fusion) ─► branche live (JSON) ─► navigateur
                                                                              │
agences (USGS, NASA, NOAA, adsb.lol) ─────────── lecture directe ─────────────┘  (rubrique Monde seulement)
```

- Pages statiques sur GitHub Pages : gratuit, rien à administrer, aucune base exposée.
- Chaque source a son rythme, sa panne, son état affiché. Une source en panne garde sa dernière copie, datée.
- Aucune clé dans le site : elles restent dans les secrets de GitHub.
- La rubrique Monde a sa propre politique de sécurité : elle seule parle à des serveurs tiers. Les pages CTI restent fermées.

## 4. Règles

- Une adresse IP située dans un pays n'accuse pas ce pays.
- Une revendication reste « revendiquée » tant que rien ne la confirme.
- Un instantané périodique n'est jamais appelé temps réel.
- Drapeau algérien : proportions et couleurs officielles. Le site dit qu'il est indépendant de toute administration.
