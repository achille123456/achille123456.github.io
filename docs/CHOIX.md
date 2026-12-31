# Tellurion : choix de conception de décembre 2026

Document historique. L'état actuel est dans `docs/ETAT.md`.

L'audit a été écrit avant tout changement, le 30 décembre 2026, à partir du code (commit d527464) et des données du soir. Le § 6 dit ce qui est livré.

## 1. Ce qui marchait déjà et devait rester

| Domaine | État |
| --- | --- |
| Collecte | 48 sources sans clé, liste d'hôtes autorisés, dernière bonne réponse gardée, santé de chaque source publiée |
| Vulnérabilités | KEV, NVD, EPSS, CVSS, SSVC, EUVD, Metasploit, Exploit-DB, versions, P1 à P4 avec leurs raisons |
| Indicateurs | 56 000 valeurs, recherche par empreinte dans le navigateur, par lot, CSV, JSON, STIX |
| Acteurs | 1 110 fiches (ATT&CK et MISP) |
| Campagnes, ATT&CK, malwares, OT, chaîne d'approvisionnement, Afrique, Maghreb, Algérie | pages dans les deux langues |
| Rapports | rapport sur mesure par zone et par période, PDF par l'impression, CSV, JSON, STIX |
| Sécurité | CSP stricte sans code en ligne, types de confiance, aucun HTML construit à partir d'un texte, essais avec données hostiles |

## 2. Ce qui manquait

| Besoin | Écart constaté |
| --- | --- |
| Corrélation | des liens existaient, dispersés dans sept fichiers, sans source, date ni confiance |
| Indicateurs | ni niveau de risque, ni fraîcheur, ni pivot, ni export d'une fiche |
| Acteurs | ni chronologie, ni victimes, ni infrastructure |
| Vulnérabilités | bulletins de l'éditeur mêlés aux autres liens, pas de liste des preuves |
| Alerte précoce, secteurs | aucune page |
| Rapports | un seul modèle, ni résumé exécutif, ni diapositives |
| Interopérabilité | rien de documenté, aucune relation en STIX, ni MISP, ni TAXII, ni SIEM |

Défaut trouvé en chemin : `1.2.3.4`, une adresse d'exemple, figurait parmi les serveurs de commande.

## 3. Règles de chaque module

1. Un lien n'existe que si une source l'écrit, ou si deux sources donnent le même nom ou le même indicateur. Les cas ne sont jamais montrés de la même façon : **documenté**, **revendiqué par des criminels**, **rapprochement**.
2. Chaque lien porte sa source, sa date et sa confiance. Pas de date dans la source : pas de date affichée.
3. Un serveur qui fait tourner un outil n'est jamais présenté comme appartenant à un groupe qui utilise cet outil.
4. Rien, sur le site, ne contacte un indicateur. Les registres (WHOIS, RDAP) sont ouverts par le lecteur.
5. Une intégration n'est dite en état de marche qu'après un essai avec l'outil cité à côté.

## 4. Ce qui dépend d'autre chose

| Fonction | Dépendance | Choix |
| --- | --- | --- |
| TAXII 2.1 | un serveur qui répond, impossible sur un hébergement de fichiers | `tools/taxii.mjs`, à lancer chez soi, sans dépendance |
| WHOIS, DNS passif | les registres interdisent la republication ; le DNS passif demande une clé payante | liens vers les registres, ouverts par le lecteur |
| ThreatFox, URLhaus, MalwareBazaar, OTX, AbuseIPDB, Cloudflare Radar | clé gratuite | connecteurs prêts, déclarés « en attente d'une clé » ; la clé se range dans les secrets de GitHub Actions, jamais dans le code |
| Alertes par courriel | un serveur et des adresses à protéger | flux Atom et JSON à la place |

## 5. Interopérabilité : ce qui a été essayé

| Format | Essayé avec | Pas essayé |
| --- | --- | --- |
| STIX 2.1 | `stix2-validator` (OASIS) : les trois fichiers, les sept rapports, le graphe, un IOC, un acteur, une campagne sont valides | |
| TAXII 2.1 | `taxii2-client` (OASIS) : les trois collections lues en entier, par pages | ouverture à un réseau |
| MISP | `PyMISP` : manifeste, empreintes et tous les événements relus | import dans un serveur MISP |
| OpenCTI | par les deux premières lignes seulement | un OpenCTI en marche |
| SIEM | CSV et NDJSON relus par des lecteurs standard | Splunk, Elastic, QRadar, Sentinel |
| PowerPoint | `python-pptx` et LibreOffice | PowerPoint de Microsoft |

Défaut trouvé par le validateur et corrigé : les relations STIX portaient une référence réduite au nom de la source, ce que la norme refuse.

## 6. État

| Module | Page | Code |
| --- | --- | --- |
| Corrélation | `/fr/correlation/` | `pipeline/graph.mjs`, `src/client/pages/graph.ts` |
| Laboratoire IOC | `/fr/recherche-ioc/` | `src/client/pages/ioc.ts` |
| Acteurs | `/fr/acteurs-de-menace/` | `src/client/pages/actors.ts` |
| Vulnérabilités | `/fr/vulnerabilites/` | `src/client/pages/vulns.ts` |
| Alerte précoce | `/fr/alerte-precoce/` | `pipeline/warning.mjs` |
| Secteurs et régions | `/fr/secteurs/` | `pipeline/fields.mjs` |
| Fuites et dark web | `/fr/fuites-dark-web/` | `pipeline/leaks.mjs` |
| Fuites vérifiées (Have I Been Pwned, crédit obligatoire) | `/fr/fuites-verifiees/` | `pipeline/connectors/breach.mjs` |
| Rapports | `/fr/rapports/` | `src/client/pages/compose.ts`, `brief.ts`, `src/client/lib/pptx.ts` |
| Interopérabilité | `/fr/api/` | `pipeline/stix.mjs`, `interop.mjs`, `tools/taxii.mjs` |
