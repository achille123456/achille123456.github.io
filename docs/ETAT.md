# Tellurion : état réel, architecture et limites

Mis à jour le 31 décembre 2026. Une ligne n'est dite **OPÉRATIONNELLE** que si un essai automatique la couvre et qu'elle a été vue sur le site publié.

| Mot | Sens |
| --- | --- |
| OPÉRATIONNEL | marche avec de vraies données, essayé |
| PARTIEL | marche, mais ne couvre pas tout ce qui était demandé ; le manque est écrit |
| EN ATTENTE | demande une clé, un serveur ou une décision |
| ÉCARTÉ | ne sera pas fait, par choix |

Rien n'est en mode DÉMO, sauf l'exemple de la page SBOM, présenté comme tel.

## 1. État par partie

| Partie | État | Ce qui marche, ce qui manque |
| --- | --- | --- |
| 1 Centre de commandement | OPÉRATIONNEL | 13 indicateurs, indice par axes, chronologie filtrable |
| 2 Carte mondiale | OPÉRATIONNEL | plan et globe, neuf couches, signaux d'attaque, périodes, année rejouée, liste lisible au clavier sous la carte. La couche « Trafic d'attaque » n'existe pas tant que sa source n'est pas branchée. Pas de trait d'un pays à un autre : voir § 3 |
| 3 Acteurs | OPÉRATIONNEL | dix catégories avec leur raison, fiche, activité sur 90 jours, graphe. Les groupes dont la fiche ne dit rien restent sans catégorie |
| 4 Incidents | PARTIEL | statut, source, chronologie, liens. La fiche complète (vecteur, impact) dépend de ce que l'article publie |
| 5 Dark Web Leak Monitor | OPÉRATIONNEL | deux suivis croisés ; jamais de fichier volé ni d'adresse criminelle |
| 6 Laboratoire d'IOC | OPÉRATIONNEL | recherche par empreinte, pivots, CSV, JSON, STIX |
| 7 Malwares et botnets | OPÉRATIONNEL | fiches, familles, évolution année par année depuis 2013 |
| 8 Serveurs de commande | OPÉRATIONNEL | page à part : pays d'hébergement, réseaux, arrivées et départs |
| 9 à 11 Vulnérabilités, zero-day, phishing | OPÉRATIONNEL | |
| 12 Chaîne d'approvisionnement, SBOM | PARTIEL | paquets malveillants de 60 jours et failles exploitées ; pas toutes les failles ordinaires |
| 13 à 15 Cloud, OT, mobile, IoT, IA | OPÉRATIONNEL | |
| 16 Secteurs, pays, Algérie | PARTIEL | huit secteurs sur les douze demandés : éducation et technologie restent à faire, la défense est confondue avec l’État et la pharmacie avec la santé dans les listes ; page Algérie avec toutes les revendications connues, la première de 2020, la conduite à tenir après une attaque, les organismes et les textes de loi. Pas de média algérien : aucun de ceux étudiés n'autorise la reprise de façon sûre |
| 17 Surface d'attaque | PARTIEL | passif seulement, dans le navigateur |
| 18 ATT&CK | OPÉRATIONNEL | |
| 19 Corrélation | OPÉRATIONNEL | chaque lien porte source, nature et confiance |
| 20 Copilot | OPÉRATIONNEL | réponses calculées sur les données et citées. Pas de modèle de langage : EN ATTENTE d'une clé et d'un serveur |
| 21 Rapports | OPÉRATIONNEL | 16 modèles, PDF, PowerPoint, Word, HTML, CSV, JSON, STIX |
| 22 Alertes et veille | PARTIEL | dans le navigateur. Courriel et webhooks EN ATTENTE d'un serveur |
| 23 Répertoire des sources | ÉCARTÉ | le registre est dans `docs/SOURCES.md` ; la page publique a été retirée à la demande du propriétaire |
| 24 Collecte | PARTIEL | 52 connecteurs, reprise, dernière bonne réponse gardée, historique. Toutes les 10 minutes au mieux : ce n'est pas de l'instantané |
| 25 Qualité des données | PARTIEL | confiance, corroboration, fraîcheur, statuts ; les neuf statuts demandés ne sont pas tous distingués |
| 26 à 28 Design, animations, usage | OPÉRATIONNEL | menu par familles, animations coupées sur demande ou selon le réglage du système. Menu repliable, tableau de bord à composer et modes d'affichage : écartés, le périmètre est figé |
| 29 API | OPÉRATIONNEL | fichiers publics documentés ; webhooks EN ATTENTE d'un serveur |
| 30 Sécurité | OPÉRATIONNEL | voir `docs/SECURITY.md` ; aucun site n'est inviolable |
| 32 Performance | OPÉRATIONNEL | voir `docs/SECURITY.md` § 7 ; mesurée sans carte graphique, où la 3D pèse le plus |
| 33 Arabe, français et anglais | OPÉRATIONNEL | l'arabe aussi, écrit de droite à gauche. Les titres d'articles et les descriptions des sources restent dans leur langue |

## 2. Ransomwares : ce qui est compté

- Douze derniers mois : relus toutes les 10 minutes. Depuis 2013 : fichiers annuels du même projet ouvert, relus chaque mois, pour qu'un nom retiré là-bas le soit aussi ici.
- Au premier passage, le 31 décembre 2026 : 35 092 revendications, dont 11 453 sur douze mois.
- Les années passées ne sont jamais ajoutées aux chiffres de l'année. Les organisations d'Algérie citées par des criminels ou par la presse ne sont ni publiées, ni comptées, ni gardées (`pipeline/quiet.mjs`), même quand la liste et le nom de domaine se contredisent sur le pays ; les descriptions de groupes qui en nomment une et les sites en `.dz` des listes de phishing sont retirés aussi. Aucun opérateur algérien n’est nommé à côté d’une adresse, et aucune marque algérienne n’est suivie dans le phishing ; la page légale le dit, et aucun « 0 » ne laisse croire qu'il ne s'est rien passé.
- Pays : le domaine national d'abord, puis la liste, puis une phrase qui dit sans ambiguïté où est le siège. `pipeline/corrections.json` garde les erreurs corrigées, avec leur preuve.
- SOCRadar n'est pas recopié : ses conditions interdisent la collecte automatique et la redistribution. Comparaison faite à la main le 31 décembre 2026 : sur ses 100 dernières revendications, 7 manquaient ici, dont une postérieure à notre relevé. Sur les 5 victimes qu'il range en Algérie, une est au Pakistan et une au Chili.

## 2 bis. Incidents de presse : la même règle partout

Un incident compte le jour où la presse le raconte, si l'attaque avait alors moins de 75 jours (`timely`, dans `pipeline/situation.mjs`). L'accueil, la situation, les analyses et les courbes suivent cette règle. Les chiffres « 30 jours » sont comptés à l'heure près (`two`, dans `series.json`), pas en jours entiers.

## 2 ter. Page Algérie : d'où viennent les règles citées

Lues dans l'édition française du Journal officiel le 31 décembre 2026 : loi 04-15 (n° 71 de 2004), loi 09-04 (n° 47 de 2009), loi 18-07 (n° 34 de 2018), loi 25-11 (n° 48 de 2025, article 45 bis 8 pour les cinq jours), décret 25-321 (n° 87 de 2025), décret 26-07 (n° 4 de 2026). À relire quand un texte change. Aucun montant ni durée de peine n'est donné : ils ont pu être modifiés depuis. Aucun numéro de téléphone, à la demande du propriétaire. Le portail de l'ANPDP ne répondait pas depuis nos outils le jour de la rédaction : son adresse vient des moteurs de recherche.

## 3. Les signaux d'attaque de la carte

Chacun est un fait publié sur la période choisie, rejoué en boucle.

| Mouvement | Fait | Connu | Inconnu |
| --- | --- | --- | --- |
| tombe, rouge | victime citée par un groupe de ransomware | pays touché | origine |
| tombe, orange | attaque relatée par la presse | pays touché | origine |
| monte, vert, gris, rose ou violet | machine signalée : attaque, exploration, phishing, serveur de commande | pays de l'adresse | cible |

Aucun trait ne relie deux pays, faute de source gratuite qui le publie. Le connecteur Cloudflare Radar est prêt : avec sa clé gratuite dans les secrets de GitHub Actions, la couche « Trafic d'attaque » apparaît et s'allume seule.

## 4. Règles de calcul communes

- Une seule horloge : les périodes de 24 h, 7, 30 et 365 jours glissent à partir de la dernière collecte, dans les trois langues et sur toutes les pages. Les rapports hebdomadaires et mensuels suivent le calendrier.
- Incidents : comptés à la date de publication de l'article, si l'attaque est récente. Revendications : à la date de leur découverte.
- Gravité d'une revendication : la même partout. « Critique » seulement si une source autre que les criminels en parle.
- Un second suivi de revendications est lu depuis octobre 2026. Les pages le disent, car il explique une partie de la hausse.
- Un service partagé (hébergement gratuit, dépôt de fichiers, DNS public), un nom de fichier ou une ligne de code cités dans un rapport ne deviennent jamais un indicateur.
- Chaque faille exploitée et chaque groupe de ransomware a sa page fixe, en trois langues, faite à la construction du site. La page d'un groupe donne des chiffres et ne nomme aucune victime : une description qui en cite une n'est pas affichée. La fiche interactive renvoie vers cette page au bout de deux jours, le temps que le site soit reconstruit.

## 5. Architecture

```
sources ouvertes ──> GitHub Actions (toutes les 10 min) ──> branche live (fichiers JSON)
                     lecture bornée, tri, corrélation              │
branche source ──> contrôles (4 navigateurs et code)               │
       └────────> construction du site ──> branche main ──> GitHub Pages ──> navigateur
```

Coût : 0 €. Le site est fait de fichiers : aucun serveur à pirater, mais ni compte, ni courriel, ni flux instantané.

| Pour obtenir | Il faudrait |
| --- | --- |
| courriels, webhooks, comptes | un petit serveur et une base |
| flux instantané | un serveur toujours allumé, et des sources qui poussent leurs données |
| Copilot en langage libre | une clé de modèle, gardée par un serveur |

Limite connue : la publication automatique du site, toutes les trois heures environ, n'attend pas la fin des contrôles en ligne.
