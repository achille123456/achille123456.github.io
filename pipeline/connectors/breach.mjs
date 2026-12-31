/**
 * Have I Been Pwned: breaches whose data were examined by its team. Only the catalogue is read: which service, when, how
 * many accounts, which kinds of data. Never an account, an address or a password.
 */
import { date, link, list, text } from '../clean.mjs';
import { ofDomain, seat } from '../countries.mjs';
import { host } from './crime.mjs';

const HOME = 'https://haveibeenpwned.com/';
export function entry(b, now) {
  const name = /^[\w.-]{1,80}$/.test(b.Name ?? '') ? b.Name : '',
    what = text(b.Description, 4000),
    d = host(b.Domain) || null,
    x = {
      id: name,
      v: text(b.Title, 90),
      d,
      // The national domain first, then what the notice says of the head office. Nothing is guessed beyond that.
      cc: ofDomain(d ?? '') ?? (/\balgeria/i.test(what) ? 'DZ' : seat(what)),
      day: date(b.BreachDate, now)?.slice(0, 10) ?? null,
      pub: date(b.AddedDate, now),
      n: Number.isSafeInteger(b.PwnCount) && b.PwnCount > 0 ? b.PwnCount : 0,
      kinds: [...new Set((Array.isArray(b.DataClasses) ? b.DataClasses : []).map((k) => text(k, 60)))]
        .filter(Boolean)
        .slice(0, 40),
      ok: b.IsVerified === true,
      // Gathered on infected computers: many services at once, none of which was broken into.
      log: b.IsMalware === true || b.IsStealerLog === true,
      url: link(`${HOME}Breach/${name}`),
    };
  return name && x.v && x.pub && x.n ? x : null;
}
/** Invented, withdrawn, mere mailing lists, or services whose name alone would expose their members: left out. */
const apart = (b) => b.IsFabricated || b.IsRetired || b.IsSpamList || b.IsSensitive;
export const breaches = {
  id: 'hibp',
  name: 'Have I Been Pwned',
  kind: 'breach',
  home: HOME,
  licence: 'CC BY 4.0, visible attribution',
  every: 60,
  hosts: ['haveibeenpwned.com'],
  async run({ get, now }) {
    const l = list(await get(`${HOME}api/v3/breaches`, { max: 20e6 }), 20000),
      items = l
        .filter((b) => !apart(b))
        .map((b) => entry(b, now))
        .filter(Boolean)
        .sort((a, b) => b.pub.localeCompare(a.pub) || a.id.localeCompare(b.id));
    if (!items.length) throw new Error('empty list');
    return { data: { items, apart: l.filter(apart).length }, n: items.length };
  },
};
