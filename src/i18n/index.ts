import en from './en'; import fr from './fr';

import type { Lang } from './meta';
export { LOCALE, fill, type Lang } from './meta';
export type Dict = typeof en;
export type Topic = keyof typeof en.topics;
export const D: Record<Lang, Dict> = { en, fr };
export const LANGS = Object.keys(D) as Lang[];
export const NAMES: Record<Lang, string> = { en: 'English', fr: 'Français' };
export const HREFLANG: Record<Lang, string> = { en: 'en', fr: 'fr' };
export const TOPICS = Object.keys(en.topics) as Topic[];
export const home = (l: Lang) => (l === 'en' ? '/' : `/${l}/`);
export const path = (l: Lang, t?: Topic | 'about') => home(l) + (!t ? '' : (t === 'about' ? D[l].about.slug : D[l].topics[t].slug) + '/');
