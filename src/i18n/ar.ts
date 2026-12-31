/**
 * Arabic, sentence by sentence: `ar.json` gives the Arabic of each English text. It is large, so only the Arabic pages
 * receive it (/i18n/ar.js, loaded before their code). A text without an entry stays in English; a test forbids it.
 */
const book = () => (globalThis as { AR?: Record<string, string> }).AR;
/** `key` lets one English word have two translations: the entry "key|English" comes before "English". */
export const arabic = (key: string, en: string) => {
  const b = book();
  return b?.[`${key}|${en}`] ?? b?.[en] ?? en;
};
