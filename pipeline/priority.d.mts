import type { Vuln } from '../src/client/lib/data';
export function priority(v: Partial<Vuln>, now?: number): [1 | 2 | 3 | 4, string[]];
