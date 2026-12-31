/** The world, flat or round, with its camera, gestures and layers. */
import { RAD, subsolar, vec, wrap, type City, type V3 } from '../lib/geo';
import type { Place, Series, Summary, Win } from './lib/data';
import { calm, resized } from './lib/dom';
import { fall, Globe, rise, type Column, type Shot } from './globe';
import { COUNTRIES, spot } from './spots';

export type LayerId = 'ransom' | 'attack' | 'c2' | 'phish' | 'scan' | 'press' | 'flow' | 'vuln' | 'ot' | 'strike';
export { COUNTRIES, spot };
const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;
const CYAN = rgb('#34d68a'),
  RED = rgb('#ff3b45'),
  VIOLET = rgb('#9b7dff'),
  PINK = rgb('#ff5cc0'),
  GOLD = rgb('#e9b935'),
  TEAL = rgb('#b9dc3a'),
  SLATE = rgb('#9aaca0'),
  ORANGE = rgb('#ff8a1f'),
  ICE = rgb('#e3ede6'),
  BLUE = rgb('#1fc27a');
/** Where the camera rests when nothing is chosen. */
const REST = { flat: { lat: 24, lon: 12, zoom: 1 }, globe: { lat: 26, lon: 4, zoom: 1 } };
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export class Stage {
  globe: Globe;
  on: Record<LayerId, boolean> = {
    ransom: true,
    attack: true,
    c2: true,
    phish: false,
    scan: false,
    press: false,
    flow: false,
    vuln: false,
    ot: false,
    strike: false,
  };
  spin = !calm;
  picked: string | null = null;
  hover: string | null = null;
  onpick: (cc: string | null) => void = () => {};
  onhover: (cc: string | null, x: number, y: number) => void = () => {};
  onframe: (now: number) => void = () => {};
  /** Period shown by the layers that have a date. */
  win: Win = 'd30';
  /** Set while replaying: claims per country around the shown day. */
  private past: Record<string, number> | null = null;
  private sum: Summary | null = null;
  private pal = new Uint8Array(1024);
  private fly: {
    a: { lat: number; lon: number; zoom: number };
    b: { lat: number; lon: number; zoom: number };
    t: number;
    d: number;
  } | null = null;
  private vx = 0;
  private vy = 0;
  private last = 0;
  private stir = 0;
  private busy = 3;
  private shown = true;
  private opening = false;
  private t0 = 0;
  private slow = 0;
  private rest = 0;
  private turn: { from: number; to: number; t: number } | null = null;
  /** Height left for the map, in pixels: it must always be covered. */
  private tall = 400;
  private shots: Shot[] = [];
  private sinks: { p: V3; c: V3; r: number; at: number }[] = [];

  constructor(
    cv: HTMLCanvasElement,
    private hit: HTMLElement,
    flat = true,
  ) {
    this.globe = new Globe(cv);
    const g = this.globe;
    g.mono = 1;
    g.flag = spot.get('DZ')!.i;
    g.flat = flat ? 1 : 0;
    g.view = { ...REST[flat ? 'flat' : 'globe'] };
    this.stir = performance.now() + 6000;
    resized(hit, () => this.size());
    this.size();
    new IntersectionObserver(([e]) => (this.shown = e.isIntersecting)).observe(hit);
    this.gestures();
    if (g.ok) {
      void this.assets();
      requestAnimationFrame((n) => this.loop(n));
    }
  }
  private async assets() {
    const g = this.globe,
      soon = () => this.touch();
    await Promise.allSettled([
      g.load('uAtlas', '/data/atlas.webp').then(soon),
      g.load('uEarth', '/data/earth-s.webp').then(soon),
      g.load('uNight', '/data/night.webp').then(soon),
      g.countries('/data/countries.png').then(() => this.colour()),
      fetch('/data/cities.json')
        .then((r) => r.json())
        .then((c: City[]) => g.setCities(c))
        .then(soon),
    ]);
    // The sharp picture comes last, and only where it will be seen.
    const net = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (!net?.saveData && innerWidth * devicePixelRatio > 1100)
      await g.load('uEarth', '/data/earth.webp').then(soon, () => {});
  }
  get isFlat() {
    return (this.turn?.to ?? this.globe.flat) > 0.5;
  }
  /** Once per visit the planet comes in from afar; the map, if that is the chosen view, unrolls from it. */
  open(first: boolean) {
    const g = this.globe;
    if (!g.ok || calm || !first) return;
    const flat = this.isFlat,
      b = { ...REST[flat ? 'flat' : 'globe'] };
    g.flat = 0;
    g.open = 0;
    this.opening = true;
    this.fly = { a: { lat: 50, lon: b.lon - 120, zoom: 0.3 }, b, t: performance.now() + 100, d: 1900 };
    Object.assign(g.view, this.fly.a);
    if (flat) this.turn = { from: 0, to: 1, t: performance.now() + 1750 };
  }
  /** Flat map or globe. One opens over the other. */
  shape(flat: boolean) {
    const g = this.globe,
      to = flat ? 1 : 0;
    if (this.isFlat === flat) return;
    if (calm) g.flat = to;
    else this.turn = { from: g.flat, to, t: performance.now() };
    this.vx = this.vy = 0;
    this.stir = performance.now();
    const f = this.picked && spot.get(this.picked);
    if (f) this.select(this.picked);
    else this.fly = { a: { ...g.view }, b: this.near(REST[flat ? 'flat' : 'globe']), t: performance.now(), d: 1100 };
    if (calm && this.fly) {
      g.view = { ...this.fly.b };
      this.fly = null;
    }
    this.touch();
  }
  /** The same place, by the shorter way round. */
  private near(v: { lat: number; lon: number; zoom: number }) {
    const lon = this.globe.view.lon;
    return { ...v, lon: lon + wrap(v.lon - lon) };
  }
  /** The flat map never shows what lies beyond its top or its bottom. */
  private hold() {
    const g = this.globe,
      v = g.view;
    if (g.flat <= 0.5) return;
    v.zoom = Math.max(1, Math.min(14, v.zoom));
    const half = this.tall / 2 / g.R,
      top = rise(83.6 * RAD) - half,
      low = rise(-60 * RAD) + half;
    v.lat = fall(low > top ? (low + top) / 2 : Math.max(low, Math.min(top, rise(v.lat * RAD)))) / RAD;
  }
  size() {
    const { clientWidth: w, clientHeight: H } = this.hit;
    if (!w || !H) return;
    const side = getComputedStyle(this.hit),
      l = parseFloat(side.getPropertyValue('--pad-l')) || 0,
      r = parseFloat(side.getPropertyValue('--pad-r')) || 0,
      b = parseFloat(side.getPropertyValue('--pad-b')) || 0,
      t = parseFloat(side.getPropertyValue('--pad-t')) || 0;
    // Those margins are written for a page read from the left.
    const left = document.documentElement.dir === 'rtl' ? r : l;
    const fw = w - l - r,
      fh = H - t - b;
    // Flat: the whole width of the world, or more when the frame is tall, so that no band stays empty.
    this.tall = H;
    this.globe.resize(
      w,
      H,
      left + fw / 2,
      t + fh / 2,
      Math.max(90, Math.min(fw * 0.46, fh * 0.455)),
      Math.max(fw / (2 * Math.PI), H / (rise(83.6 * RAD) - rise(-60 * RAD))),
    );
    this.touch();
  }
  touch() {
    this.busy = 3;
  }
  // ── layers ──
  data(s: Summary) {
    this.sum = s;
    this.build();
  }
  toggle(id: LayerId, on: boolean) {
    this.on[id] = on;
    this.build();
  }
  private build() {
    const s = this.sum;
    if (!s) return;
    const cs = Object.entries(s.countries),
      g = this.globe;
    const cols: Column[] = [];
    // Several kinds of column can stand in one country: side by side.
    const row = (
      [
        ['attack', 'a', CYAN],
        ['c2', 'c2', VIOLET],
        ['phish', 'ph', PINK],
        ['scan', 'sc', SLATE],
        ['vuln', 'vx', GOLD],
        ['ot', 'ot30', TEAL],
      ] as const
    ).filter(([l]) => this.on[l]);
    for (const [j, [, k, c]] of row.entries()) {
      const off = j - (row.length - 1) / 2,
        // Addresses are only kept for a day by their source: longer periods show that day.
        val = (cc: string, p: Place) => (k === 'a' && this.win === 'h1' ? s.windows.h1.cc[cc]?.a : p[k]) ?? 0,
        top = Math.max(...cs.map(([cc, p]) => val(cc, p)), 1);
      for (const [cc, p] of cs) {
        const at = spot.get(cc),
          n = val(cc, p);
        if (at && n)
          cols.push({
            p: vec(at.lat, at.lon + (row.length > 1 ? off * Math.min(2.2, 0.35 + at.size * 0.16) : 0)),
            // Six kinds of light at once would burn the map: each gets smaller.
            h: (0.02 + 0.36 * Math.sqrt(n / top)) * (row.length > 3 ? 0.5 : 1),
            c,
          });
      }
    }
    if (this.past) cols.length = 0;
    g.setColumns(cols);
    const arcs = [];
    if (this.on.flow && !this.past)
      for (const [a, b, n] of [...(s.flows.web ?? []), ...(s.flows.ddos ?? [])].slice(0, 70))
        if (a !== b && spot.has(a) && spot.has(b))
          arcs.push({ a: spot.get(a)!.p, b: spot.get(b)!.p, w: Math.min(1, n / 8), c: BLUE });
    g.setArcs(arcs);
    this.rings();
    this.colour();
  }
  private rings() {
    const s = this.sum,
      l = [...this.sinks];
    if (s && this.on.press && !this.past)
      for (const [cc, p] of Object.entries(s.windows[this.win].cc)) {
        const at = spot.get(cc);
        if (at && p.inc)
          l.push({
            p: at.p,
            c: ORANGE,
            r: 0.035 + 0.02 * Math.min(4, Math.sqrt(p.inc)),
            at: -((at.i * 0.618) % 1) - 0.001,
          });
      }
    // The countries most often named in claims over the period keep a beacon.
    if (s && this.on.ransom && !this.past) {
      const top = Object.entries(s.windows[this.win].cc)
        .filter(([cc, p]) => p.rw && spot.has(cc))
        .sort((a, b) => b[1].rw! - a[1].rw!)
        .slice(0, 6);
      for (const [cc, p] of top) {
        const at = spot.get(cc)!;
        l.push({
          p: at.p,
          c: RED,
          r: 0.06 + 0.11 * Math.sqrt(p.rw! / top[0][1].rw!),
          at: -((at.i * 0.618) % 1) - 0.001,
        });
      }
    }
    const f = this.picked && spot.get(this.picked);
    if (f) l.push({ p: f.p, c: ICE, r: Math.min(0.3, 0.05 + (f.size * RAD) / 1.6), at: -0.001 });
    this.globe.setRings(l);
    this.touch();
  }
  private colour() {
    const p = this.pal,
      s = this.sum,
      src = this.past;
    p.fill(0);
    const val = (cc: string) => (src ? (src[cc] ?? 0) : this.on.ransom ? (s?.windows[this.win].cc[cc]?.rw ?? 0) : 0);
    let top = 1;
    for (const [cc] of COUNTRIES) top = Math.max(top, val(cc));
    if (src) top = Math.max(top, 6);
    for (const [i, [cc]] of COUNTRIES.entries()) {
      const v = val(cc),
        k = v ? 0.16 + 0.84 * Math.sqrt(v / top) : 0,
        o = (i + 1) * 4,
        lit = cc === this.picked ? 0.5 : cc === this.hover ? 0.28 : 0;
      for (let c = 0; c < 3; c++) p[o + c] = Math.min(255, (RED[c] * k * (1 - lit * 0.6) + ICE[c] * lit * 0.8) * 255);
      p[o + 3] = Math.min(255, Math.max(k, lit) * 255);
    }
    this.globe.paint(p);
    this.touch();
  }
  /** A ring that widens once: something was just published about this country. */
  ping(cc: string, kind: 'ransom' | 'incident' = 'ransom') {
    const at = spot.get(cc);
    if (!at) return;
    const now = this.globe.time;
    this.sinks = [
      ...this.sinks.filter((x) => now - x.at < 2.7),
      { p: at.p, c: kind === 'ransom' ? RED : ORANGE, r: 0.11, at: now },
    ].slice(-40);
    this.rings();
  }
  /**
   * One missile on this country, coming down on it or leaving it. Returns the seconds left before it lands, or 0 when
   * nothing was drawn.
   */
  shoot(cc: string, id: 'ransom' | 'press' | 'attack' | 'scan' | 'phish' | 'c2') {
    const at = spot.get(cc),
      g = this.globe;
    if (!at || calm || this.past || this.opening || this.turn || document.hidden) return 0;
    const up = id !== 'ransom' && id !== 'press',
      now = g.time,
      d = up ? 1.7 + Math.random() * 0.5 : 1.35 + Math.random() * 0.5,
      // Large countries are not hit at one single point, and that point says nothing: a little spread, around the centre.
      r = Math.min(5, at.size * 0.16),
      turn = Math.random() * 2 * Math.PI,
      k = r * Math.sqrt(Math.random()),
      p = vec(at.lat + k * Math.sin(turn), at.lon + (k * Math.cos(turn)) / Math.max(0.4, Math.cos(at.lat * RAD)));
    this.shots = [
      ...this.shots.filter((x) => now - x.at < x.d),
      {
        p,
        c: { ransom: RED, press: ORANGE, attack: CYAN, scan: SLATE, phish: PINK, c2: VIOLET }[id],
        at: now,
        d,
        lean: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.75),
        high: (up ? 0.26 : 0.36) + Math.random() * 0.24,
        w: up ? 0.9 : 1.15,
        up,
      },
    ].slice(-60);
    g.setShots(this.shots);
    const lands = d / 1.3;
    if (!up) {
      this.sinks = [
        ...this.sinks.filter((x) => now - x.at < 2.7),
        { p, c: id === 'ransom' ? RED : ORANGE, r: 0.075, at: now + lands },
      ].slice(-40);
      this.rings();
    }
    return lands;
  }
  /** Shows one day of the past (a week of claims, fading), or null for the present. */
  replay(se: Series, i: number | null) {
    const was = this.past;
    if (i === null) this.past = null;
    else {
      const m: Record<string, number> = {};
      for (let k = 0; k < 7; k++)
        for (const [cc, n] of Object.entries(se.geo[se.days[i - k]] ?? {})) m[cc] = (m[cc] ?? 0) + n * (1 - k / 7);
      this.past = m;
    }
    if (!was !== !this.past) this.build();
    else this.colour();
  }
  /** Colours the countries from these figures and nothing else: no layer, no arc. */
  only(m: Record<string, number>) {
    this.past = m;
    this.colour();
    this.rings();
  }
  select(cc: string | null, move = true) {
    this.picked = cc && spot.has(cc) ? cc : null;
    this.build();
    const f = this.picked && spot.get(this.picked);
    if (f && move)
      this.go(
        f.lat,
        f.lon,
        this.isFlat ? Math.max(1.8, Math.min(6, 62 / (f.size + 6))) : Math.max(1.25, Math.min(3.4, 34 / (f.size + 6))),
      );
  }
  go(lat: number, lon: number, zoom: number, d = 1500) {
    const a = { ...this.globe.view };
    this.vx = this.vy = 0;
    this.stir = performance.now();
    const b = {
      lat: this.isFlat ? lat : Math.max(-80, Math.min(80, lat * 0.92)),
      lon: a.lon + wrap(lon - a.lon),
      zoom,
    };
    if (calm) {
      this.globe.view = b;
      this.hold();
    } else this.fly = { a, b, t: performance.now(), d };
    this.touch();
  }
  zoom(k: number) {
    const v = this.globe.view;
    v.zoom = Math.max(0.8, Math.min(12, v.zoom * k));
    this.hold();
    this.stir = performance.now();
    this.touch();
  }
  period(w: Win) {
    this.win = w;
    this.build();
  }
  world() {
    const f = this.isFlat;
    this.go(f ? REST.flat.lat : 20, f ? REST.flat.lon : this.globe.view.lon, 1);
  }
  at(x: number, y: number): string | null {
    const g = this.globe,
      q = g.unproject(x, y);
    if (!q) return null;
    const i = g.under(q.lat, q.lon);
    if (i) return COUNTRIES[i - 1][0];
    // Small islands are a pixel wide: near enough counts.
    let best: string | null = null,
      d = 16;
    for (const c of spot.values()) {
      if (c.size > 3) continue;
      const s = g.project(c.p),
        k = Math.hypot(s.x - x, s.y - y);
      if (s.vis && s.z > 0 && k < d) [best, d] = [c.cc, k];
    }
    return best;
  }
  // ── hands ──
  private gestures() {
    const el = this.hit,
      g = this.globe,
      pts = new Map<number, PointerEvent>();
    let from: { x: number; y: number } | null = null,
      moved = false,
      pinch = 0,
      at = 0;
    const xy = (e: PointerEvent | WheelEvent | MouseEvent) => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, e);
      this.fly = null;
      this.vx = this.vy = pinch = 0;
      const [x, y] = xy(e);
      from = { x, y };
      moved = pts.size > 1;
    });
    el.addEventListener('pointermove', (e) => {
      const [x, y] = xy(e);
      this.stir = performance.now();
      if (!from) {
        const cc = e.pointerType === 'mouse' ? this.at(x, y) : null;
        el.style.cursor = cc ? 'pointer' : 'grab';
        if (cc !== this.hover) {
          this.hover = cc;
          this.colour();
        }
        this.onhover(cc, e.clientX, e.clientY);
        return;
      }
      pts.set(e.pointerId, e);
      if (pts.size > 1) {
        const [a, b] = [...pts.values()],
          d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinch) this.zoom(d / pinch);
        pinch = d;
        return;
      }
      const dx = x - from.x,
        dy = y - from.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      this.onhover(null, 0, 0);
      const k = 1 / (g.R * RAD),
        dt = Math.max(8, e.timeStamp - at),
        flat = g.flat > 0.5,
        gx = (-dx * k) / (flat ? 1 : Math.max(0.35, Math.cos(g.view.lat * RAD))),
        gy = flat ? fall(rise(g.view.lat * RAD) + dy / g.R) / RAD - g.view.lat : dy * k;
      at = e.timeStamp;
      g.view.lon += gx;
      g.view.lat = Math.max(-85, Math.min(85, g.view.lat + gy));
      this.hold();
      this.vx = calm ? 0 : gx / dt;
      this.vy = calm ? 0 : gy / dt;
      from = { x, y };
      el.style.cursor = 'grabbing';
      this.touch();
    });
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (!from || pts.size) return;
      if (e.timeStamp - at > 60) this.vx = this.vy = 0;
      from = null;
      if (!moved && e.type === 'pointerup') this.onpick(this.at(...xy(e)));
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => {
      if (from) return;
      if (this.hover) {
        this.hover = null;
        this.colour();
      }
      this.onhover(null, 0, 0);
    });
    // At the widest view, scrolling down moves the page; every other wheel movement zooms.
    el.addEventListener(
      'wheel',
      (e) => {
        if (e.deltaY > 0 && g.view.zoom <= 1.001 && !e.ctrlKey) return;
        e.preventDefault();
        this.fly = null;
        this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
        if (g.view.zoom < 1) g.view.zoom = 1;
      },
      { passive: false },
    );
    el.addEventListener('keydown', (e) => {
      const v = g.view,
        s = 9 / v.zoom,
        m: Record<string, () => void> = {
          ArrowLeft: () => (v.lon -= s),
          ArrowRight: () => (v.lon += s),
          ArrowUp: () => (v.lat = Math.min(85, v.lat + s)),
          ArrowDown: () => (v.lat = Math.max(-85, v.lat - s)),
          '+': () => this.zoom(1.4),
          '=': () => this.zoom(1.4),
          '-': () => this.zoom(1 / 1.4),
          Enter: () => this.onpick(this.at(g.cx, g.cy)),
          Escape: () => this.onpick(null),
        };
      const f = m[e.key];
      if (!f || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.fly = null;
      this.stir = performance.now();
      f();
      this.hold();
      this.touch();
    });
  }
  // ── clock ──
  private loop(now: number) {
    requestAnimationFrame((n) => this.loop(n));
    const gap = now - this.last,
      dt = Math.min(64, gap),
      g = this.globe;
    // Nobody is touching the map: a machine without a graphics card draws it now and then.
    if (gap < this.rest && now - this.stir > 1000) return;
    this.last = now;
    if (!this.shown || document.hidden) return;
    if (this.opening) {
      this.t0 ||= now;
      const k = Math.min(1, Math.max(0, (now - this.t0 - 100) / 900));
      g.open = ease(k);
      if (k === 1) this.opening = false;
      this.touch();
    }
    if (this.turn) {
      const { from, to, t } = this.turn,
        k = Math.min(1, Math.max(0, (now - t) / 1100));
      g.flat = from + (to - from) * ease(k);
      if (k === 1) this.turn = null;
      this.touch();
    }
    if (this.fly) {
      const { a, b, t, d } = this.fly,
        k = Math.min(1, Math.max(0, (now - t) / d)),
        e = ease(k);
      g.view = {
        lat: a.lat + (b.lat - a.lat) * e,
        lon: a.lon + (b.lon - a.lon) * e,
        zoom: a.zoom * (b.zoom / a.zoom) ** e * (1 - 0.14 * Math.sin(Math.PI * e)),
      };
      if (k === 1) this.fly = null;
      this.touch();
    } else if (Math.abs(this.vx) + Math.abs(this.vy) > 0.0004) {
      g.view.lon += this.vx * dt;
      g.view.lat = Math.max(-85, Math.min(85, g.view.lat + this.vy * dt));
      this.vx *= 0.94 ** (dt / 16);
      this.vy *= 0.94 ** (dt / 16);
      this.touch();
    } else if (this.spin && !g.flat && !this.picked && now - this.stir > 3500 && g.view.zoom < 1.6)
      g.view.lon += dt * 0.0028;
    this.hold();
    this.onframe(now);
    if (!calm) g.time += dt / 1000;
    else if (--this.busy < 0) return;
    const sun = subsolar(Date.now());
    g.sun = vec(sun.lat, sun.lon);
    if (g.draw()) this.touch();
    // A machine that cannot keep up gets fewer pixels rather than fewer frames.
    this.slow = dt > 34 ? this.slow + Math.max(1, gap / 60) : Math.max(0, this.slow - 0.5);
    if (this.slow > 40 && !this.rest) {
      this.slow = 0;
      // Already at the fewest pixels, there is no graphics card: the page comes first, the map moves by steps.
      if (g.cap <= 0.75) this.rest = 400;
      g.cap = Math.max(0.75, g.cap - 0.35);
      this.size();
    }
  }
}
