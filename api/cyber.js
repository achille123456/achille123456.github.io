// Vercel Function: GET /api/cyber (cached five minutes by the CDN)
import { cyberResponse } from '../src/lib/cyber.mjs';
import { once } from '../src/lib/guard.mjs';

export const GET = () => once('cyber', 240, () => cyberResponse(process.env.CLOUDFLARE_RADAR_TOKEN));
