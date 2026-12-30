export const BASE: Record<string, number>;
export function confidence(
  records: { src: string; n?: number; last?: string | null }[],
  kind: string,
  now?: number,
): number;
