// Kept apart from the dictionaries so the browser never downloads both languages.
export type Lang = 'en' | 'fr';
export const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR' };
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
