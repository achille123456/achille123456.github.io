/**
 * Platforms, and what belongs to each. A flaw belongs by the name of its product, never by a word found in its description;
 * a technique by the platforms MITRE gives it, or by its name; an article by its title.
 */
import type { News, Vuln } from './data';
export interface Theme {
  id: string;
  page: 'cloud' | 'mobile';
  /** Vendor and product. */
  flaw: RegExp | null;
  not?: RegExp;
  news: RegExp;
  /** Platforms in the matrices, and names of techniques. */
  on: string[];
  tech?: RegExp;
  matrix: 'ent' | 'mob' | 'ics';
}
export const THEMES: Theme[] = [
  {
    id: 'm365',
    page: 'cloud',
    flaw: /^microsoft (.*\b(office|outlook|exchange|sharepoint|teams|word|excel|powerpoint|onedrive|365|copilot|access|publisher)\b)/i,
    not: /internet key/i,
    news: /\b(microsoft 365|m365|office 365|outlook|exchange (server|online)|sharepoint|onedrive|microsoft teams)\b/i,
    on: ['Office Suite'],
    matrix: 'ent',
  },
  {
    id: 'identity',
    page: 'cloud',
    flaw: /\b(active directory|entra|netlogon|kerberos|ntlm|ldap|adfs|okta|keycloak|openam|pingam|pingfederate|ping identity|access manager|identity (manager|services?)|adselfservice|admanager|onelogin|authentik|single sign|privileged (access|remote)|cyberark|beyondtrust|duo)\b/i,
    news: /\b(active directory|entra( id)?|okta|kerberos|ntlm|single sign-?on|sso|mfa|2fa|passkeys?|identity provider|credential (stuffing|theft)|session (token|hijack)\w*|cyberark|double authentification)\b/i,
    on: ['Identity Provider'],
    tech: /kerberos|golden|silver ticket|domain (trust|policy|account)|dcsync|ntds|multi-factor|saml|credential stuffing|password spraying|account manipulation|valid accounts/i,
    matrix: 'ent',
  },
  {
    id: 'aws',
    page: 'cloud',
    flaw: /\b(amazon|aws)\b/i,
    news: /\b(aws|amazon web services|s3 buckets?|amazon (s3|ec2|bedrock|cognito|quick))\b/i,
    on: ['IaaS'],
    matrix: 'ent',
  },
  {
    id: 'azure',
    page: 'cloud',
    flaw: /\bazure\b|open management infrastructure/i,
    news: /\bazure\b/i,
    on: ['IaaS'],
    matrix: 'ent',
  },
  {
    id: 'gcp',
    page: 'cloud',
    flaw: /\bgoogle (cloud|looker|kubernetes|workspace)|\bgke\b/i,
    news: /\b(google cloud|gcp|google workspace|looker|vertex ai)\b/i,
    on: ['IaaS'],
    matrix: 'ent',
  },
  {
    id: 'k8s',
    page: 'cloud',
    flaw: /\b(kubernetes|docker|containerd|runc|ingress-nginx|argo( ?cd)?|rancher|openshift|harbor|helm|etcd|portainer|podman|istio)\b/i,
    news: /\b(kubernetes|k8s|docker|containers?|containerd|openshift|argo cd|helm charts?)\b/i,
    on: ['Containers'],
    matrix: 'ent',
  },
  {
    id: 'saas',
    page: 'cloud',
    flaw: /\b(salesforce|servicenow|workday|snowflake|zendesk|slack|zoom|atlassian|confluence|jira|gitlab|github|dropbox|box|hubspot)\b/i,
    news: /\b(saas|salesforce|servicenow|workday|snowflake|zendesk|slack|zoom|atlassian|jira|confluence|github|gitlab|dropbox|hubspot)\b/i,
    on: ['SaaS'],
    matrix: 'ent',
  },
  {
    id: 'oauth',
    page: 'cloud',
    flaw: /\b(oauth|openid|oidc)\b/i,
    news: /\b(oauth|openid|device code|consent phishing|(access|refresh|api) tokens?|jetons? d.acc[eè]s)\b/i,
    on: [],
    tech: /application access token|cloud accounts?$|web session cookie|web cookies|saml|device registration/i,
    matrix: 'ent',
  },
  {
    id: 'android',
    page: 'mobile',
    flaw: /\bandroid\b|^samsung (mobile|galaxy|mobile devices)|^google pixel|^(qualcomm|arm|mediatek|unisoc|imagination)\b/i,
    news: /\b(android|google play|pixel phones?|samsung galaxy|apk)\b/i,
    on: ['Android'],
    matrix: 'mob',
  },
  {
    id: 'ios',
    page: 'mobile',
    flaw: /\b(ios|ipados|iphone|watchos)\b/i,
    not: /\bcisco\b/i,
    news: /\b(iphones?|ipads?|ios (?!xe|xr)|ios$|app store|imessage)\b/i,
    on: ['iOS'],
    matrix: 'mob',
  },
  {
    id: 'edge',
    page: 'mobile',
    flaw: /\b(routers?|vpn|firewalls?|gateway|fortios|fortiproxy|pan-os|sonicos|sma ?1?0?0?|netscaler|adc|big-?ip|junos|ios xe|ios xr|adaptive security|connect secure|policy secure|routeros|vigor|zywall|security gateways?)\b|^(d-link|netgear|tp-link|totolink|tenda|zyxel|draytek|mikrotik|asus|linksys|juniper|sonicwall|four-faith|sierra wireless|arris|dasan|ruckus)\b/i,
    not: /\b(api|payment|email security|secure email|web application proxy|cameras?|nvr|dvr|nas)\b/i,
    news: /\b(routers?|vpns?|firewalls?|fortinet|fortigate|fortios|ivanti|sonicwall|citrix|netscaler|palo alto|pan-os|big-ip|zyxel|d-link|tp-link|netgear|mikrotik|draytek|juniper|cisco (asa|ios|ftd|firewall)\w*|edge devices?|pare-feu|routeurs?)\b/i,
    on: ['Network Devices'],
    matrix: 'ent',
  },
  {
    id: 'camera',
    page: 'mobile',
    flaw: /\b(cameras?|webcam|dvr|nvr|video recorder|ip ?cam|surveillance|doorbell|smart (tv|home)|iot|nas|printers?|thermostat)\b|^(hikvision|dahua|avtech|axis|edimax|tbk|reolink|wyze|geovision|digiever|qnap|synology|vivotek|uniview)\b/i,
    news: /\b(cameras?|cam[eé]ras?|iot|smart (home|tv|lock|speaker)s?|objets? connect[eé]s?|dvrs?|nvrs?|hikvision|dahua|nas|qnap|synology|botnets?|mirai|robot vacuum|wearables?)\b/i,
    on: ['Embedded'],
    matrix: 'ics',
  },
  {
    id: 'firmware',
    page: 'mobile',
    flaw: /\b(firmware|uefi|bios|bmc|megarac|ilo|idrac|bootloader|secure boot|chipsets?|tpm|intel (me|amt)|active management|thunderbolt)\b|^(ami|qualcomm|arm|insyde|phoenix)\b/i,
    news: /\b(firmware|uefi|bios|bmc|secure boot|bootkits?|chips?|cpus?|gpu|micrologiciels?|puces?|rowhammer|side.channel)\b/i,
    on: [],
    tech: /firmware|pre-os boot|bootkit|rommon|tftp boot|system image/i,
    matrix: 'ent',
  },
  {
    id: 'ai',
    page: 'mobile',
    flaw: /\b(langflow|litellm|berriai|llm|langchain|llama|ollama|flowise|dify|n8n|mlflow|ray|gradio|open webui|comfyui|pytorch|tensorflow|hugging ?face|copilot|chatgpt|openai|anthropic|claude|gemini|cursor|mcp|ai (platform|engine|agent|gateway))\b/i,
    news: /\b(ai|ia|llms?|chatgpt|openai|gemini|copilot|claude|deepseek|prompt injection|chatbots?|deepfakes?|mcp|intelligence artificielle|(ai|coding) agents?|hugging face)\b/i,
    on: [],
    tech: /artificial intelligence|generat\w+ (ai|content)|\bai\b|query public ai/i,
    matrix: 'ent',
  },
];
export const label = (v: Pick<Vuln, 've' | 'p'>) =>
  v.p.toLowerCase().startsWith(v.ve.toLowerCase()) ? v.p : `${v.ve} ${v.p}`;
export const flawsOf = (T: Theme, l: Vuln[]) =>
  T.flaw ? l.filter((v) => T.flaw!.test(label(v)) && !T.not?.test(label(v))) : [];
export const newsOf = (T: Theme, l: News[]) => l.filter((n) => !n.off && T.news.test(n.title));
export const techOf = <X extends { 1: string; 7: string[] }>(T: Theme, l: X[]) =>
  l.filter((x) => x[7].some((o) => T.on.includes(o)) || !!T.tech?.test(x[1]));
