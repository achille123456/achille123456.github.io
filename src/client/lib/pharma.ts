/**
 * No source gives a class to drug makers: they are told by their name, and the page says so. Pharmacies, dental and test
 * laboratories stay out.
 */
const NAME =
  /pharma(?!c(?:y|ies|ia|ie|ies)\b)|\bpharm\b|biotech|bio-?science|biologics?\b|vaccin|therapeutics\b|genomics\b|laboratorios? farm/i;
const TRADE = new Set(['Healthcare', 'Manufacturing']);
export const pharma = (name: string | null | undefined, site: string | null | undefined, sector: string | null) =>
  (!sector || TRADE.has(sector)) && NAME.test(`${name ?? ''} ${site ?? ''}`);
