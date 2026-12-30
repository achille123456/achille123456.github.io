import host from '../../vercel.json';
import { COUNTER_URL } from './visits';

/**
 * GitHub Pages cannot send headers, so there the page carries the security policy itself.
 * Same rules as vercel.json, plus the address of the collected data. A page cannot declare frame-ancestors.
 */
const LIVE = import.meta.env.PUBLIC_LIVE as string | undefined;
const strict = host.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')!.value;
export const policy = LIVE
  ? strict
      .replace(/; frame-ancestors [^;]+/, '')
      .replace("connect-src 'self'", `connect-src 'self' ${new URL(LIVE).origin} ${COUNTER_URL}`.trim())
  : '';
