export const BASE: Record<string, number>;
export function confidence(
  records: { src: string; n?: number; last?: string | null }[],
  kind: string,
  now?: number,
): number;
export type Level = 'none' | 'check' | 'medium' | 'high';
export function risk(records: { src: string }[], conf: number): { level: Level; why: string[] };
export function freshness(
  last: string | null,
  kind: string,
  now?: number,
): 'still' | 'undated' | 'fresh' | 'recent' | 'old' | 'past';
