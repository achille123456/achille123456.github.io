# Diagnostic et refonte du 30 décembre 2026

Le diagnostic a été fait avant toute modification, sur le code, sur les données en ligne et sur le site public. Les points de restauration sont trois branches du dépôt public : `sauvegarde-source`, `sauvegarde-main` et `sauvegarde-live`. Le site affiche une page de maintenance pendant les travaux ; rien n'a été supprimé pour cela.

## 1. Architecture trouvée

| Élément | Constat | Décision |
| --- | --- | --- |
| Branches `source`, `main`, `live` | Rôles clairs, clés séparées de la publication | Gardées telles quelles |
| Site statique (Astro, TypeScript), sans bibliothèque dans les pages sur les menaces | Rapide, rien à administrer | Gardé |
| Collecte par GitHub Actions, un connecteur par source | Solide : hôtes autorisés, limites, dernière bonne réponse conservée | Étendue |
| Politique de sécurité (CSP) stricte, texte jamais transformé en HTML | Bonne | Gardée sans exception |
| Recherche d'IOC dans le navigateur, par tranches d'empreintes | Bonne, confidentielle | Gardée, étendue à plusieurs indicateurs |
| Rubrique Monde, français et anglais, identité algérienne | Complètes | Gardées |

## 2. Défauts relevés

| Défaut mesuré | Conséquence | Correction |
| --- | --- | --- |
| Aucun des 384 incidents de presse n'avait de secteur | Filtre par secteur inutilisable | Secteur donné par la source, sinon lu dans le nom quand il ne laisse pas de doute |
| Tous les incidents avaient la même gravité | Tri sans intérêt | Règle fondée sur l'arrêt de service et le secteur |
| Titres réduits à un nom, pages d'erreur prises pour des titres | Fiches illisibles | Titres reconstruits ou remplacés par le nom de la victime |
| Podcasts et tutoriels de SANS ISC comptés comme alertes | Faux signaux | Écartés |
| 63 actualités sur 215 sans sujet cyber reconnu | Bruit | Marquées « contexte », jamais comptées ni montrées comme une alerte |
| Une entreprise mexicaine placée au Monténégro | Carte fausse | Domaine national vérifié |
| Failles sans versions, vecteur, exploit public ni correctif | Impossible de décider | Quatre sources ajoutées |
| Aucune notion de priorité | Gravité prise pour une urgence | Gravité, confiance et priorité séparées |
| 13 entrées de menu, pas de recherche globale | Navigation lente | 9 rubriques, une recherche sur tout le site |
| Cinq états de source, dont un seul pour « ne répond plus » | Santé peu lisible | Sept états calculés d'après la dernière réponse |
| Aucun export STIX, CSV sur une seule page | Pas d'usage professionnel | CSV et JSON partout, STIX 2.1 là où il a un sens |
| Le DNS de Google (`8.8.8.8`) signalé avec 88 de confiance, car cité dans un rapport | Risque de blocage à tort | Listes d'alerte de MISP : 23 citations écartées |
| Aucune exécution planifiée par GitHub ce jour-là | Données figées sans intervention | Chaque collecte lance la suivante tant que le calendrier de GitHub ne répond pas ; l'âge des données est toujours affiché |
| Une collecte entière échouait quand la forme d'une donnée gardée changeait | Mise à jour bloquée | La source est relue aussitôt quand son connecteur change de forme |

## 3. Ce qui a été construit

| Demande | Résultat |
| --- | --- |
| Accueil | Cinq chiffres avec période, source, définition, évolution et courbe de 30 jours ; planisphère animé ou globe à dix couches ; alertes récentes filtrables ; tendances, secteurs, groupes, derniers rapports ; à corriger d'abord ; incidents confirmés ; Afrique et Maghreb ; état des sources |
| Incidents | Confirmé, rapporté, revendiqué et officiel séparés ; filtres par secteur, pays, gravité, confiance, priorité ; techniques et indicateurs liés |
| Rançongiciels | 7, 30 et 90 jours, comparaison de quatre groupes, fiche par groupe |
| Vulnérabilités | Priorité P1 à P4 avec ses raisons, versions, vecteur, EPSS, KEV, liste européenne, exploit public, correctif, délai CISA |
| IP et IOC | Jusqu'à 200 indicateurs à la fois, opérateur, relations |
| Acteurs | Graphe entre groupes, campagnes, outils, failles et indicateurs |
| Nouveaux modules | Malware, campagnes, matrice ATT&CK (entreprise et ICS), systèmes industriels, chaîne d'approvisionnement, Afrique et Maghreb |
| Rapports | Sur mesure : 24 heures, 7 ou 30 jours ; monde, Maghreb, Afrique, industrie, pays ou secteur ; faits, interprétation et limites séparés ; PDF par l'impression, CSV, JSON, STIX 2.1 |
| Tendances | Par jour, semaine et mois, période précédente, secteurs, pays, groupes, industrie, enquêtes |
| Sources | Sept états, dernière réussite, dernière erreur, type, licence, accès, rythme |

## 4. Règles gardées

- Une adresse située dans un pays n'accuse pas ce pays. Aucune attribution n'est déduite d'une adresse.
- Une revendication reste une revendication tant que rien ne la confirme. Elle ne devient jamais un indicateur STIX.
- Aucun arc sans origine et destination publiées.
- Un relevé périodique n'est jamais appelé temps réel.
- Une source non connectée est montrée comme telle.
- Le site ne bloque aucune adresse et le dit.

## 5. Limites connues

- La plupart des attaques ne sont jamais rendues publiques. L'Afrique et le Maghreb sont sous-couverts par les sources ouvertes : peu d'événements ne veut pas dire peu d'attaques.
- Le secteur lu dans un nom peut être faux ; il est signalé comme tel.
- SOCRadar, GreyNoise et VirusTotal ne sont pas connectés : contrat ou clé payante. ThreatFox, URLhaus, MalwareBazaar, OTX, AbuseIPDB et Cloudflare Radar sont prêts et attendent une clé gratuite.
- L'historique des adresses attaquantes commence avec la collecte de ce site.
- GitHub n'assure pas l'heure de ses tâches planifiées. Le relais entre collectes s'arrête si GitHub Actions s'arrête.
- La courbe des IP malveillantes commence le jour où le site a commencé à les compter.
