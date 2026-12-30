// Cloudflare Pages Function: GET /api/news?lang=fr (cached three minutes at the edge)
import { langOf, newsResponse } from '../../src/lib/news.mjs';

export async function onRequestGet({ request, waitUntil }) {
  const lang = langOf(request.url);
  const key = new Request(new URL(`/api/news?lang=${lang}`, request.url)),
    cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await newsResponse(lang);
  if (res.ok) waitUntil(cache.put(key, res.clone()));
  return res;
}
