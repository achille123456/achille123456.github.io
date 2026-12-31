/** Weekly and monthly reports, worked out from what was collected. Nothing is estimated: a missing figure stays missing. */
import { LATE } from './situation.mjs';

const DAY = 864e5,
  iso = (t) => new Date(t).toISOString();
const tally = (l) => {
  const m = new Map();
  for (const x of l) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
};
/** Monday of the week, UTC. */
const monday = (t) => {
  const d = Math.floor(t / DAY);
  return (d - ((d + 3) % 7)) * DAY;
};
/** ISO week: the one that holds the Thursday. */
export function week(t) {
  const th = new Date(monday(t) + 3 * DAY),
    y = th.getUTCFullYear();
  return `${y}-W${String(Math.floor((th - Date.UTC(y, 0, 1)) / DAY / 7) + 1).padStart(2, '0')}`;
}
const month = (t, k = 0) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1);
};
/** Name, count now, count over the period before. */
const ranked = (now, before, n) =>
  [...now]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, n)
    .map(([k, v]) => [k, v, before.get(k) ?? 0]);

export function reports({ now, claims, press, vulns, news, groups, attack }) {
  const oldest = claims.at(-1)?.pub ?? iso(now),
    firstOf = new Map(),
    ttp = new Map(groups.filter((g) => g.ttp).map((g) => [g.g, g.ttp]));
  for (const c of claims) firstOf.set(c.g, c.pub);
  const spans = [];
  for (let i = 0; i < 13; i++) {
    const from = monday(now) - i * 7 * DAY;
    spans.push({ k: week(from), w: 1, from, to: from + 7 * DAY, prev: from - 7 * DAY });
  }
  for (let i = 0; i < 12; i++)
    spans.push({
      k: iso(month(now, -i)).slice(0, 7),
      from: month(now, -i),
      to: month(now, 1 - i),
      prev: month(now, -i - 1),
    });
  return spans
    .filter((s) => iso(s.from) >= oldest.slice(0, 10))
    .map((s) => {
      const open = s.to > now,
        // An unfinished period is compared with the same number of days of the one before.
        end = open ? now : s.to,
        cut = open ? Math.min(s.from, s.prev + (now - s.from)) : s.from,
        full = iso(s.prev) >= oldest.slice(0, 10),
        in1 = (d) => d >= iso(s.from) && d < iso(end),
        in0 = (d) => full && d >= iso(s.prev) && d < iso(cut);
      const c1 = claims.filter((c) => in1(c.pub)),
        c0 = claims.filter((c) => in0(c.pub)),
        // The same rule as everywhere else: a recent article about a recent attack.
        near = (p, from) => p.at > iso(from - LATE * DAY),
        p1 = press.filter((p) => in1(p.pub) && near(p, s.from)),
        k1 = vulns.filter((v) => v.a && in1(`${v.a}T12:00:00.000Z`)),
        days = Object.entries(attack).filter(([d]) => in1(`${d}T12:00:00.000Z`)),
        active = tally(c1.map((c) => c.g)),
        tech = tally([...active.keys()].flatMap((g) => ttp.get(g) ?? []));
      const busy = [...tally(c1.map((c) => c.pub.slice(0, 10)))].sort((a, b) => b[1] - a[1])[0] ?? null;
      return {
        k: s.k,
        w: s.w,
        from: iso(s.from).slice(0, 10),
        to: iso(s.to - DAY).slice(0, 10),
        open: open ? 1 : undefined,
        claims: [c1.length, full ? c0.length : null],
        press: [p1.length, full ? press.filter((p) => in0(p.pub) && near(p, s.prev)).length : null],
        kev: [k1.length, full ? vulns.filter((v) => v.a && in0(`${v.a}T12:00:00.000Z`)).length : null],
        news: news.filter((n) => in1(n.at)).length || undefined,
        attack: days.length
          ? Math.round(days.reduce((a, [, m]) => a + Object.values(m).reduce((x, y) => x + y, 0), 0) / days.length)
          : undefined,
        busy,
        groups: ranked(active, tally(c0.map((c) => c.g)), 8),
        active: active.size,
        // "New" needs some memory before the period to mean anything.
        fresh:
          iso(s.from - 60 * DAY) >= oldest.slice(0, 10)
            ? [...active.keys()].filter((g) => in1(firstOf.get(g))).slice(0, 12)
            : undefined,
        cc: ranked(tally(c1.map((c) => c.cc)), tally(c0.map((c) => c.cc)), 10),
        sec: ranked(tally(c1.map((c) => c.sector)), tally(c0.map((c) => c.sector)), 8),
        tech: ranked(tech, new Map(), 10).map(([t, n]) => [t, n]),
        flaws: k1
          .sort((a, b) => (b.e ?? 0) - (a.e ?? 0))
          .slice(0, 6)
          .map((v) => [v.c, `${v.ve} ${v.p}`.slice(0, 80), v.e]),
        told: p1
          .sort((a, b) => (a.pub < b.pub ? 1 : -1))
          .slice(0, 6)
          .map((p) => [p.pub.slice(0, 10), p.title, p.url, p.cc]),
      };
    });
}
