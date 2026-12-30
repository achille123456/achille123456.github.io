// Vercel Function: GET /api/news?lang=fr (cached three minutes by the CDN)
import { once } from '../src/lib/guard.mjs';
import { langOf, newsResponse } from '../src/lib/news.mjs';

export const GET = (request) => {
  const lang = langOf(request.url);
  return once(`news-${lang}`, 150, () => newsResponse(lang));
};
