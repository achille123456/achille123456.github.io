import en from './en';
import fr from './fr';
import type { Lang } from './meta';
export { LOCALE, fill, type Lang } from './meta';
export type Dict = typeof en;
export type Topic = keyof typeof en.topics;
export const D: Record<Lang, Dict> = { en, fr };
export const LANGS = Object.keys(D) as Lang[];
export const TOPICS = (Object.keys(en.topics) as Topic[]).filter((t) => t !== 'cyber');
const HOME: Record<Lang, string> = { en: '/world/', fr: '/fr/monde/' };
export const home = (l: Lang) => HOME[l];
/** The addresses these pages have always had: links made before still work. */
export const path = (l: Lang, t?: Topic | 'about') =>
  !t ? HOME[l] : t === 'about' ? `${HOME[l]}sources/` : `${l === 'en' ? '/' : '/fr/'}${D[l].topics[t].slug}/`;
