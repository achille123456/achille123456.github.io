export const BRANDS: [name: string, sector: string, words: string[], own: string[]][];
export const HOSTS: string[];
export type Why = 'word' | 'inside' | 'eyes' | 'near';
export function alike(domain: string, name: string): Why | null;
export function own(domain: string, list: string[]): boolean;
export function plain(s: string): string;
