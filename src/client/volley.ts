/**
 * The missiles of the map. Every one of them stands for something a source really published:
 * - one that comes down: an organisation named by a ransomware group or by the press. Its country is known, where the
 *   blow came from is not: it falls from the sky, never from another country;
 * - one that goes up: a machine of this country, reported while it attacked or served an attack. What it aimed at is
 *   not known: the trail fades on its way.
 * The facts of the chosen period are played again and again, the latest first.
 */
import type { Ev, Summary, Win } from './lib/data';
import type { LayerId, Stage } from './stage';

export interface Blow {
  e: Ev;
  kind: 'ransom' | 'incident';
}
/** Which figure of a country feeds the machines that go up, layer by layer. */
const UP = [
  ['attack', 'a'],
  ['scan', 'sc'],
  ['phish', 'ph'],
  ['c2', 'c2'],
] as const;

/** The blows of a period, the most recent first. */
export function blows(l: Ev[], since: number, on: Record<LayerId, boolean>): Blow[] {
  return l
    .filter(
      (e) =>
        !!e.cc &&
        ((e.type === 'ransom' && on.ransom) || (e.type === 'incident' && on.press)) &&
        Date.parse(e.pub) >= since,
    )
    .sort((a, b) => (a.pub < b.pub ? 1 : -1))
    .map((e) => ({ e, kind: e.type as Blow['kind'] }));
}
/** A country drawn according to its real number of machines: twice as many machines, twice as many trails. */
export function draw(s: Summary, k: (typeof UP)[number][1], win: Win, x: number): string | null {
  const l = Object.entries(s.countries)
      .map(([cc, p]) => [cc, (k === 'a' && win === 'h1' ? s.windows.h1.cc[cc]?.a : p[k]) ?? 0] as const)
      .filter((r) => r[1] > 0),
    all = l.reduce((n, r) => n + r[1], 0);
  let left = x * all;
  for (const [cc, n] of l) if ((left -= n) < 0) return cc;
  return null;
}
export class Volley {
  private at = 0;
  private i = 0;
  private turn = 0;
  private list: Blow[] = [];
  private st: Stage;
  private from: () => { S?: Summary; E: Ev[]; since: number };
  private land: (b: Blow) => void;
  /** `land` is called when a blow that deserves its name lands. */
  constructor(st: Stage, from: () => { S?: Summary; E: Ev[]; since: number }, land: (b: Blow) => void) {
    this.st = st;
    this.from = from;
    this.land = land;
  }
  /** The period, the layers or the facts changed. */
  reset() {
    const { E, since } = this.from();
    this.list = blows(E, since, this.st.on);
    this.i = 0;
  }
  /** Called at each frame, and only while the map can be seen. */
  step(now: number) {
    const st = this.st;
    if (!st.on.strike || now < this.at) return;
    // A slow machine, already short of pixels, gets half as many.
    this.at = now + (st.globe.cap < 1.4 || innerWidth < 700 ? 300 : 105) * (0.6 + Math.random() * 0.8);
    const { S } = this.from(),
      n = this.turn++;
    if (n % 5 < 3 && this.list.length) {
      const b = this.list[this.i++ % this.list.length];
      const lands = st.shoot(b.e.cc!, b.kind === 'ransom' ? 'ransom' : 'press');
      if (lands && n % 30 === 0 && b.e.who) setTimeout(() => this.land(b), lands * 1000);
      return;
    }
    const up = UP.filter(([l]) => st.on[l]);
    if (!S || !up.length) return;
    const [l, k] = up[n % up.length],
      cc = draw(S, k, st.win, Math.random());
    if (cc) st.shoot(cc, l);
  }
}
