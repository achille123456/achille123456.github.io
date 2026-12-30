import type { Dict } from '../i18n';
import { LOCALE, fill, type Lang } from '../i18n/meta';
import { nearest, type City } from '../../lib/geo';
import type { Ev, Snapshot } from './feeds';

/** The part of a dictionary the live globe needs; embedded in each page. */
export type Voice = Pick<Dict, 'ui' | 'eye' | 'cyber' | 'dirs' | 'place' | 'placeIn' | 'brief'> & {
  where: string;
  when: string;
  iss: { name: string; short: string };
  short: Record<string, string>;
};
export const voice = (d: Dict): Voice => ({
  ui: d.ui,
  eye: d.eye,
  cyber: d.cyber,
  dirs: d.dirs,
  place: d.place,
  placeIn: d.placeIn,
  brief: d.brief,
  where: d.table.where,
  when: d.table.when,
  iss: { name: d.topics.iss.name, short: d.topics.iss.short },
  short: Object.fromEntries(Object.entries(d.topics).map(([k, t]) => [k, t.short])),
});

export function words(lang: Lang, d: Voice) {
  const loc = LOCALE[lang],
    num = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  const mag1 = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    names = new Intl.DisplayNames([loc], { type: 'region' });
  const rel = new Intl.RelativeTimeFormat(loc, { numeric: 'always', style: 'short' });
  const country = (cc: string) => {
    try {
      return names.of(cc) ?? cc;
    } catch {
      return cc;
    }
  };
  const where = (cities: City[], lat: number, lon: number) => {
    const n = nearest(cities, lat, lon);
    if (!n) return `${lat.toFixed(1)}, ${lon.toFixed(1)}`;
    const v = {
      city: n.city[0],
      country: country(n.city[1]),
      km: num.format(n.km < 100 ? n.km : Math.round(n.km / 10) * 10),
      dir: d.dirs[n.dir],
    };
    return fill(n.km < 12 ? d.placeIn : d.place, v);
  };
  return {
    d,
    loc,
    country,
    where,
    n: num.format,
    mag: mag1.format,
    cap: (s: string) => s.charAt(0).toLocaleUpperCase(loc) + s.slice(1),
    ago(t: number, now: number) {
      const m = Math.round((t - now) / 6e4);
      return m > -60
        ? rel.format(Math.min(m, 0) || -0, 'minute')
        : m > -1440
          ? rel.format(Math.round(m / 60), 'hour')
          : rel.format(Math.round(m / 1440), 'day');
    },
    time: (
      t: number,
      o: Intl.DateTimeFormatOptions = {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      },
    ) => new Intl.DateTimeFormat(loc, o).format(t),
    brief(s: Pick<Snapshot, 'quakes' | 'events' | 'kp'>, cities: City[], t: number, top?: string, topic = '') {
      const day = s.quakes.filter((q) => q.t <= t && q.t > t - 864e5),
        max = day.reduce<Ev | null>((a, q) => (!a || q.mag! > a.mag! ? q : a), null);
      const c = (k: string) => num.format(s.events.filter((e) => e.kind === k).length),
        kp = s.kp.at(-1),
        out: string[] = [],
        want = (k: string) => !topic || topic === k;
      if (['cyber', 'iss', 'cams', 'flights'].includes(topic)) return out;
      if (top && want('news'))
        out.push(fill(d.brief.news, { title: top.replace(/[.。]$/, '') }).replace(/([?!…])\.$/, '$1'));
      if (day.length && want('quake')) out.push(fill(d.brief.quakes, { n: num.format(day.length) }));
      if (max && want('quake'))
        out.push(fill(d.brief.top, { m: mag1.format(max.mag!), place: where(cities, max.lat, max.lon) }));
      if (s.events.length && (!topic || ['fire', 'storm', 'volcano'].includes(topic)))
        out.push(fill(d.brief.events, { fire: c('fire'), storm: c('storm'), volcano: c('volcano') }));
      if (kp && want('aurora'))
        out.push(fill(d.brief.kp, { kp: mag1.format(kp.v), word: d.brief.kpw[kp.v < 4 ? 0 : kp.v < 5 ? 1 : 2] }));
      return out;
    },
  };
}
