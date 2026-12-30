// Vercel Function: GET /api/flights (cached two minutes by the CDN)
import { flightsResponse } from '../src/lib/flights.mjs';
import { once } from '../src/lib/guard.mjs';

export const GET = () => once('flights', 100, flightsResponse);
