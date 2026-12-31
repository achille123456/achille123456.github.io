/**
 * The memory of the command servers. The lists read here only say what is active now: once an address leaves them it is
 * forgotten. This keeps, for a year, when each one was first listed, until when, and how many came and went each day.
 * "Gone" means "no longer listed", never "taken down": only the source knows, and it does not say.
 */
const H = 36e5,
  KEEP = 365 * 24,
  MOST = 20000;
export function servers(list, book, now) {
  const hour = Math.floor(now / H),
    day = new Date(now).toISOString().slice(0, 10),
    start = !book?.since,
    since = book?.since ?? new Date(now).toISOString(),
    // value → [kind, tool, port, first hour or 0 when it was there before us, last hour listed, hour it left or 0, source]
    seen = { ...book?.seen },
    days = { ...book?.days };
  let fresh = 0,
    gone = 0,
    back = 0;
  const here = new Set();
  for (const x of list) {
    if (here.has(x.v)) continue;
    here.add(x.v);
    const old = seen[x.v],
      told = x.first ? Math.floor(Date.parse(x.first.replace(/^(.{13})Z$/, '$1:00Z')) / H) || 0 : 0;
    if (!old && !start) fresh++;
    if (old?.[5]) back++;
    seen[x.v] = [x.k, x.tool, x.port ?? 0, old ? old[3] || told : told || (start ? 0 : hour), hour, 0, x.src ?? ''];
  }
  // An empty list is a source that failed, not a world without attackers: nobody leaves on that day.
  if (list.length)
    for (const [v, x] of Object.entries(seen))
      if (!here.has(v) && !x[5]) {
        gone++;
        seen[v] = [...x.slice(0, 5), hour, x[6]];
      }
  const kept = Object.fromEntries(
    Object.entries(seen)
      .filter(([, x]) => !x[5] || x[5] > hour - KEEP)
      .sort(([, a], [, b]) => (a[5] ? 1 : 0) - (b[5] ? 1 : 0) || b[5] - a[5])
      .slice(0, MOST),
  );
  const d = days[day] ?? [0, 0, 0, 0];
  if (list.length) days[day] = [here.size, d[1] + fresh, d[2] + gone, d[3] + back];
  return {
    since,
    seen: kept,
    days: Object.fromEntries(Object.entries(days).sort().slice(-400)),
  };
}
/** The public file: one line a server, active first, the latest at the top. */
export function serverFile(book, { at, where, who, softOf }) {
  const iso = (h) => (h ? new Date(h * H).toISOString().slice(0, 13) + 'Z' : null),
    nets = {},
    rows = Object.entries(book.seen)
      .map(([v, [k, tool, port, first, last, gone, src]]) => {
        const ip = k === 'ip',
          a = ip ? who(v) : null;
        if (a) nets[a[0]] = a[1];
        // value, kind, tool, port, country of the host, network, first, last, left the lists, source, ATT&CK number
        return [
          v,
          ip ? 0 : 1,
          tool,
          port,
          ip ? where(v) : null,
          a?.[0] ?? 0,
          iso(first),
          iso(last),
          gone ? 1 : 0,
          src,
          softOf(tool) ?? null,
        ];
      })
      .sort((a, b) => a[8] - b[8] || ((a[6] ?? '') < (b[6] ?? '') ? 1 : -1) || (a[0] < b[0] ? -1 : 1));
  return { at, since: book.since, days: Object.entries(book.days).map(([d, x]) => [d, ...x]), nets, rows };
}
