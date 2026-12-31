/** While the pages are written: puts the Arabic texts where `arabic()` looks for them. Never sent to a browser as such. */
import { createHash } from 'node:crypto';
import BOOK from '../i18n/ar.json';
(globalThis as { AR?: Record<string, string> }).AR = BOOK;
export { BOOK };
/** The address changes with the texts, so a browser never keeps old ones. */
export const AR_JS = `/i18n/ar.js?v=${createHash('sha256').update(JSON.stringify(BOOK)).digest('hex').slice(0, 8)}`;
