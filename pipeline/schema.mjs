/** The contract of the public files. An event that breaks it is dropped and counted, never published. */
import { ISO } from './countries.mjs';
import { ip4, ip6 } from './indicator.mjs';
export const TYPES = ['ransom', 'incident', 'kev', 'cve', 'advisory', 'report', 'apt', 'malware', 'c2', 'ot', 'pkg'];
export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
/**
 * claimed: said by criminals · reported: by the press or a vendor · confirmed: by the organisation itself, on its
 * site or in a notice filed with an authority · official: by a public body · observed: by a sensor or a scan ·
 * unverified: the press writes "suspected" or "possible" · disputed: the organisation denies it
 */
export const STATUSES = ['claimed', 'reported', 'confirmed', 'official', 'observed', 'unverified', 'disputed'];
const day = (s) => typeof s === 'string' && Number.isFinite(Date.parse(s));
const str = (s, n) =>
  typeof s === 'string' && s.length > 0 && s.length <= n && !/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(s);
const url = (s) => str(s, 600) && /^https?:\/\//.test(s);
export function problem(e) {
  if (!/^[a-z\d]{2,10}-[\da-f]{14}$/.test(e.id)) return 'id';
  if (!TYPES.includes(e.type)) return 'type';
  if (!str(e.src, 20)) return 'source';
  if (!day(e.at) || !day(e.pub) || !day(e.seen)) return 'dates';
  if (e.cc !== null && !ISO.has(e.cc)) return 'country';
  if (!SEVERITIES.includes(e.sev)) return 'severity';
  if (!STATUSES.includes(e.status)) return 'status';
  if (!Number.isInteger(e.conf) || e.conf < 0 || e.conf > 100) return 'confidence';
  if (!url(e.url)) return 'reference';
  if (e.title !== undefined && !str(e.title, 260)) return 'title';
  if (e.ip !== undefined && !ip4(e.ip) && !ip6(e.ip)) return 'address';
  return '';
}
