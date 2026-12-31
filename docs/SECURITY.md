# Sécurité : modèle de menaces, contrôles, tests, risques restants

30 décembre 2026. **Aucun site n'est invulnérable, celui-ci non plus.** Ce document dit ce qui a été cherché, trouvé, corrigé, et ce qui reste.

Signaler un problème : onglet **Security → Report a vulnerability** du dépôt public (à activer une fois dans Settings → Code security), ou une *issue* s'il n'y a rien de sensible à dire.

## 1. Ce qui est protégé, et de qui

| Bien | Menace réaliste | Réponse principale |
| --- | --- | --- |
| Visiteurs | Code injecté par un texte de criminel ou une source piratée | Texte jamais transformé en HTML, CSP stricte, nettoyage à la collecte |
| Visiteurs | Clic sur un site malveillant | Indicateurs désarmés, sans lien ; adresses `.onion` supprimées |
| Analystes | Fuite de ce qu'ils cherchent | Seuls 2 caractères d'une empreinte SHA-256 partent, soit 1 tranche sur 256 |
| Véracité | Source piratée, coupée ou vide | Dernière bonne réponse gardée, chute suspecte refusée, état public |
| Personnes citées | Nom d'un particulier publié par des criminels | Noms probables de particuliers cachés, retrait sur demande |
| Clés d'API | Fuite dans le code, les journaux, les pages | Secrets chiffrés, une seule tâche les voit, effacés des erreurs, Gitleaks |
| Dépôt | Paquet ou action piratés | Versions figées, actions épinglées par empreinte, scripts d'installation coupés, droits séparés |
| Disponibilité | Saturation | Fichiers statiques sur le CDN de GitHub, aucun serveur à nous |

Ce qui n'existe pas ne peut pas être attaqué : ni compte, ni mot de passe, ni base de données, ni formulaire envoyé, ni cookie, ni interface d'administration. L'administration, c'est GitHub : **la double authentification du compte propriétaire est le contrôle le plus important de tout le projet.**

## 2. Contrôles

**Collecte** (`pipeline/net.mjs`, `clean.mjs`) : https seulement, liste d'hôtes par connecteur, redirections suivies une à une et refusées hors liste, clé jamais transmise à un autre hôte, délai et taille maximaux, archives lues en mémoire avec limites, entités XML ignorées, caractères de contrôle et de changement de sens retirés, adresses privées refusées, schéma vérifié avant écriture, écriture à côté puis échange.

**Pages sur les menaces** : `default-src 'none'`, aucun script ni style en ligne, Trusted Types sans aucune politique autorisée, aucun fichier d'un autre site, polices et images locales, `rel="noopener noreferrer"`.

**Rubrique Monde** : elle a besoin de caméras et de flux publics lus par le navigateur. Sa politique est donc plus large, mais nommée hôte par hôte : aucun script extérieur, cadres limités à `youtube-nocookie.com`, Trusted Types interdits de la même façon. Les agences et YouTube voient l'adresse IP du visiteur sur ces pages, et seulement là.

**Chaîne** : un job sans paquet externe pour les clés, un job sans droit de publier pour les paquets, un job sans paquet pour publier. Dépendances du site livré : aucune bibliothèque JavaScript, tout le code envoyé au navigateur est dans ce dépôt.

**Conservation** : événements 45 jours, revendications 12 mois, indicateurs selon leur âge et leur source ; une sauvegarde par jour. Aucune donnée sur les visiteurs. Toute action d'administration laisse une trace dans l'historique Git et le journal de GitHub.

## 3. Failles trouvées et corrigées pendant ces travaux

| Gravité | Trouvé | Corrigé | Vérifié par |
| --- | --- | --- | --- |
| Moyenne | Un texte piégé bloquait la collecte plus de deux minutes (expressions régulières au coût quadratique, dont une ajoutée pendant les travaux) | Analyse réécrite en temps linéaire | « no text can stall the collection » |
| Moyenne | L'annonce d'un groupe, prise pour une victime, amenait une adresse `.onion` dans les données publiques | Annonces écartées, mots contenant `.onion` supprimés de tout texte | « public data holds no onion address » |
| Moyenne | Noms de possibles particuliers et noms masqués publiés tels quels | Cachés, comptés sans être nommés | « masked names and possible private persons are not shown » |
| Faible | Une réponse tronquée d'une source remplaçait la bonne | Refusée cinq fois de suite avant d'être crue | « a list that suddenly shrinks… » |
| Faible | Une source piratée pouvait faire publier un lien vers une adresse IP ou un nom local, qui vise le réseau du visiteur s'il clique | Refusés, comme toute adresse contenant `.onion` | « a compromised provider cannot slip… » |
| Faible | Des champs stricts (groupe, secteur, vecteur, identifiants MITRE) acceptaient n'importe quel texte. Aucun code ne s'exécutait, mais le site aurait affiché le message d'un pirate | Forme exacte exigée | même test |
| Faible | Une petite liste vidée d'un coup était crue | Refusée cinq fois, comme les grandes | « a list that suddenly shrinks… » |
| Faible | Le jeton d'écriture restait sur le disque pendant l'étape qui lit les sources | Donné à la seule étape qui enregistre | zizmor |
| Faible | Lien vers une page inexistante pour certains territoires | Page créée pour chaque territoire présent | « no broken internal link » |
| Faible | Un pays saisi à tort dans la source restait dans les mois déjà archivés | Domaine national vérifié à chaque construction | « the national domain of a victim… » |
| Faible | Rubrique Monde : la copie locale des événements était affichée sans vérifier sa forme | Forme, bornes et liens vérifiés | « world pages with poisoned feeds » |
| Moyenne | Une donnée gardée sous une ancienne forme arrêtait toute la collecte | Source relue dès que la forme change | « a source is read again at once… » |
| Moyenne | Des adresses inoffensives (`8.8.8.8`) signalées parce que citées dans un rapport | Listes d'alerte de MISP appliquées | tests de corrélation |
| Moyenne | Des services partagés (`render.com`, `nodejs.org`), des noms de fichiers (`cmd.exe`) et des lignes de code cités dans des rapports sortaient comme indicateurs dans les fichiers STIX, MISP et SIEM : les bloquer aurait coupé des services légitimes | Écartés à la source ; une page piégée hébergée chez eux reste un indicateur | « a shared service, a file or a line of code… » |
| Faible | Le compteur de visites, s'il est activé, aurait pu recevoir l'adresse d'une page interne avec sa recherche | Seule l'origine d'un site extérieur est transmise | relecture ; le compteur est éteint sur le site publié |
| Faible | « Tout effacer » laissait des réglages et les dernières questions dans le navigateur | Tout est effacé | « erase everything leaves nothing in the browser » |
| Faible | Le filtre des liens dangereux remplaçait le fichier exporté par la page elle-même | Liens `blob:` créés par le site acceptés pour les seuls exports | « every download holds the data it announces » |
| Faible | Un texte de source pouvait devenir une formule à l'ouverture du CSV dans un tableur | Cellules désamorcées | même test |
| Accessibilité | Contrastes, ordre des titres, cibles trop petites, liens reconnaissables à la seule couleur | Corrigés | axe, sur chaque page, bureau et téléphone |

## 4. Tests

| Test | Où | Résultat |
| --- | --- | --- |
| Unitaires, intégration, injections, redirections, clés, pannes, charge (10 fois le volume réel) | `npm test` | voir § 7 |
| Chaque page, trois langues, deux tailles, axe, clavier, données hostiles, données absentes, sans WebGL | `npm run e2e` | voir § 7 |
| Attaque du site dans un navigateur : textes remplacés par du code, mauvais types, clés et adresses piégées, avec et sans CSP | `npm run attack` | voir § 7 |
| Tâches GitHub | zizmor, à la main | voir § 7 |
| Analyse du code | CodeQL (`security-extended`), Semgrep | voir § 7 |
| Secrets dans tout l'historique | Gitleaks | voir § 7 |
| Dépendances | npm audit, signatures, Dependabot, SBOM CycloneDX | voir § 7 |
| Analyse dynamique | OWASP ZAP sur une copie locale | voir § 7 |

Aucun test n'a visé un site tiers, ni l'infrastructure de GitHub.

## 5. Référentiels

| OWASP Top 10 | Situation |
| --- | --- |
| Contrôle d'accès | Sans objet dans l'application : tout est public et en lecture seule. Écriture : droits GitHub |
| Mauvaise configuration | CSP dans la page ; en-têtes HTTP impossibles chez cet hébergeur (§ 6) |
| Chaîne d'approvisionnement | Versions figées, empreintes, audit, signatures, SBOM |
| Cryptographie | HTTPS imposé par GitHub sur `github.io` ; aucun secret stocké côté client |
| Injection | Aucune construction de HTML à partir de texte, vérifié par un test sur le code |
| Conception | Ce document ; confiance et provenance affichées partout |
| Authentification | Sans objet dans l'application ; GitHub avec double authentification pour l'administration |
| Intégrité | Schéma, liste d'hôtes, refus des chutes suspectes, sauvegarde |
| Journalisation | Journal de chaque collecte, sans clé ni adresse ; état dans `v1/health.json` |
| Conditions exceptionnelles | Panne, lenteur, réponse vide ou infinie testées |

**OWASP API Top 10** : l'API est un ensemble de fichiers. Les risques d'autorisation, d'authentification et d'épuisement des ressources côté serveur sont sans objet. Restent la consommation d'API tierces (liste d'hôtes, limites, validation) et l'inventaire (docs/SOURCES.md).

**OWASP ASVS** : exigences de niveau 1 passées en revue pour l'encodage, la validation, les communications, la configuration et les dépendances. Les chapitres sur les sessions, les mots de passe et les fichiers envoyés sont sans objet. Écart connu : en-têtes HTTP. Il s'agit d'une auto-évaluation, pas d'un audit indépendant.

## 6. Risques restants

1. **Compte GitHub du propriétaire.** Qui le prend prend le site. Activer la double authentification et une clé d'accès.
2. **Pas d'en-têtes HTTP à nous.** GitHub Pages ne permet ni `X-Frame-Options` ni `frame-ancestors` : un autre site peut afficher le nôtre dans un cadre. Effet limité, car il n'y a aucune action sensible à faire cliquer. Pas non plus de pare-feu applicatif réglable. Un domaine derrière Cloudflare apporterait les deux.
3. **Une source peut se tromper ou être piratée** sans que cela se voie. Une adresse innocente peut figurer sur une liste. D'où la confiance, la date et la source affichées, et le conseil de vérifier avant de bloquer.
4. **Des noms viennent de criminels.** Certaines revendications sont fausses. Elles sont présentées comme telles, mais une entreprise citée à tort peut demander un retrait.
5. **Filtre des particuliers imparfait.** Il repose sur la forme du nom. Un cas peut lui échapper.
6. **Retards.** Les tâches planifiées de GitHub peuvent être en retard ou suspendues. L'âge des données est affiché.
7. **Deux caractères d'empreinte** restent visibles de GitHub à chaque recherche, avec l'adresse IP du visiteur : cela n'identifie pas l'indicateur, mais dit qu'une recherche a eu lieu.
8. **Dépendances de construction.** Un paquet piraté pourrait modifier les pages à la construction. Il ne verrait aucune clé.

## 7. Derniers résultats

Relevés du 31 décembre 2026, sur le code publié ce jour-là, par les serveurs de GitHub (onglet **Actions → Security**, consultable par tous) et, quand c'est écrit, en local :

| Contrôle | Résultat |
| --- | --- |
| Tests unitaires, intégration, sécurité, charge | 163 réussis sur 163 |
| Attaque du site (Chromium), rubrique Monde comprise | 11 essais sur 11 sans effet, avec et sans la CSP : textes, liens et types piégés sur chaque page. Aucun code exécuté, aucune requête vers l'extérieur |
| Sources piratées, simulées à la main : environ un texte sur sept piégé dans les vraies réponses de 21 sources (archives d’ESET, Talos et Unit 42 exclues ; les flux de presse, ajoutés depuis, ne sont couverts que par les tests automatiques) | Aucune balise ni lien exécutable publié. Des pièges restent dans des champs de texte libre (noms, titres, descriptions) et s'affichent comme du texte |
| Serveurs hostiles, simulés à la main : redirection vers un réseau interne, réponse sans fin, bombe de décompression, JSON imbriqué 200 000 fois | Aucune donnée retenue, aucune redirection suivie, aucune clé dans les messages. Une réponse vide mais bien formée est acceptée au premier passage |
| zizmor | 0 signalement au niveau normal, après correction de trois avis moyens |
| Navigateurs réels | 44 parcours sur 44 dans Chromium, Edge, Firefox et WebKit (le moteur de Safari) |
| Mise en page, en local | 91 pages à 8 largeurs, de 320 à 1920 px : 728 contrôles, aucun débordement une fois la page redessinée |
| Vie privée, en local | 36 pages : aucun cookie, aucun hôte tiers contacté hors rubrique Monde, aucune saisie envoyée |
| CodeQL `security-extended` | 0 alerte |
| Semgrep | 0 alerte (62 règles, 297 fichiers) |
| Gitleaks | 0 secret du projet dans l'historique ni dans le site construit. Deux fichiers de la branche de données citent des adresses d'attaquants contenant des jetons (rapports publics de Talos et d'Unit 42) : exclus de l'analyse, eux seuls |
| npm audit | 0 vulnérabilité connue ; signatures des paquets vérifiées |
| OWASP ZAP (exploration passive de la copie locale, 983 adresses) | 0 échec, 61 contrôles passés. Une note : une directive de la CSP sans repli, `frame-ancestors`, que cet hébergeur ne permet pas (§ 6.2). Six contrôles sont écartés d'avance, avec leur raison dans la configuration |

Performances, mesurées avec Lighthouse sur la copie locale. Sans 3D : accueil 98 sur ordinateur et 98 sur téléphone simulé, autres pages essayées de 92 à 100 ; accessibilité et référencement 100, bonnes pratiques 100 (92 sur la rubrique Monde, dont les hôtes tiers étaient bloqués pendant l'essai). Avec la 3D calculée par le processeur, faute de carte graphique : accueil autour de 60 à 65. Aucune mesure n'a pu être faite avec une vraie carte graphique. Ce sont des mesures de laboratoire, pas des relevés de visiteurs.

Serveur TAXII (`tools/taxii.mjs`) : il ne tourne pas sur le site mais chez celui qui le lance. Il n'écoute que la machine locale, ne connaît que la lecture, n'écrit rien sur le disque et ne prend aucun chemin de fichier dans l'adresse demandée. Il n'a ni mot de passe ni HTTPS : l'ouvrir à un réseau demande un proxy devant lui.

ZAP a été lancé en mode passif : il observe les réponses, il n'attaque pas. Les attaques ont été rejouées par nos propres tests (injections, redirections, réponses infinies, bombes XML, noms piégés). Aucun test d'intrusion n'a été mené par un tiers indépendant.
