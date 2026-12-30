import type { Vuln } from '../src/client/lib/data';
export function priority(v: Partial<Vuln>, now?: number): [1 | 2 | 3 | 4, string[]];
export type Mine = { open?: string; asset?: string };
export type Part = 'used' | 'open' | 'epss' | 'asset' | 'cvss';
export const WEIGHTS: Record<Part, number>;
export function rank(
  v: Partial<Vuln>,
  mine?: Mine,
): { score: number; known: number; parts: [Part, number, number | null][] };
export function fixedIn(ver: string[] | undefined): string[];
