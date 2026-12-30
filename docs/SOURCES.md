# Sources et licences

Fichier produit par `node scripts/sources.mjs` à partir des connecteurs. L'état réel de chaque source (dernière réponse, erreurs, disponibilité) est public sur la page **Sources** du site et dans `v1/health.json`.

## Connectées, sans clé (21)

| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |
| --- | --- | --- | --- | --- |
| [blocklist.de](https://www.blocklist.de/en/index.html) | attack | Free, attribution | 1 h | api.blocklist.de |
| [SANS ISC / DShield](https://isc.sans.edu/) | attack | CC BY-NC-SA 4.0 | 3 h | isc.sans.edu |
| [ransomware.live](https://www.ransomware.live/) | ransom | Free API, attribution | 10 min | api.ransomware.live |
| [ransomware.live (press)](https://www.ransomware.live/) | incident | Free API, attribution | 30 min | api.ransomware.live |
| [ransomware.live (groups)](https://www.ransomware.live/) | actor | Free API, attribution | 24 h | api.ransomware.live |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | vuln | CC0 1.0 | 1 h | www.cisa.gov, raw.githubusercontent.com |
| [NIST NVD](https://nvd.nist.gov/) | vuln | Public domain (US) | 2 h | services.nvd.nist.gov |
| [NIST NVD (KEV)](https://nvd.nist.gov/) | vuln | Public domain (US) | 12 h | services.nvd.nist.gov |
| [FIRST EPSS](https://www.first.org/epss/) | vuln | Free use with attribution | 12 h | api.first.org |
| [CERT-FR (ANSSI)](https://www.cert.ssi.gouv.fr/) | advisory | Licence Ouverte 2.0 | 1 h | www.cert.ssi.gouv.fr, www.cert.cyber.gouv.fr, cert.cyber.gouv.fr |
| [CISA](https://www.cisa.gov/news-events/cybersecurity-advisories) | advisory | Public domain (US) | 1 h | www.cisa.gov |
| [SANS ISC (diaries)](https://isc.sans.edu/) | advisory | CC BY-NC-SA 4.0 | 2 h | isc.sans.edu |
| [C2IntelFeeds](https://github.com/drb-ra/C2IntelFeeds) | c2 | CC BY-NC-SA 4.0 | 6 h | raw.githubusercontent.com |
| [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) | phishing | MIT | 12 h | raw.githubusercontent.com |
| [IPsum](https://github.com/stamparm/ipsum) | reputation | Unlicense | 24 h | raw.githubusercontent.com |
| [TweetFeed](https://github.com/0xDanielLopez/TweetFeed) | ioc | CC0 1.0 | 30 min | raw.githubusercontent.com |
| [Cisco Talos](https://github.com/Cisco-Talos/IOCs) | report | CC0 1.0 | 12 h | codeload.github.com |
| [Palo Alto Unit 42](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel) | report | GPL-3.0 | 12 h | codeload.github.com |
| [ESET Research](https://github.com/eset/malware-ioc) | report | BSD 2-Clause | 12 h | codeload.github.com |
| [MITRE ATT&CK](https://attack.mitre.org/) | actor | ATT&CK Terms of Use, © The MITRE Corporation | 7 j | raw.githubusercontent.com |
| [MISP Galaxy](https://github.com/MISP/misp-galaxy) | actor | CC0 1.0 | 7 j | raw.githubusercontent.com |

## Prêtes, en attente d'une clé gratuite (5)

Rien n'est lu et rien n'est affiché comme connecté tant que la clé n'existe pas.

| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |
| --- | --- | --- | --- | --- |
| [Cloudflare Radar](https://radar.cloudflare.com/security) | flow | CC BY-NC 4.0 | 1 h | api.cloudflare.com |
| [abuse.ch ThreatFox](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | threatfox-api.abuse.ch |
| [abuse.ch URLhaus](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | urlhaus-api.abuse.ch |
| [abuse.ch MalwareBazaar](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | mb-api.abuse.ch |
| [AlienVault OTX](https://otx.alienvault.com/) | report | OTX terms of use | 2 h | otx.alienvault.com |

## Écrites, jamais essayées contre le vrai service (4)

Éteintes par défaut. La variable `EXTRA_FEEDS=1` les allume ; la page Sources dit alors si elles répondent.

| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |
| --- | --- | --- | --- | --- |
| [CERT-EU](https://cert.europa.eu/) | advisory | Title and link only | 2 h | cert.europa.eu |
| [Microsoft Security](https://www.microsoft.com/en-us/security/blog/) | advisory | Title and link only | 2 h | www.microsoft.com |
| [Google Threat Intelligence](https://cloud.google.com/blog/topics/threat-intelligence) | advisory | Title and link only | 2 h | cloudblog.withgoogle.com, cloud.google.com |
| [FortiGuard Labs](https://www.fortiguard.com/) | advisory | Title and link only | 2 h | www.fortiguard.com, fortiguard.fortinet.com |

## Non connectées, et pourquoi (4)

| Source | Raison |
| --- | --- |
| [SOCRadar](https://socradar.io/) | accès payant, et ses conditions interdisent la copie de ses pages |
| [GreyNoise](https://www.greynoise.io/) | répond adresse par adresse, avec un quota trop faible pour une plateforme publique |
| [Kaspersky Cyberthreat Map](https://cybermap.kaspersky.com/) | flux interne : le reprendre serait un détournement |
| [OpenPhish](https://openphish.com/) | ses conditions interdisent la reprise des données |

Plusieurs licences (SANS ISC, C2IntelFeeds, Cloudflare Radar, abuse.ch) réservent l'usage **non commercial** : pas de publicité ni de revente sans leur accord.
