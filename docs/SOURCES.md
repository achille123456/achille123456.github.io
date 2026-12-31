# Sources et licences

Fichier produit par `node scripts/sources.mjs` à partir des connecteurs. L'état réel de chaque source (dernière réponse, erreurs, disponibilité) est dans `v1/health.json`.

## Connectées, sans clé (54)

| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |
| --- | --- | --- | --- | --- |
| [blocklist.de](https://www.blocklist.de/en/index.html) | attack | Free, attribution | 1 h | api.blocklist.de |
| [SANS ISC / DShield](https://isc.sans.edu/) | attack | CC BY-NC-SA 4.0 | 3 h | isc.sans.edu |
| [ransomware.live](https://www.ransomware.live/) | ransom | Free API, attribution | 10 min | api.ransomware.live |
| [ransomware.live (yearly files)](https://www.ransomware.live/) | ransom | Free API, attribution | 24 h | data.ransomware.live |
| [RansomLook](https://www.ransomlook.io/) | ransom | CC BY 4.0 | 30 min | www.ransomlook.io |
| [ransomware.live (press)](https://www.ransomware.live/) | incident | Free API, attribution | 30 min | api.ransomware.live |
| [ransomware.live (groups)](https://www.ransomware.live/) | actor | Free API, attribution | 24 h | api.ransomware.live |
| [Have I Been Pwned](https://haveibeenpwned.com/) | breach | CC BY 4.0, visible attribution | 1 h | haveibeenpwned.com |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | vuln | CC0 1.0 | 1 h | www.cisa.gov, raw.githubusercontent.com |
| [NIST NVD](https://nvd.nist.gov/) | vuln | Public domain (US) | 2 h | services.nvd.nist.gov |
| [NIST NVD (KEV)](https://nvd.nist.gov/) | vuln | Public domain (US) | 12 h | services.nvd.nist.gov |
| [FIRST EPSS](https://www.first.org/epss/) | vuln | Free use with attribution | 12 h | api.first.org |
| [CERT-FR (ANSSI)](https://www.cert.ssi.gouv.fr/) | advisory | Licence Ouverte 2.0 | 1 h | www.cert.ssi.gouv.fr, www.cert.cyber.gouv.fr, cert.cyber.gouv.fr |
| [CISA](https://www.cisa.gov/news-events/cybersecurity-advisories) | advisory | Public domain (US) | 1 h | www.cisa.gov |
| [SANS ISC (diaries)](https://isc.sans.edu/) | advisory | CC BY-NC-SA 4.0 | 2 h | isc.sans.edu |
| [C2IntelFeeds](https://github.com/drb-ra/C2IntelFeeds) | c2 | CC BY-NC-SA 4.0 | 6 h | raw.githubusercontent.com |
| [abuse.ch Feodo Tracker](https://feodotracker.abuse.ch/) | c2 | CC0 1.0 | 1 h | feodotracker.abuse.ch |
| [Shodan InternetDB](https://internetdb.shodan.io/) | exposure | free for non-commercial use, attribution required | 10 min | internetdb.shodan.io |
| [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) | phishing | MIT | 12 h | raw.githubusercontent.com |
| [Phishing.Database (domains)](https://github.com/Phishing-Database/Phishing.Database) | phishing | MIT | 12 h | raw.githubusercontent.com |
| [IPsum](https://github.com/stamparm/ipsum) | reputation | Unlicense | 24 h | raw.githubusercontent.com |
| [TweetFeed](https://github.com/0xDanielLopez/TweetFeed) | ioc | CC0 1.0 | 30 min | raw.githubusercontent.com |
| [Cisco Talos](https://github.com/Cisco-Talos/IOCs) | report | CC0 1.0 | 12 h | codeload.github.com |
| [Palo Alto Unit 42](https://github.com/PaloAltoNetworks/Unit42-timely-threat-intel) | report | GPL-3.0 | 12 h | codeload.github.com |
| [ESET Research](https://github.com/eset/malware-ioc) | report | BSD 2-Clause | 12 h | codeload.github.com |
| [MITRE ATT&CK](https://attack.mitre.org/) | actor | ATT&CK Terms of Use, © The MITRE Corporation | 7 j | raw.githubusercontent.com |
| [MISP Galaxy](https://github.com/MISP/misp-galaxy) | actor | CC0 1.0 | 7 j | raw.githubusercontent.com |
| [MITRE ATT&CK for ICS](https://attack.mitre.org/matrices/ics/) | ot | ATT&CK Terms of Use, © The MITRE Corporation | 7 j | raw.githubusercontent.com |
| [MITRE ATT&CK for Mobile](https://attack.mitre.org/matrices/mobile/) | actor | ATT&CK Terms of Use, © The MITRE Corporation | 7 j | raw.githubusercontent.com |
| [MISP Galaxy (malware)](https://github.com/MISP/misp-galaxy) | malware | CC0 1.0 ; Malpedia CC BY-NC-SA 3.0 | 7 j | raw.githubusercontent.com |
| [CISA ICS advisories (CSAF)](https://www.cisa.gov/news-events/ics-advisories) | ot | Public domain (US) | 3 h | raw.githubusercontent.com |
| [Metasploit](https://github.com/rapid7/metasploit-framework) | exploit | BSD 3-Clause | 24 h | raw.githubusercontent.com |
| [Exploit-DB](https://www.exploit-db.com/) | exploit | GPL-2.0 (index only) | 24 h | gitlab.com |
| [CISA Vulnrichment (SSVC)](https://github.com/cisagov/vulnrichment) | vuln | CC0 1.0 | 2 h | raw.githubusercontent.com |
| [ENISA EUVD](https://euvd.enisa.europa.eu/) | vuln | CC BY 4.0 (ENISA) | 4 h | euvdservices.enisa.europa.eu |
| [OpenSSF malicious packages (OSV)](https://github.com/ossf/malicious-packages) | supply | Apache-2.0 | 1 h | osv-vulnerabilities.storage.googleapis.com, api.osv.dev |
| [MISP warning lists](https://github.com/MISP/misp-warninglists) | check | CC0 1.0 | 7 j | raw.githubusercontent.com |
| [CERT-EU](https://cert.europa.eu/) | advisory | Title and link only | 2 h | cert.europa.eu |
| [Google Threat Intelligence](https://cloud.google.com/blog/topics/threat-intelligence) | advisory | Title and link only | 2 h | cloudblog.withgoogle.com, cloud.google.com |
| [FortiGuard Labs](https://www.fortiguard.com/) | advisory | Title and link only | 2 h | www.fortiguard.com, fortiguard.fortinet.com, filestore.fortinet.com |
| [The Hacker News](https://thehackernews.com/) | news | Title and link only | 30 min | feeds.feedburner.com, thehackernews.com |
| [BleepingComputer](https://www.bleepingcomputer.com/) | news | Title and link only | 30 min | www.bleepingcomputer.com, bleepingcomputer.com |
| [Krebs on Security](https://krebsonsecurity.com/) | news | Title and link only | 30 min | krebsonsecurity.com |
| [SecurityWeek](https://www.securityweek.com/) | news | Title and link only | 30 min | www.securityweek.com, securityweek.com |
| [The Record](https://therecord.media/) | news | Title and link only | 30 min | therecord.media |
| [Dark Reading](https://www.darkreading.com/) | news | Title and link only | 30 min | www.darkreading.com, darkreading.com |
| [CyberScoop](https://cyberscoop.com/) | news | Title and link only | 30 min | cyberscoop.com |
| [ZATAZ](https://www.zataz.com/) | news | Title and link only | 30 min | www.zataz.com, zataz.com |
| [NCSC (UK)](https://www.ncsc.gov.uk/) | news | Title and link only | 2 h | www.ncsc.gov.uk, ncsc.gov.uk |
| [CERT-EU (threat intelligence)](https://cert.europa.eu/) | news | Title and link only | 4 h | cert.europa.eu |
| [Microsoft Security](https://www.microsoft.com/en-us/security/blog/) | news | Title and link only | 2 h | www.microsoft.com, microsoft.com |
| [Cisco Talos (blog)](https://blog.talosintelligence.com/) | news | Title and link only | 2 h | blog.talosintelligence.com, talosintelligence.com |
| [Unit 42 (blog)](https://unit42.paloaltonetworks.com/) | news | Title and link only | 2 h | unit42.paloaltonetworks.com, paloaltonetworks.com |
| [Securelist (Kaspersky)](https://securelist.com/) | news | Title and link only | 2 h | securelist.com |

## Prêtes, en attente d'une clé gratuite (6)

Rien n'est lu et rien n'est affiché comme connecté tant que la clé n'existe pas.

| Source | Apporte | Licence ou conditions | Relevée toutes les | Hôtes autorisés |
| --- | --- | --- | --- | --- |
| [Cloudflare Radar](https://radar.cloudflare.com/security) | flow | CC BY-NC 4.0 | 1 h | api.cloudflare.com |
| [abuse.ch ThreatFox](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | threatfox-api.abuse.ch |
| [abuse.ch URLhaus](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | urlhaus-api.abuse.ch |
| [abuse.ch MalwareBazaar](https://abuse.ch/) | ioc | abuse.ch terms (fair use, non-commercial) | 1 h | mb-api.abuse.ch |
| [AlienVault OTX](https://otx.alienvault.com/) | report | OTX terms of use | 2 h | otx.alienvault.com |
| [AbuseIPDB](https://www.abuseipdb.com/) | ioc | AbuseIPDB terms (free tier) | 6 h | api.abuseipdb.com |

## Non connectées, et pourquoi (9)

| Source | Raison |
| --- | --- |
| [SOCRadar](https://socradar.io/) | nécessite un contrat et une clé API ; ses conditions interdisent la copie de ses pages |
| [GreyNoise](https://www.greynoise.io/) | nécessite une clé ; répond adresse par adresse, avec un quota trop faible pour une plateforme publique |
| [VirusTotal](https://www.virustotal.com/) | nécessite une clé ; la clé gratuite interdit la republication et l’usage dans un service public |
| [Kaspersky Cyberthreat Map](https://cybermap.kaspersky.com/) | flux interne : le reprendre serait un détournement |
| [OpenPhish](https://openphish.com/) | ses conditions interdisent la reprise des données |
| [TSA Algérie](https://www.tsa-algerie.com/) | ses mentions légales interdisent toute reproduction sans autorisation, titres compris |
| [GDELT](https://www.gdeltproject.org/) | essayé : trop de résultats hors sujet pour servir d’alerte, et un service souvent injoignable |
| [IODA](https://ioda.inetintel.cc.gatech.edu/) | tous droits réservés, aucune licence publiée : un accord écrit est nécessaire |
| [C2-Tracker](https://github.com/montysecurity/C2-Tracker) | projet arrêté : plus aucune donnée publiée |

Plusieurs licences (SANS ISC, C2IntelFeeds, Cloudflare Radar, abuse.ch) réservent l'usage **non commercial** : pas de publicité ni de revente sans leur accord.
