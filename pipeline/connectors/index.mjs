import { certfr, cisa, epss, kev, nvd, nvdkev } from './gov.mjs';
import { claims, groups, incidents } from './crime.mjs';
import { blocklist, c2, dshield, ipsum, phishing, radar } from './network.mjs';
import { eset, talos, unit42 } from './research.mjs';
import { attack, misp } from './knowledge.mjs';
import { bazaar, blogs, otx, refused, threatfox, urlhaus } from './ready.mjs';
export const CONNECTORS = [blocklist, dshield, claims, incidents, groups, kev, nvd, nvdkev, epss, certfr, cisa, c2, phishing, ipsum, talos, unit42, eset, attack, misp, radar, threatfox, urlhaus, bazaar, otx, ...blogs];
export const REFUSED = refused;
