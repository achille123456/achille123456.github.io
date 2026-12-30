// Cloudflare Pages Function: GET /api/cyber (cached five minutes at the edge)
import { cyberResponse } from '../../src/lib/cyber.mjs';

export async function onRequestGet({ request, env, waitUntil }) {
  const key = new Request(new URL('/api/cyber', request.url)),
    cache = caches.default,
    hit = await cache.match(key);
  if (hit) return hit;
  const res = await cyberResponse(env.CLOUDFLARE_RADAR_TOKEN);
  if (res.ok) waitUntil(cache.put(key, res.clone()));
  return res;
}
