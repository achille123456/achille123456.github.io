export type State = 'on' | 'link' | 'late' | 'stale' | 'down' | 'key' | 'out';
export const STATES: State[];
export function stateOf(
  s: { status?: string; ok?: string | null; every?: number; err?: string; runs?: string; api?: number },
  now?: number,
): State;
