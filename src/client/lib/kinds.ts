/**
 * What a group is known for, as its own source words it. A category never comes without what grounds it: the field
 * of the source, a sentence of its description, or a list of victims published under exactly the same name.
 * A group may bear several of them, or none.
 */
export const KINDS = [
  'apt',
  'spy',
  'ransom',
  'hack',
  'crime',
  'botnet',
  'phish',
  'fraud',
  'service',
  'supply',
] as const;
export type Sort = (typeof KINDS)[number];
export interface Reason {
  k: Sort;
  /** field: a dedicated field of the source; name: the group bears this name; text: this sentence; claims: same name as a group that publishes victims. */
  how: 'field' | 'name' | 'text' | 'claims';
  say?: string;
}
interface Known {
  name: string;
  alias: string[];
  what: string;
  mot?: [string, 1?];
}
const SAID: [Sort, RegExp][] = [
  ['apt', /\badvanced persistent threat\b|\bAPT (group|actor)\b/i],
  ['spy', /\bespionage\b|\bintelligence (gathering|collection)\b/i],
  [
    'ransom',
    /\bransomware (group|gang|operat\w+|threat actor|actor|affiliate|campaigns?|attacks?)\b|\b(deploy\w*|us(e|es|ing) of|operat\w*|distribut\w*|deployment of) [^.]{0,60}\bransomware\b|\bRaaS\b/i,
  ],
  ['hack', /\bhacktivis/i],
  ['crime', /\bfinancial(ly)?[- ](motivated|gain|theft)\b|\bcyber ?criminal|\beCrime\b/i],
  [
    'botnet',
    /\b(operat|runs?|running|creat|build|built|control|maintain|behind)\w*\b[^.]{0,80}\bbotnets?\b|\bbotnet (operator|owner)/i,
  ],
  [
    'phish',
    /\bphishing[- ](as[- ]a[- ]service|kits?|group|gang|operator|platform)\b|\bcredential[- ](phishing|harvesting)\b|\bphishing and credential theft\b/i,
  ],
  [
    'fraud',
    /\bbusiness email compromise\b|\bBEC\b|\bcarding\b|\b(card|web) skimm|\bskimmers?\b|\bgift cards?\b|\bSIM[- ]swap|\badvance[- ]fee\b|\b(online|bank|banking|payment|click|ad|tech support) (fraud|scams?)\b|\bscammers?\b/i,
  ],
  [
    'service',
    /\b(initial )?access brokers?\b|\b(malware|ransomware|phishing|access|loader|ddos)[- ]as[- ]a[- ]service\b|\bbulletproof\b|\b(sells?|selling|rents?|renting) [^.]{0,40}\b(access|malware|exploits?|tools?)\b/i,
  ],
  ['supply', /\bsupply[- ]chain (attacks?|compromises?|operations?)\b|\bthrough supply chain\b/i],
];
/** Whose description tells of an operation led against criminals: what they fight is not what they do. */
const AGAINST = /\b(disruptions?|takedown|dismantl\w+|sinkhol\w+)\b/i,
  /** Said not to be so, or only possible. */
  DENIED = /\b(is|are|was|were|does|do|did|has|have) not\b|\black of\b|\bno evidence\b|\bpotential to\b/i,
  /** Who works for a service does not run it. */
  CLIENT = /\baffiliate (of|within)\b|\bas an affiliate\b/i;
const sentences = (x: string) => x.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]?/g) ?? [];

export function kinds(a: Known, claims = false): Reason[] {
  const out = new Map<Sort, Reason>(),
    put = (r: Reason) => out.has(r.k) || out.set(r.k, r),
    named = [a.name, ...a.alias].find((x) => /^APT[- ]?(C-)?\d+$/i.test(x));
  if (named) put({ k: 'apt', how: 'name', say: named });
  if (claims) put({ k: 'ransom', how: 'claims' });
  if (a.mot && !a.mot[1]) {
    const k = ({ espionage: 'spy', money: 'crime' } as Record<string, Sort>)[a.mot[0]];
    if (k) put({ k, how: 'field' });
  }
  const all = sentences(a.what);
  for (const [k, re] of SAID) {
    if (out.has(k)) continue;
    const say = all.find(
      (x) =>
        re.test(x) && !DENIED.test(x) && !(k === 'botnet' && AGAINST.test(x)) && !(k === 'service' && CLIENT.test(x)),
    );
    if (say) put({ k, how: 'text', say: say.trim() });
  }
  return KINDS.flatMap((k) => out.get(k) ?? []);
}
