/**
 * State of a source, worked out from facts only: when it last answered, and what happened since.
 * The page works it out again when it is opened: if the collection itself stops, every source turns late, then stale.
 *   on     answered at the last attempt, on time
 *   link   answered recently, but the last attempt failed
 *   late   nothing new for twice its usual rhythm
 *   stale  too old to describe the present
 *   down   never answered, or five failures in a row
 *   key    waits for a key or a contract
 *   out    studied and not connected
 */
export const STATES = ['on', 'link', 'late', 'stale', 'down', 'key', 'out'];
export function stateOf(s, now = Date.now()) {
  if (s.status === 'refused') return s.api ? 'key' : 'out';
  if (s.status === 'off') return 'key';
  if (!s.ok) return 'down';
  const age = (now - Date.parse(s.ok)) / 6e4,
    every = Math.max(s.every ?? 60, 30);
  if (age > Math.max(6 * every, 1440)) return 'stale';
  if (/0{5}$/.test(s.runs ?? '')) return 'down';
  // An hour of grace: the machines that run the collection do not always start on time.
  if (age > 2 * every + 60) return 'late';
  return s.err ? 'link' : 'on';
}
