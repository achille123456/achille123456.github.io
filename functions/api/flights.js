// Cloudflare Pages Function: GET /api/flights (cached two minutes at the edge)
import { flightsResponse } from '../../src/lib/flights.mjs';

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL('/api/flights', request.url)),
    cache = caches.default,
    hit = await cache.match(key);
  if (hit) return hit;
  const res = await flightsResponse();
  if (res.ok) waitUntil(cache.put(key, res.clone()));
  return res;
}
