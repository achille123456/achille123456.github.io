import { COUNTER_URL } from './visits';
/**
 * What a page may do. GitHub Pages cannot send headers, so each page carries its own policy.
 * No inline script or style, no outside script, picture or font; data only from our own collected files;
 * and text can never be turned into markup by a script (trusted types).
 */
const LIVE = import.meta.env.PUBLIC_LIVE as string | undefined;
export const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "manifest-src 'self'",
  `connect-src ${["'self'", LIVE && `${LIVE}/`, COUNTER_URL].filter(Boolean).join(' ')}`,
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
  'upgrade-insecure-requests',
].join('; ');
