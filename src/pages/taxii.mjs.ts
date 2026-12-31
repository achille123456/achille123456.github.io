import text from '../../tools/taxii.mjs?raw';
/** The TAXII server, given as the one file it is. */
export const GET = () => new Response(text, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
