/** The Arabic texts, for the code of the Arabic pages. */
import { BOOK } from '../../lib/arabic';
export const GET = () =>
  new Response(`globalThis.AR=${JSON.stringify(BOOK).replace(/</g, '\\u003c')};`, {
    headers: { 'content-type': 'text/javascript; charset=utf-8' },
  });
