/**
 * The memory of the events: when each one was first collected, and how its status changed since. A source gives the date it
 * published something; only this tells what is really new here. What was already there when the memory began has no date.
 */
const H = 36e5;
export function ledger(events, book, now) {
  const start = !book?.since,
    since = book?.since ?? new Date(now).toISOString(),
    hour = Math.floor(now / H),
    iso = (h) => new Date(h * H).toISOString(),
    seen = {};
  for (const e of events) {
    // A claim first read by one tracker keeps its history when the other one gives it a new number.
    const old = [e.id, ...(e.ids ?? [])].map((i) => book?.seen?.[i]).find(Boolean),
      // [hour of the first collection or 0, status, former status, hour of the change]
      now1 = old ? [...old] : [start ? 0 : hour, e.status];
    // The same headline read more finely is not news: only another source changes what is known.
    if (now1[1] === 'reported' && ['unverified', 'disputed'].includes(e.status)) now1[1] = e.status;
    if (now1[1] !== e.status) {
      now1[2] = now1[1];
      now1[3] = hour;
      now1[1] = e.status;
    }
    delete e.ids;
    seen[e.id] = now1;
    if (now1[0]) e.first = iso(now1[0]);
    if (now1[2]) e.was = [now1[2], iso(now1[3])];
  }
  return { since, seen };
}
/** The last seven days in few words: what a reader's watch list is compared with, on any page. */
export function pulse(events, now) {
  const from = new Date(now - 7 * 864e5).toISOString();
  return events
    .filter((e) => (e.first ?? e.pub) > from || e.was?.[1] > from)
    .map((e) => ({
      id: e.id,
      k: e.type,
      at: e.pub,
      n: e.first,
      was: e.was,
      sev: e.sev,
      st: e.status,
      cc: e.cc ?? undefined,
      sec: e.sector ?? undefined,
      g: e.g,
      act: e.act?.map((a) => a[0]),
      mal: e.mal,
      cve: e.cve,
      t: e.t?.slice(0, 20),
      ip: e.ip,
      who: e.who,
      x: e.title?.slice(0, 160),
      u: e.url,
    }));
}
