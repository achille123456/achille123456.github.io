import { Globe, heading, type Plane } from './globe';
import { play as roll, type Player } from './video';
import type { Sat } from './sats';
import capitals from '../data/capitals.mjs';
import { RAD, vec, km, wrap, subsolar, solarHour, type City, type V3 } from '../lib/geo';
import {
  URLS,
  at,
  getJSON,
  parseEonet,
  parseKp,
  parseQuakes,
  rank,
  type Cyber,
  type Ev,
  type Snapshot,
  type Victim,
} from '../lib/feeds';
import { HUE, ICON, LAYERS, type Layer } from '../lib/icons';
import { words, type Voice } from '../lib/text';
import { fill, type Lang } from '../i18n/meta';
import type { Topic } from '../i18n';
import { CAMS, FORM, SPACE, TV, road, uid, type Cam } from '../lib/lives';

interface News {
  t: number;
  title: string;
  url: string;
  src: string;
  cc: string | null;
}
type Sel =
  | { k: 'ev'; e: Ev }
  | { k: 'cc'; cc: string }
  | { k: 'place'; lat: number; lon: number; name?: string }
  | { k: 'sat'; id: number }
  | { k: 'cam'; c: Cam }
  | { k: 'plane'; p: Craft };
/** call sign, lat, lon, altitude ft, knots, track°, type, military */
type Craft = [string, number, number, number, number, number, string, number];
type Hit = { x: number; y: number; r: number; sel: Sel };

const WEEK = 6048e5,
  DAY = 864e5,
  CAP = capitals as unknown as Record<string, [number, number, string]>;
/** Links and shared addresses are written by others: only web links are followed, and a broken escape is not an error. */
const web = (u: unknown): u is string => {
  try {
    return typeof u === 'string' && /^https?:$/.test(new URL(u).protocol);
  } catch {
    return false;
  }
};
const unescape = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
};
// Hosts without a server read the collected files (scripts/live.mjs) instead of the live endpoints.
const LIVE = import.meta.env.PUBLIC_LIVE as string | undefined,
  OLD = 2 * 36e5,
  live = (file: string, endpoint: string) => (LIVE ? `${LIVE}/${file}.json` : endpoint);
const root = document.querySelector<HTMLElement>('.obs');
if (root) boot(root);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  ...kids: (Node | string | null | undefined | false)[]
) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...(kids.filter(Boolean) as (Node | string)[]));
  return n;
}
function icon(l: Layer) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 16 16');
  s.setAttribute('class', `ic ${l}`);
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICON[l]);
  s.append(p);
  return s;
}

function boot(root: HTMLElement) {
  const lang = root.dataset.lang as Lang,
    topic = root.dataset.topic as Topic | '',
    embed = root.dataset.embed === '1';
  const W = words(lang, JSON.parse(root.querySelector('.voice')!.textContent!) as Voice),
    U = W.d.ui,
    $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const glc = $<HTMLCanvasElement>('.gl'),
    ov = $<HTMLCanvasElement>('.ov'),
    hole = $('.hole'),
    stage = $('.stage'),
    panel = $('.side'),
    tl = $<HTMLCanvasElement>('.tl'),
    range = $<HTMLInputElement>('.range');
  const ctx = ov.getContext('2d')!,
    tctx = tl.getContext('2d')!,
    globe = new Globe(glc),
    E = W.d.eye,
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const font = getComputedStyle(document.body).fontFamily,
    path = Object.fromEntries(LAYERS.map((l) => [l, new Path2D(ICON[l])])) as Record<Layer, Path2D>;

  const S = {
    data: { at: null, quakes: [], events: [], kp: [] } as Snapshot,
    news: [] as News[],
    newsAt: 0,
    cyber: { at: null, origins: [], victims: [], pairs: [] } as Cyber,
    cities: [] as City[],
    sats: [] as Sat[],
    aurora: null as Uint8Array<ArrayBuffer> | null,
    planes: [] as Craft[],
    roads: [] as Cam[],
    t: Date.now(),
    live: true,
    playing: false,
    layers: new Set<Layer>(),
    sel: null as Sel | null,
    seen: new Set<string>(),
    good: 0,
    bad: new Set<string>(),
  };
  let armed = false;
  const only: Partial<Record<Topic, Layer[]>> = {
    news: ['news'],
    cams: ['cams'],
    cyber: ['cyber'],
    flights: ['flights'],
    quake: ['quake'],
    fire: ['fire'],
    storm: ['storm'],
    volcano: ['volcano'],
    aurora: ['aurora'],
    iss: ['sats'],
  };
  for (const l of (topic && only[topic]) || LAYERS) S.layers.add(l);
  if (!globe.ok) {
    $('.noglobe').hidden = false;
    root.classList.add('flat');
  }

  // ───────── view ─────────
  let dirty = true,
    hits: Hit[] = [],
    fly: { a: typeof globe.view; b: typeof globe.view; t: number; d: number } | null = null,
    spin = !calm,
    vx = 0,
    vy = 0,
    shown = true;
  const start = subsolar(S.t);
  globe.view = { lat: topic === 'aurora' ? 62 : 20, lon: wrap(start.lon + (topic === 'aurora' ? 150 : 38)), zoom: 1 };
  const touch = () => {
    dirty = true;
  };
  globe.mono = topic === 'cyber' || topic === 'news' || topic === 'flights' ? 1 : 0;
  globe.time = Math.random() * 40;
  // The lids open once per visit.
  let opening = !embed && !calm;
  try {
    opening &&= !sessionStorage.getItem('tl-open');
    sessionStorage.setItem('tl-open', '1');
  } catch {
    /* storage unavailable */
  }
  if (opening) globe.open = 0;
  let openAt = 0;
  const goto = (lat: number, lon: number, zoom = Math.max(globe.view.zoom, 2.2), slow = false) => {
    spin = false;
    vx = vy = 0;
    const a = { ...globe.view },
      b = { lat: Math.max(-85, Math.min(85, lat)), lon: a.lon + wrap(lon - a.lon), zoom };
    if (calm) {
      globe.view = b;
      touch();
    } else fly = { a, b, t: performance.now(), d: slow ? 2400 : 900 };
  };
  const zoomBy = (f: number) => {
    spin = false;
    fly = null;
    globe.view.zoom = Math.max(1, Math.min(48, globe.view.zoom * f));
    touch();
  };

  const mon = root.querySelector<HTMLElement>('.mon'),
    slots = [...root.querySelectorAll<HTMLElement>('.slot')];
  let anchors: ({ x: number; y: number; w: number; h: number } | null)[] = [];
  function layout() {
    const s = stage.getBoundingClientRect(),
      h = (hole.offsetWidth ? hole : stage).getBoundingClientRect(),
      dpr = Math.min(2, devicePixelRatio || 1);
    globe.resize(
      s.width,
      s.height,
      h.left - s.left + h.width / 2,
      h.top - s.top + h.height / 2,
      Math.max(90, Math.min(h.width / 2.5, h.height / (embed ? 2.3 : 2.42))),
    );
    anchors = [mon, ...slots].map((n) => {
      const b = n?.querySelector('.screen')?.getBoundingClientRect();
      return b?.width ? { x: b.left - s.left, y: b.top - s.top, w: b.width, h: b.height } : null;
    });
    for (const [c, w, ht] of [
      [ov, s.width, s.height],
      [tl, tl.clientWidth, tl.clientHeight],
    ] as const) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(ht * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    touch();
    drawTimeline();
  }
  new ResizeObserver(layout).observe(stage);
  new ResizeObserver(layout).observe(hole);
  new ResizeObserver(layout).observe(tl);
  if (mon) new ResizeObserver(layout).observe(mon);
  new IntersectionObserver((e) => {
    shown = e[0].isIntersecting;
    touch();
  }).observe(stage);
  document.fonts?.ready.then(() => {
    touch();
    drawTimeline();
  });

  // ───────── overlay ─────────
  const ink = (a: number) => `rgba(234,241,247,${a})`;
  // The iris is a clock: midnight UTC at the top, one fibre for every five minutes of the last 24 hours, as long as what was reported then.
  let bins: { h: number; c: string }[] = [],
    binsAt = 0;
  function count(now: number) {
    if (now - binsAt < 4000 && bins.length) return;
    binsAt = now;
    const t = S.t,
      v = Array.from({ length: 288 }, () => ({ h: 0, m: 0, c: '' }));
    const put = (at: number, w: number, c: string) => {
      if (at > t || at < t - DAY) return;
      const b = v[Math.floor((at % DAY) / 3e5)];
      b.h += w;
      if (w > b.m) {
        b.m = w;
        b.c = c;
      }
    };
    for (const n of S.news) put(n.t, 0.16, HUE.news);
    for (const q of S.data.quakes) put(q.t, 0.1 + Math.max(0, q.mag! - 2.5) * 0.24, HUE.quake);
    for (const q of S.cyber.victims) put(q.t, 0.22, HUE.cyber);
    bins = v.map((b) => ({ h: Math.min(1, b.h), c: b.c }));
  }
  function dial(now: number) {
    const a = Math.max(0, Math.min(1, (1.75 - globe.view.zoom) / 0.35));
    if (!a) return;
    count(now);
    const { cx, cy, R } = globe,
      r0 = R * 1.445,
      len = R * 0.17,
      head = ((S.t % DAY) / DAY) * 288;
    const at = (i: number, r: number) => {
      const w = (i / 288) * Math.PI * 2 - Math.PI / 2;
      return [cx + Math.cos(w) * r, cy + Math.sin(w) * r] as const;
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, globe.w, anchors.slice(1).find(Boolean)?.y ?? globe.h);
    ctx.clip();
    ctx.lineCap = 'butt';
    for (const c of ['', HUE.news, HUE.quake, HUE.cyber])
      for (const fresh of [0, 1]) {
        ctx.beginPath();
        for (let i = 0; i < 288; i++) {
          const b = bins[i],
            age = (head - i + 288) % 288;
          if (b.c !== c || (age < 72 ? 1 : 0) !== fresh) continue;
          const k = c ? 0.05 + b.h : i % 12 ? 0.035 : 0.09;
          ctx.moveTo(...at(i + 0.5, r0));
          ctx.lineTo(...at(i + 0.5, r0 + len * k));
        }
        ctx.strokeStyle = c || ink(1);
        ctx.globalAlpha = a * (c ? (fresh ? 0.95 : 0.5) : 0.3);
        ctx.lineWidth = c ? 1.8 : 1;
        ctx.stroke();
      }
    ctx.globalAlpha = a;
    ctx.font = `560 11px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink(0.62);
    for (const h of [0, 3, 6, 9, 12, 15, 18, 21]) {
      const [x, y] = at(h * 12, r0 - 11);
      ctx.fillText(String(h).padStart(2, '0'), x, y);
    }
    ctx.beginPath();
    ctx.moveTo(...at(head, r0 - 4));
    ctx.lineTo(...at(head, r0 + len * 1.1));
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  const taken: [number, number, number][] = [];
  const free = (x: number, y: number, r: number) =>
    !taken.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < (q[2] + r) ** 2) && (taken.push([x, y, r]), true);
  function glyph(l: Layer, x: number, y: number, a: number, size = 15) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 16, size / 16);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(4,7,12,.85)';
    ctx.lineWidth = 4.5;
    ctx.stroke(path[l]);
    ctx.strokeStyle = ctx.fillStyle = HUE[l];
    ctx.lineWidth = 1.7;
    if (l !== 'storm') ctx.fill(path[l]);
    ctx.stroke(path[l]);
    ctx.restore();
  }
  const on = (l: Layer) => S.layers.has(l);

  function overlay(now: number) {
    ctx.clearRect(0, 0, globe.w, globe.h);
    hits = [];
    taken.length = 0;
    let anim = false;
    dial(now);
    wires(now);
    const t = S.t,
      zs = Math.sqrt(globe.view.zoom),
      selId = S.sel?.k === 'ev' ? S.sel.e.id : '';
    if (on('quake'))
      for (const q of [...S.data.quakes].reverse()) {
        if (q.t > t || q.t < t - WEEK) continue;
        const p = globe.project(vec(q.lat, q.lon));
        if (!p.vis) continue;
        const age = (t - q.t) / DAY,
          a = age < 1 ? 1 - age * 0.45 : Math.max(0.18, 0.42 - age * 0.04),
          r = 2.5 * 1.52 ** (q.mag! - 2.5) * Math.min(1.8, zs);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r, 0, 0, 7);
        ctx.fillStyle = `rgba(255,84,48,${a * 0.3})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255,128,96,${a})`;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        if (age < 0.5 && !calm)
          for (const o of [0, 0.5]) {
            const f = (now / 2600 + q.lon + 180 + o) % 1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r + f * (14 + r * 1.4), 0, 7);
            ctx.strokeStyle = `rgba(255,128,96,${(1 - f) ** 1.5 * 0.85})`;
            ctx.stroke();
          }
        hits.push({ x: p.x, y: p.y, r: Math.max(9, r), sel: { k: 'ev', e: q } });
      }
    for (const e of S.data.events) {
      if (!on(e.kind)) continue;
      const w = at(e, t);
      if (!w) continue;
      if (e.kind === 'storm' && e.track) {
        ctx.beginPath();
        let pen = false;
        for (const k of e.track) {
          if (k[0] > t) break;
          const p = globe.project(vec(k[1], k[2]));
          if (p.vis) {
            pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
            pen = true;
          } else pen = false;
        }
        ctx.strokeStyle = 'rgba(127,230,255,.85)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      const p = globe.project(vec(w.lat, w.lon));
      if (!p.vis) continue;
      if (e.id === selId || free(p.x, p.y, e.kind === 'fire' ? 6 : 8))
        glyph(e.kind, p.x, p.y, 1, e.kind === 'storm' ? 21 : 15);
      else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, 7);
        ctx.fillStyle = HUE[e.kind];
        ctx.fill();
      }
      hits.push({ x: p.x, y: p.y, r: 11, sel: { k: 'ev', e } });
    }
    if (on('sats') && S.sats.length && satPos.size)
      for (const [id, s] of satPos) {
        const p = globe.project(s.p, 1 + s.alt / 6371);
        if (!p.vis) continue;
        const iss = id === 25544;
        if (iss) {
          ctx.beginPath();
          let pen = false;
          for (const o of orbit) {
            const k = globe.project(o.p, o.r);
            if (k.vis) {
              pen ? ctx.lineTo(k.x, k.y) : ctx.moveTo(k.x, k.y);
              pen = true;
            } else pen = false;
          }
          ctx.strokeStyle = ink(0.5);
          ctx.setLineDash([2, 4]);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);
          glyph('sats', p.x, p.y, 1, 18);
          label('ISS', p.x + 13, p.y);
        } else {
          ctx.fillStyle = ink(0.8);
          ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
        }
        if (iss || topic === 'iss') hits.push({ x: p.x, y: p.y, r: iss ? 14 : 7, sel: { k: 'sat', id } });
      }
    if (on('cams')) eyes(now);
    if (on('cyber') && S.live) anim = attacks(now) || anim;
    if (on('news')) {
      ctx.font = `650 12px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const small: [number, number][] = [];
      for (const [cc, list] of byCountry()) {
        const c = CAP[cc];
        if (!c) continue;
        const p = globe.project(vec(c[0], c[1]));
        if (!p.vis) continue;
        const sel = S.sel?.k === 'cc' && S.sel.cc === cc;
        if (sel || free(p.x, p.y, 11)) {
          const s = String(list.length),
            w = Math.max(20, 12 + s.length * 7.5);
          ctx.beginPath();
          ctx.rect(p.x - w / 2, p.y - 9, w, 18);
          ctx.fillStyle = sel ? '#ff5a3c' : 'rgba(6,10,16,.78)';
          ctx.fill();
          ctx.strokeStyle = sel ? '#ff5a3c' : '#fff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.fillText(s, p.x, p.y + 0.5);
        } else if (!taken.some((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < 12)) small.push([p.x, p.y]);
        hits.push({ x: p.x, y: p.y, r: 13, sel: { k: 'cc', cc } });
      }
      ctx.fillStyle = '#fff';
      for (const [x, y] of small) ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    // names for the largest quakes of the day, once the markers are settled
    if (on('quake'))
      for (const q of S.data.quakes)
        if (q.mag! >= 6 && q.t <= t && q.t > t - DAY * 2) {
          const p = globe.project(vec(q.lat, q.lon));
          if (p.vis && free(p.x + 34, p.y, 16))
            label(`M ${W.mag(q.mag!)}`, p.x + 5 + 2.5 * 1.52 ** (q.mag! - 2.5) * Math.min(1.8, zs), p.y);
        }
    reticle(now);
    return anim || !calm;
  }
  const spot = (): { lat: number; lon: number } | null => {
    const s = S.sel;
    if (!s) return aim;
    const c =
      s.k === 'ev'
        ? at(s.e, S.t)
        : s.k === 'place'
          ? s
          : s.k === 'cc'
            ? { lat: CAP[s.cc][0], lon: CAP[s.cc][1] }
            : s.k === 'cam'
              ? isNaN(s.c.lat)
                ? null
                : s.c
              : s.k === 'plane'
                ? where(s.p)
                : null;
    return c ?? null;
  };
  // Target lock: brackets close in on the point, then keep turning around it.
  let aim: { lat: number; lon: number } | null = null,
    aimKey = '',
    aimAt = 0;
  function reticle(now: number) {
    const c = spot();
    if (!c) {
      aimKey = '';
      return;
    }
    const key = S.sel?.k === 'plane' ? S.sel.p[0] : `${c.lat.toFixed(1)},${c.lon.toFixed(1)}`;
    if (key !== aimKey) {
      aimKey = key;
      aimAt = now;
    }
    const p = globe.project(vec(c.lat, c.lon));
    if (!p.vis) return;
    const k = calm ? 1 : 1 - (1 - Math.min(1, (now - aimAt) / 900)) ** 4,
      r = 24 + (1 - k) * 150,
      w = calm ? 0 : now / 2600 + (1 - k) * 2.4;
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = k;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, w + (i * Math.PI) / 2 + 0.28, w + (i * Math.PI) / 2 + 1.0);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.moveTo(p.x + x * 9, p.y + y * 9);
      ctx.lineTo(p.x + x * 17, p.y + y * 17);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Cameras on the globe: named ones carry the glyph, road networks appear as dust that resolves on zoom.
  function eyes(now: number) {
    const z = globe.view.zoom,
      step = z > 5 ? 1 : z > 2.4 ? 3 : 14,
      pull = topic === 'cams' ? 1 : 0.7;
    ctx.fillStyle = HUE.cams;
    ctx.globalAlpha = 0.75 * pull;
    const d = z > 8 ? 4 : z > 3 ? 2.6 : 1.7;
    for (let i = 0; i < S.roads.length; i += step) {
      const c = S.roads[i],
        p = globe.project(vec(c.lat, c.lon));
      if (!p.vis || p.x < 0 || p.y < 0 || p.x > globe.w || p.y > globe.h) continue;
      ctx.fillRect(p.x - d / 2, p.y - d / 2, d, d);
      if (z > 5) hits.push({ x: p.x, y: p.y, r: 6, sel: { k: 'cam', c } });
    }
    ctx.globalAlpha = 1;
    for (const c of CAMS) {
      const p = globe.project(vec(c.lat, c.lon));
      if (!p.vis) continue;
      if (free(p.x, p.y, 7)) glyph('cams', p.x, p.y, 1, topic === 'cams' ? 17 : 14);
      else {
        ctx.fillStyle = HUE.cams;
        ctx.fillRect(p.x - 1.8, p.y - 1.8, 3.6, 3.6);
      }
      if (!calm) {
        const f = (now / 3200 + c.lon) % 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7 + Math.abs(f) * 10, 0, 7);
        ctx.strokeStyle = `rgba(200,255,107,${(1 - Math.abs(f)) * 0.4})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      hits.push({ x: p.x, y: p.y, r: 10, sel: { k: 'cam', c } });
    }
  }
  // A wire runs from each screen to the place it shows; pulses travel towards the screen.
  function wires(now: number) {
    if (embed) return;
    const on: [number, Cam | null][] = [[0, tuned.cam], ...slotCam.map((c, i) => [i + 1, c] as [number, Cam | null])];
    for (const [i, c] of on) {
      const b = anchors[i];
      if (!b || !c || isNaN(c.lat) || c.k === 'G') continue;
      const p = globe.project(vec(c.lat, c.lon));
      if (!p.vis || p.z < 0.05 || p.x < 0 || p.y < 0 || p.x > globe.w || p.y > globe.h) continue;
      const q = i ? { x: b.x + b.w / 2, y: b.y } : { x: b.x > p.x ? b.x : b.x + b.w, y: b.y + b.h * 0.5 },
        m = i ? { x: q.x, y: q.y - 18 } : { x: q.x + (b.x > p.x ? -26 : 26), y: q.y },
        h = i ? HUE.cams : '#ff5a3c';
      const L = [Math.hypot(m.x - p.x, m.y - p.y), i ? 18 : 26],
        all = L[0] + L[1];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(m.x, m.y);
      ctx.lineTo(q.x, q.y);
      ctx.strokeStyle = h;
      ctx.globalAlpha = i ? 0.34 : 0.6;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = h;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      if (calm) continue;
      for (const o of [0, 0.5]) {
        const f = ((now / 1700 + i * 0.23 + o) % 1) * all,
          a = f < L[0];
        const k = a ? f / L[0] : (f - L[0]) / L[1],
          [u, v] = a ? [p, m] : [m, q];
        ctx.fillRect(u.x + (v.x - u.x) * k - 1.5, u.y + (v.y - u.y) * k - 1.5, 3, 3);
      }
    }
  }
  // Arcs leave at a rate proportional to each pair's measured share; without pairs, origins and victims are marked in place.
  interface Arc {
    a: V3;
    b: V3;
    t: number;
    d: number;
    lift: number;
  }
  let arcs: Arc[] = [],
    nextArc = 0,
    wheel: { p: { from: string; to: string }; c: number }[] = [],
    wheelOf: unknown = null;
  const mix = (a: V3, b: V3, f: number): V3 => {
    const w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) || 1e-6,
      s = Math.sin(w),
      x = Math.sin((1 - f) * w) / s,
      y = Math.sin(f * w) / s;
    return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
  };
  function attacks(now: number) {
    const c = S.cyber,
      peak = (l: { share: number }[]) => l[0]?.share || 1,
      from = rank(c, 'from').slice(0, 24),
      to = rank(c, 'to').slice(0, 24);
    // Origins rise from the ground, as tall as their share; targets are dashed rings.
    const mark = (l: typeof from, side: 0 | 1) => {
      for (const o of l) {
        const k = CAP[o.cc];
        if (!k) continue;
        const v = vec(k[0], k[1]),
          p = globe.project(v);
        if (!p.vis) continue;
        const s = Math.sqrt(o.share / peak(l)),
          r = 4 + 13 * s;
        if (side) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, calm ? 0 : now / 1500, 6.283 + (calm ? 0 : now / 1500));
          ctx.strokeStyle = ink(0.9);
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const q = globe.project(v, 1.02 + 0.34 * s),
            g = ctx.createLinearGradient(p.x, p.y, q.x, q.y);
          g.addColorStop(0, 'rgba(224,123,255,.95)');
          g.addColorStop(1, 'rgba(224,123,255,.05)');
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = g;
          ctx.lineWidth = 2 + 3 * s;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2 + 5 * s, 0, 7);
          ctx.fillStyle = 'rgba(224,123,255,.35)';
          ctx.strokeStyle = HUE.cyber;
          ctx.lineWidth = 1.2;
          ctx.fill();
          ctx.stroke();
        }
        hits.push({ x: p.x, y: p.y, r: Math.max(10, r), sel: { k: 'cc', cc: o.cc } });
      }
    };
    if (S.layers.size < 3 || !on('news')) {
      mark(from, 0);
      mark(to, 1);
    } else mark(from.slice(0, 8), 0);
    if (!c.pairs.length) return flashes(now);
    if (wheelOf !== c) {
      wheelOf = c;
      let s = 0;
      wheel = c.pairs.filter((p) => p.from !== p.to && CAP[p.from] && CAP[p.to]).map((p) => ({ p, c: (s += p.share) }));
    }
    if (calm) {
      arcs = wheel.slice(0, 14).map(({ p }) => ({
        a: vec(CAP[p.from][0], CAP[p.from][1]),
        b: vec(CAP[p.to][0], CAP[p.to][1]),
        t: now - 1e3,
        d: 1e3,
        lift: 0.18,
      }));
    } else if (wheel.length && now > nextArc) {
      nextArc = now + 110 + Math.random() * 160;
      const x = Math.random() * wheel.at(-1)!.c,
        { p } = wheel.find((w) => w.c >= x)!,
        j = () => (Math.random() - 0.5) * 5;
      const a = vec(CAP[p.from][0] + j() / 2, CAP[p.from][1] + j()),
        b = vec(CAP[p.to][0] + j() / 2, CAP[p.to][1] + j()),
        w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      arcs.push({ a, b, t: now, d: 900 + w * 650, lift: 0.06 + w * 0.13 });
    }
    arcs = arcs.filter((q) => now - q.t < q.d + 900);
    for (const q of arcs) {
      const f = Math.min(1, (now - q.t) / q.d),
        tail = calm ? 0 : Math.max(0, (now - q.t - 500) / q.d),
        n = 26;
      if (tail >= 1) continue;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      let last: { x: number; y: number; vis: boolean } | null = null;
      for (let i = 0; i <= n; i++) {
        const g = tail + (f - tail) * (i / n),
          p = globe.project(mix(q.a, q.b, g), 1 + q.lift * Math.sin(Math.PI * g));
        if (last?.vis && p.vis) {
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = `rgba(${(211 + (44 * i) / n) | 0},${(168 + (87 * i) / n) | 0},255,${0.15 + (0.85 * i) / n})`;
          ctx.stroke();
        }
        last = p;
      }
      if (f < 1 && last?.vis) {
        ctx.beginPath();
        ctx.arc(last.x, last.y, 2.3, 0, 7);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      if (f === 1 && !calm) {
        const e = Math.min(1, (now - q.t - q.d) / 700),
          p = globe.project(q.b);
        if (p.vis) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2 + e * 13, 0, 7);
          ctx.strokeStyle = `rgba(255,255,255,${1 - e})`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }
    }
    return !calm;
  }
  // Without pairs: one flash per machine reported in the last hour, in its country, at ten times the real pace.
  let blips: { p: V3; t: number }[] = [],
    nextBlip = 0;
  function flashes(now: number) {
    const l = S.cyber.origins.filter((o) => CAP[o.cc]),
      sum = l.reduce((a, o) => a + o.n, 0);
    if (!sum || calm) return false;
    nextBlip = Math.max(nextBlip, now - 1000);
    while (now > nextBlip) {
      const t = nextBlip;
      nextBlip -= Math.log(1 - Math.random()) * (36e4 / sum);
      let x = Math.random() * sum;
      const { cc } = l.find((o) => (x -= o.n) < 0) ?? l[0];
      blips.push({ p: vec(CAP[cc][0] + (Math.random() - 0.5) * 4, CAP[cc][1] + (Math.random() - 0.5) * 5), t });
    }
    blips = blips.filter((b) => now - b.t < 1100);
    for (const b of blips) {
      const p = globe.project(b.p),
        e = (now - b.t) / 1100;
      if (!p.vis) continue;
      const q = globe.project(b.p, 1 + 0.3 * Math.min(1, e * 3)),
        o = globe.project(b.p, 1 + 0.3 * Math.max(0, e * 1.5 - 0.5));
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.lineTo(q.x, q.y);
      ctx.strokeStyle = `rgba(255,214,255,${1 - e})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 + e * 17, 0, 7);
      ctx.strokeStyle = `rgba(224,123,255,${1 - e})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    return true;
  }
  function label(s: string, x: number, y: number) {
    ctx.font = `650 13px ${font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,7,12,.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(s, x, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(s, x, y);
  }

  // ───────── satellites ─────────
  let locate: typeof import('./sats').locate,
    passes: typeof import('./sats').passes,
    satAt = 0,
    orbitAt = 0;
  const satPos = new Map<number, { p: V3; alt: number; lat: number; lon: number; speed: number }>();
  let orbit: { p: V3; r: number }[] = [];
  function moveSats() {
    satPos.clear();
    for (const s of S.sats) {
      const l = locate(s, S.t);
      if (l) satPos.set(s.id, l);
    }
    const iss = S.sats.find((s) => s.id === 25544);
    if (iss && Math.abs(S.t - orbitAt) > 6e4) {
      orbitAt = S.t;
      orbit = [];
      for (let m = -2; m <= 92; m += 1) {
        const l = locate(iss, S.t + m * 6e4);
        if (l) orbit.push({ p: l.p, r: 1 + l.alt / 6371 });
      }
    }
  }

  // ───────── aircraft ─────────
  function where(p: Craft) {
    const d = ((p[4] * 1.852) / 3600 / 6371) * Math.min(900, (Date.now() - globe.planesAt) / 1000),
      a = vec(p[1], p[2]),
      b = heading(p[1], p[2], p[5]),
      v = a.map((x, i) => x + b[i] * d),
      n = Math.hypot(...v);
    return { lat: Math.asin(v[2] / n) / RAD, lon: Math.atan2(v[1], v[0]) / RAD };
  }
  function plane(x: number, y: number) {
    if (!on('flights') || !S.live) return null;
    let b: Craft | null = null,
      d = 11;
    for (const p of S.planes) {
      const w = where(p),
        q = globe.project(vec(w.lat, w.lon));
      if (!q.vis) continue;
      const e = Math.hypot(q.x - x, q.y - y);
      if (e < d) {
        d = e;
        b = p;
      }
    }
    return b;
  }
  async function pullFlights() {
    try {
      const j = await getJSON(live('flights', '/api/flights'), 40000);
      if (!Array.isArray(j?.planes) || Date.now() - j.at > OLD) return;
      S.planes = j.planes.filter((p: Craft) => Array.isArray(p) && [1, 2, 3, 4, 5].every((i) => Number.isFinite(p[i])));
      globe.setPlanes(
        S.planes.map((p) => [p[1], p[2], p[4], p[5], p[7]] as Plane),
        j.at,
      );
      if (S.sel?.k === 'plane') {
        const id = S.sel.p[0],
          n = S.planes.find((p) => p[0] === id);
        if (n) S.sel.p = n;
      }
    } catch {
      /* layer stays as it was */
    }
    list();
    touch();
  }

  // ───────── loop ─────────
  let last = 0,
    lastSun = 0,
    played = 0,
    lastDraw = 0,
    slowest = 0;
  // Close up, the part of the planet on screen is fetched again at full satellite resolution.
  const GIBS =
      'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&STYLES=&FORMAT=image/jpeg&SRS=EPSG:4326&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor',
    photoDay = new Date(Date.now() - 30 * 36e5).toISOString().slice(0, 10);
  let still = '',
    stillAt = 0,
    asked = '',
    ask: AbortController | null = null;
  function closeUp(now: number) {
    const v = globe.view,
      key = `${v.lat.toFixed(1)}|${wrap(v.lon).toFixed(1)}|${Math.log2(v.zoom).toFixed(1)}`;
    if (key !== still) {
      still = key;
      stillAt = now;
    }
    if (v.zoom < 1.5 || globe.mono > 0.5) {
      if (asked) {
        asked = '';
        ask?.abort();
        globe.dropDetail();
      }
      return;
    }
    if (key === asked || now - stillAt < 450 || !globe.ok) return;
    asked = key;
    ask?.abort();
    ask = new AbortController();
    const hy = Math.min(80, (Math.max(globe.h, 1) / 2 / globe.R / RAD) * 1.25),
      hx = Math.min(100, ((globe.w / 2 / globe.R / RAD) * 1.25) / Math.max(0.2, Math.cos(v.lat * RAD))),
      lon = wrap(v.lon),
      a = Math.max(-180, lon - hx),
      b = Math.min(180, lon + hx),
      c = Math.max(-90, v.lat - hy),
      d = Math.min(90, v.lat + hy),
      n = Math.min(1, (1900 / Math.max(b - a, d - c)) * 0.0044 * 1.2) || 1,
      px = (deg: number) => Math.max(256, Math.round(Math.min(2048, (deg / Math.max(b - a, d - c)) * 2048 * n)));
    globe
      .detail(
        `${GIBS}&TIME=${photoDay}&BBOX=${[a, c, b, d].map((x) => x.toFixed(3))}&WIDTH=${px(b - a)}&HEIGHT=${px(d - c)}`,
        [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2],
        ask.signal,
      )
      .then(touch)
      .catch(() => {});
  }
  function loop(now: number) {
    requestAnimationFrame(loop);
    const dt = Math.min(64, now - last);
    last = now;
    if (S.playing) {
      const n = S.t + (dt / 42000) * WEEK;
      if (n >= Date.now()) goLive();
      else {
        S.t = n;
        if (now - played > 120) {
          played = now;
          syncTime();
        }
      }
      touch();
    } else if (S.live) S.t = Date.now();
    if (!shown || document.hidden) return;
    if (!calm) globe.time += dt / 1000;
    if (opening) {
      openAt ||= now;
      const k = Math.min(1, Math.max(0, (now - openAt - 350) / 1500));
      globe.open = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      if (k === 1) opening = false;
      touch();
    }
    if (fly) {
      const k = Math.min(1, (now - fly.t) / fly.d),
        e = fly.d > 1000 ? (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) : 1 - (1 - k) ** 3,
        { a, b } = fly;
      globe.view = {
        lat: a.lat + (b.lat - a.lat) * e,
        lon: a.lon + (b.lon - a.lon) * e,
        zoom: a.zoom * (b.zoom / a.zoom) ** e * (fly.d > 1000 ? 1 - 0.16 * Math.sin(Math.PI * e) : 1),
      };
      if (k === 1) fly = null;
      touch();
    } else if (Math.abs(vx) + Math.abs(vy) > 0.004) {
      globe.view.lon += vx * dt;
      globe.view.lat = Math.max(-85, Math.min(85, globe.view.lat + vy * dt));
      const f = Math.exp(-dt / 260);
      vx *= f;
      vy *= f;
      touch();
    } else if (spin && !down) {
      globe.view.lon += dt * (topic === 'cyber' ? 0.004 : 0.0022);
      touch();
    }
    if (now - lastSun > (S.playing ? 0 : 5000)) {
      lastSun = now;
      const s = subsolar(S.t);
      globe.sun = vec(s.lat, s.lon);
      touch();
    }
    if (S.sats.length && on('sats') && now - satAt > (S.playing ? 60 : 1000)) {
      satAt = now;
      moveSats();
      touch();
    }
    if (touring && !fly) {
      globe.view.lon += dt * 0.0006;
      globe.view.zoom *= 1 + dt * 4e-6;
    }
    if (!dirty || now - lastDraw < (fly || down ? 0 : 30)) return;
    const gap = now - lastDraw;
    lastDraw = now;
    dirty = false;
    // Slow machines get a coarser picture rather than a jerky one.
    if (gap < 400 && (slowest += gap > 58 ? 1 : gap < 45 ? -1 : 0) > 25 && globe.cap > 0.8) {
      globe.cap = Math.max(0.8, Math.min(globe.cap, devicePixelRatio || 1) * 0.75);
      slowest = 0;
      layout();
    }
    slowest = Math.max(0, slowest);
    globe.planesOn = on('flights') && S.live;
    closeUp(now);
    globe.auroraOn = on('aurora') && S.live && !!S.aurora;
    const busy = globe.draw(),
      anim = overlay(now);
    if (busy || anim) dirty = true;
  }
  requestAnimationFrame(loop);

  // ───────── pointer, wheel, keys ─────────
  let down: { x: number; y: number; moved: boolean } | null = null,
    moveAt = 0;
  const pts = new Map<number, PointerEvent>();
  let pinch = 0;
  const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
    const r = ov.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const pick = (x: number, y: number) => {
    let b: Hit | null = null,
      d = Infinity;
    for (const h of hits) {
      const q = Math.hypot(h.x - x, h.y - y);
      if (q <= h.r + 4 && q - (h.sel.k === 'cc' || h.sel.k === 'sat' || h.sel.k === 'cam' ? 8 : 0) <= d) {
        d = q;
        b = h;
      }
    }
    return b;
  };
  ov.addEventListener('pointerdown', (e) => {
    ov.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, e);
    vx = vy = 0;
    fly = null;
    spin = false;
    patrol(false);
    const [x, y] = local(e);
    down = { x, y, moved: pts.size > 1 };
    pinch = 0;
  });
  ov.addEventListener('pointermove', (e) => {
    const [x, y] = local(e);
    if (!down) {
      const h = pick(x, y);
      ov.style.cursor = h ? 'pointer' : globe.unproject(x, y) ? 'grab' : 'default';
      return;
    }
    pts.set(e.pointerId, e);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()],
        d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) zoomBy(d / pinch);
      pinch = d;
      return;
    }
    const dx = x - down.x,
      dy = y - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 4) return;
    const k = 1 / (globe.R * RAD),
      dt = Math.max(8, e.timeStamp - moveAt);
    moveAt = e.timeStamp;
    ov.style.cursor = 'grabbing';
    const gx = (-dx * k) / Math.max(0.35, Math.cos(globe.view.lat * RAD)),
      gy = dy * k;
    globe.view.lon += gx;
    globe.view.lat = Math.max(-85, Math.min(85, globe.view.lat + gy));
    vx = calm ? 0 : gx / dt;
    vy = calm ? 0 : gy / dt;
    down = { x, y, moved: true };
    touch();
  });
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId);
    if (!down || pts.size) return;
    const tap = !down.moved && e.type === 'pointerup';
    if (e.timeStamp - moveAt > 60) vx = vy = 0;
    down = null;
    if (!tap) return;
    const [x, y] = local(e),
      h = pick(x, y);
    if (h) return select(h.sel);
    const f = plane(x, y);
    if (f) return select({ k: 'plane', p: f });
    const g = globe.unproject(x, y);
    if (g) select({ k: 'place', ...g });
  };
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', up);
  // At the widest view, scrolling down moves the page; any other wheel movement zooms.
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY > 0 && globe.view.zoom <= 1.001 && !e.ctrlKey) return;
      e.preventDefault();
      patrol(false);
      zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
    },
    { passive: false },
  );
  ov.addEventListener('dblclick', (e) => {
    const g = globe.unproject(...local(e));
    if (g) goto(g.lat, g.lon, Math.min(48, globe.view.zoom * 2));
  });
  ov.addEventListener('keydown', (e) => {
    const s = 8 / globe.view.zoom,
      v = globe.view,
      m: Record<string, () => void> = {
        ArrowLeft: () => (v.lon -= s),
        ArrowRight: () => (v.lon += s),
        ArrowUp: () => (v.lat = Math.min(85, v.lat + s)),
        ArrowDown: () => (v.lat = Math.max(-85, v.lat - s)),
        '+': () => zoomBy(1.4),
        '=': () => zoomBy(1.4),
        '-': () => zoomBy(1 / 1.4),
        Enter: () => select({ k: 'place', lat: v.lat, lon: wrap(v.lon) }),
      };
    if (m[e.key]) {
      e.preventDefault();
      spin = false;
      patrol(false);
      m[e.key]();
      touch();
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.sel) select(null);
  });

  // ───────── time ─────────
  function drawTimeline() {
    const w = tl.clientWidth,
      h = tl.clientHeight,
      end = Date.now(),
      x = (t: number) => ((t - end + WEEK) / WEEK) * w;
    if (!w) return;
    tctx.clearRect(0, 0, w, h);
    const base = h - 20;
    tctx.font = `500 12px ${font}`;
    tctx.textBaseline = 'alphabetic';
    tctx.textAlign = 'left';
    const d = new Date(end - WEEK);
    d.setHours(24, 0, 0, 0);
    for (let t = +d; t < end; d.setDate(d.getDate() + 1), t = +d) {
      tctx.fillStyle = ink(0.16);
      tctx.fillRect(x(t), 0, 1, h);
      if (w - x(t) > 46) {
        tctx.fillStyle = ink(0.62);
        tctx.fillText(
          W.time(t, w > 620 ? { weekday: 'short', day: 'numeric' } : { weekday: 'short' }),
          x(t) + 6,
          h - 4,
        );
      }
    }
    tctx.fillStyle = ink(0.4);
    tctx.fillRect(0, base, w, 1);
    for (const q of S.data.quakes) {
      const px = x(q.t),
        k = Math.max(0.06, (q.mag! - 2.2) / 5.6) ** 1.25 * base;
      if (px < 0) continue;
      tctx.fillStyle = q.t <= S.t ? (q.mag! >= 5 ? '#ff6f4a' : 'rgba(255,111,74,.6)') : ink(0.22);
      tctx.fillRect(px, base - k, q.mag! >= 5 ? 2 : 1.2, k);
    }
    const c = Math.min(w - 1.5, x(S.t));
    tctx.fillStyle = '#eaf1f7';
    tctx.fillRect(c - 1, 0, 2, h - 18);
    tctx.beginPath();
    tctx.moveTo(c - 6, 0);
    tctx.lineTo(c + 6, 0);
    tctx.lineTo(c, 7);
    tctx.fill();
  }
  const clock = $('.clock'),
    play = $<HTMLButtonElement>('.play'),
    nowB = $<HTMLButtonElement>('.nowb');
  function syncTime() {
    range.value = String(Math.round((S.t - Date.now() + WEEK) / 6e5));
    const s = W.time(S.t);
    clock.textContent = s;
    range.setAttribute('aria-valuetext', s);
    play.textContent = S.playing ? U.pause : U.replay;
    play.setAttribute('aria-pressed', String(S.playing));
    nowB.hidden = S.live;
    root.classList.toggle('past', !S.live);
    drawTimeline();
    if (!S.playing) list();
    touch();
  }
  function goLive() {
    S.live = true;
    S.playing = false;
    S.t = Date.now();
    syncTime();
  }
  range.addEventListener('input', () => {
    S.playing = false;
    const v = +range.value;
    if (v >= +range.max) return goLive();
    S.live = false;
    S.t = Date.now() - WEEK + v * 6e5;
    syncTime();
  });
  play.addEventListener('click', () => {
    if (S.playing) {
      S.playing = false;
      return syncTime();
    }
    if (S.live) S.t = Date.now() - WEEK;
    S.live = false;
    S.playing = true;
    patrol(false);
    syncTime();
  });
  nowB.addEventListener('click', goLive);

  // ───────── lists and cards ─────────
  const byCountry = (() => {
    let key = '',
      out: [string, News[]][] = [];
    return () => {
      const k = `${S.newsAt}|${Math.floor(S.t / 6e5)}`;
      if (k !== key) {
        key = k;
        const m = new Map<string, News[]>();
        for (const n of S.news) if (n.cc && n.t <= S.t) m.set(n.cc, [...(m.get(n.cc) ?? []), n]);
        out = [...m].sort((a, b) => b[1].length - a[1].length);
      }
      return out;
    };
  })();
  const hue = (e: Ev) => e.kind as Layer;
  const title = (e: Ev) =>
    e.kind === 'quake' ? W.cap(W.where(S.cities, e.lat, e.lon)) : e.title.replace(/\s*\d{6,}$/, '');
  function newsRow(n: News, place = true) {
    const a = el(
      'a',
      'row news',
      icon('news'),
      el('span', 'tt', n.title),
      el('span', 'mt', [place && n.cc ? W.country(n.cc) : '', n.src, W.ago(n.t, S.t)].filter(Boolean).join(' · ')),
    );
    a.href = n.url;
    a.target = '_blank';
    a.rel = 'noopener nofollow';
    return a;
  }
  function evRow(e: Ev) {
    const b = el(
      'button',
      `row ${e.kind}`,
      e.kind === 'quake' ? el('b', 'mg', W.mag(e.mag!)) : icon(hue(e)),
      el('span', 'tt', title(e)),
      el('span', 'mt', W.ago(at(e, S.t)?.t ?? e.t, S.t)),
    );
    b.type = 'button';
    b.addEventListener('click', () => select({ k: 'ev', e }));
    return b;
  }
  const claim = (v: Victim) =>
    fill(W.d.cyber.claim, {
      sector: (v.sector && W.d.cyber.sectors[v.sector as keyof typeof W.d.cyber.sectors]) || v.sector || W.d.cyber.org,
    });
  function victimRow(v: Victim) {
    const kids = [
      icon('cyber'),
      el('span', 'tt', claim(v)),
      el('span', 'mt', [v.cc && W.country(v.cc), v.group, W.ago(v.t, S.t)].filter(Boolean).join(' · ')),
    ];
    if (!v.cc || !Object.hasOwn(CAP, v.cc)) return el('div', 'row cyber', ...kids);
    const b = el('button', 'row cyber', ...kids);
    b.type = 'button';
    b.addEventListener('click', () => select({ k: 'cc', cc: v.cc! }));
    return b;
  }
  function bars(side: 'from' | 'to', max = 8) {
    const l = rank(S.cyber, side).slice(0, max),
      C = W.d.cyber,
      box = el('section', `bars ${side}`, el('h3', '', C[side === 'from' ? 'frm' : 'to']));
    if (!l.length) return null;
    for (const r of l) {
      const b = el(
        'button',
        'bar',
        el('span', '', W.country(r.cc)),
        el('b', '', `${W.n(r.share < 1 ? 1 : r.share)} %`),
        el('i'),
      );
      b.type = 'button';
      b.style.setProperty('--w', `${(r.share / l[0].share) * 100}%`);
      b.addEventListener('click', () => select({ k: 'cc', cc: r.cc }));
      box.append(b);
    }
    box.append(
      el(
        'p',
        'mt',
        S.cyber.pairs.length
          ? C.basisP
          : side === 'from'
            ? fill(C.basisS, { n: W.n(S.cyber.origins.reduce((a, o) => a + o.n, 0)) })
            : C.basisV,
      ),
    );
    return box;
  }
  const feed = $('.feed'),
    card = $('.card');
  /** Redrawn every half-minute: keyboard focus must stay on the same line. */
  function list() {
    const had = feed.contains(document.activeElement)
      ? document.activeElement!.querySelector('.tt, span')?.textContent
      : null;
    fillFeed();
    if (had)
      for (const r of feed.querySelectorAll<HTMLElement>('.row, .bar'))
        if (r.querySelector('.tt, span')?.textContent === had) {
          r.focus({ preventScroll: true });
          break;
        }
  }
  function fillFeed() {
    counts();
    if (embed) return;
    const t = S.t;
    const rows: { t: number; n: () => HTMLElement }[] = [];
    if (on('news')) for (const n of S.news) if (n.t <= t) rows.push({ t: n.t, n: () => newsRow(n) });
    if (on('quake'))
      for (const q of S.data.quakes)
        if (q.t <= t && (topic === 'quake' || q.mag! >= 4)) rows.push({ t: q.t, n: () => evRow(q) });
    for (const e of S.data.events)
      if (on(e.kind)) {
        const w = at(e, t);
        if (w) rows.push({ t: w.t, n: () => evRow(e) });
      }
    if (on('cyber'))
      for (const v of S.cyber.victims.slice(0, topic === 'cyber' ? 40 : 12))
        if (v.t <= t) rows.push({ t: v.t, n: () => victimRow(v) });
    rows.sort((a, b) => b.t - a.t);
    if (on('cyber') && S.layers.size === 1) {
      const top = [bars('from'), bars('to')].filter(Boolean) as Node[];
      if (top.length || rows.length)
        return feed.replaceChildren(
          ...top,
          el('p', 'hint', W.d.cyber.note),
          el('h3', '', W.d.cyber.rans),
          ...rows.map((r) => r.n()),
        );
    }
    const camRow = (c: Cam) => {
      const b = el(
        'button',
        'row cams',
        icon('cams'),
        el('span', 'tt', c.name),
        el('span', 'mt', [c.cc && W.country(c.cc), E[FORM[c.k]]].filter(Boolean).join(' · ')),
      );
      b.type = 'button';
      b.addEventListener('click', () => select({ k: 'cam', c }));
      return b;
    };
    if (on('cams') && S.layers.size === 1)
      return feed.replaceChildren(
        ...CAMS.map(camRow),
        ...(S.roads.length ? [el('p', 'hint', fill(E.roads, { n: W.n(S.roads.length) }))] : []),
      );
    if (on('flights') && S.layers.size === 1)
      return feed.replaceChildren(
        ...(S.planes.length
          ? [el('p', 'hint', fill(E.craft, { n: W.n(S.planes.length) }))]
          : [el('p', 'hint', U.empty)]),
        ...[...S.planes]
          .sort((a, b) => b[7] - a[7] || b[4] - a[4])
          .slice(0, 40)
          .map((p) => {
            const b = el(
              'button',
              `row flights${p[7] ? ' mil' : ''}`,
              icon('flights'),
              el('span', 'tt', p[0] || p[6] || '–'),
              el(
                'span',
                'mt',
                [
                  p[7] && E.mil,
                  p[6],
                  `${W.n(Math.round(p[3] * 0.03048) * 10)} m`,
                  `${W.n(Math.round(p[4] * 1.852))} km/h`,
                ]
                  .filter(Boolean)
                  .join(' · '),
              ),
            );
            b.type = 'button';
            b.addEventListener('click', () => select({ k: 'plane', p }));
            return b;
          }),
      );
    if (!rows.length && S.layers.has('sats') && S.layers.size === 1)
      return feed.replaceChildren(
        ...S.sats.slice(0, 12).map((s) => {
          const b = el('button', 'row sats', icon('sats'), el('span', 'tt', s.name));
          b.type = 'button';
          b.addEventListener('click', () => select({ k: 'sat', id: s.id }));
          return b;
        }),
      );
    if (!rows.length)
      return void (
        S.good &&
        feed.replaceChildren(
          el(
            'p',
            'hint',
            on('aurora') && S.layers.size === 1
              ? W.brief({ quakes: [], events: [], kp: S.data.kp }, [], t).join(' ') || U.empty
              : U.empty,
          ),
        )
      );
    feed.replaceChildren(...rows.slice(0, 60).map((r) => r.n()));
  }
  function counts() {
    const n: Partial<Record<Layer, number>> = {
      news: S.news.filter((x) => x.t <= S.t).length,
      cyber: S.cyber.origins.reduce((a, o) => a + o.n, 0) || S.cyber.victims.length,
      quake: S.data.quakes.filter((q) => q.t <= S.t).length,
      sats: S.sats.length,
      cams: CAMS.length + S.roads.length,
      flights: S.planes.length,
    };
    for (const k of ['fire', 'storm', 'volcano'] as const)
      n[k] = S.data.events.filter((e) => e.kind === k && at(e, S.t)).length;
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-layer]')) {
      const l = b.dataset.layer as Layer;
      b.setAttribute('aria-pressed', String(on(l)));
      b.querySelector('i')!.textContent =
        l === 'aurora'
          ? S.data.kp.length
            ? `Kp ${W.mag(S.data.kp.at(-1)!.v)}`
            : ''
          : n[l]
            ? W.n(n[l]!)
            : S.good && l !== 'sats' && l !== 'flights'
              ? '0'
              : '';
    }
  }
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-layer]'))
    b.addEventListener('click', () => {
      const l = b.dataset.layer as Layer;
      on(l) ? S.layers.delete(l) : S.layers.add(l);
      if (l === 'aurora' && on(l)) loadAurora();
      if (l === 'sats' && on(l)) loadSatellites();
      if (l === 'flights' && on(l) && !S.planes.length) pullFlights();
      list();
      touch();
    });

  const fact = (k: string, v: string | Node) => [el('dt', '', k), el('dd', '', v)];
  let ticket = 0;
  function select(s: Sel | null, move = true) {
    if (s?.k === 'cc' && !Object.hasOwn(CAP, s.cc)) return; // a territory the map does not know
    if (s) patrol(false);
    S.sel = s;
    aim = null;
    touch();
    const id = ++ticket;
    if (s?.k === 'cam') {
      if (move && !isNaN(s.c.lat)) goto(s.c.lat, s.c.lon, s.c.tag.includes('-') || s.c.k === 'L' ? 9 : 2.4);
      card.hidden = true;
      feed.hidden = false;
      tune(s.c, true);
      if (!mon?.offsetWidth || innerWidth < 900) enlarge(s.c);
      try {
        history.replaceState(null, '', `#v=${encodeURIComponent(uid(s.c))}`);
      } catch {
        /* sandboxed */
      }
      return;
    }
    if (!s) {
      card.hidden = true;
      card.replaceChildren();
      feed.hidden = false;
      try {
        history.replaceState(null, '', location.pathname);
      } catch {
        /* sandboxed */
      }
      return;
    }
    const x = el('button', 'x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', U.close);
    x.addEventListener('click', () => {
      select(null);
      ov.focus({ preventScroll: true });
    });
    const head = (l: Layer | null, h: string, big?: string) =>
      el('header', l ?? 'place', x, big ? el('p', 'big-n', big) : l && icon(l), el('h2', '', h));
    const link = (href: string, s: string) => {
      const a = el('a', 'go', s);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener nofollow';
      return a;
    };
    const out: Node[] = [];
    let hash = '';
    if (s.k === 'ev') {
      const e = s.e,
        w = at(e, S.t) ?? e,
        dl = el('dl');
      hash = `e=${encodeURIComponent(e.id)}`;
      if (move) goto(w.lat, w.lon);
      if (e.kind === 'quake') {
        out.push(head('quake', title(e), W.mag(e.mag!)));
        dl.append(...fact(W.d.when, W.time(e.t)));
        if (e.depth != null) dl.append(...fact(U.depth, `${W.n(e.depth)} km`));
        if (e.tsunami) out.push(el('p', 'warn', U.tsunami));
      } else {
        out.push(head(hue(e), title(e)));
        dl.append(...fact(U.started, W.time(w.t)), ...fact(W.d.where, W.cap(W.where(S.cities, w.lat, w.lon))));
        if (e.size)
          dl.append(
            ...fact(e.kind === 'storm' ? U.wind : U.area, `${W.n(e.size)} ${e.unit === 'kts' ? 'kt' : (e.unit ?? '')}`),
          );
      }
      out.push(dl);
      if (web(e.url)) out.push(link(e.url, U.details));
      const c = nearestCC(w.lat, w.lon),
        rel = byCountry().find(([k]) => k === c)?.[1];
      if (rel)
        out.push(
          el('h3', '', fill(U.headlines, { place: W.country(c!) })),
          ...rel.slice(0, 4).map((n) => newsRow(n, false)),
        );
    } else if (s.k === 'cc') {
      hash = `c=${s.cc}`;
      const c = CAP[s.cc];
      if (move) goto(c[0], c[1], Math.max(1.7, globe.view.zoom));
      const l = byCountry().find(([k]) => k === s.cc)?.[1] ?? [];
      out.push(
        head(null, W.country(s.cc)),
        ...(l.length ? l.map((n) => newsRow(n, false)) : on('cyber') ? [] : [el('p', 'hint', U.empty)]),
      );
      if (on('cyber')) out.push(...hacks(s.cc));
      const more = el('button', 'go', `${U.weather} · ${c[2]}`);
      more.type = 'button';
      more.addEventListener('click', () => select({ k: 'place', lat: c[0], lon: c[1], name: c[2] }));
      out.push(more);
    } else if (s.k === 'plane') {
      const p = s.p,
        w = where(p),
        dl = el('dl');
      if (move) goto(w.lat, w.lon, Math.max(3, globe.view.zoom));
      out.push(head('flights', p[0] || p[6] || '–'));
      if (p[7]) out.push(el('p', 'warn', W.cap(E.mil)));
      dl.append(
        ...(p[6] ? fact(W.d.ui.flights, p[6]) : []),
        ...fact(U.altitude, `${W.n(Math.round(p[3] * 0.03048) * 10)} m`),
        ...fact(U.speed, `${W.n(Math.round(p[4] * 1.852))} km/h`),
        ...fact(W.d.where, W.cap(W.where(S.cities, w.lat, w.lon))),
      );
      out.push(dl);
    } else if (s.k === 'sat') {
      const sat = S.sats.find((q) => q.id === s.id),
        l = satPos.get(s.id);
      if (!sat || !l) return;
      hash = `s=${s.id}`;
      if (move) goto(l.lat, l.lon, 1.3);
      const dl = el('dl');
      dl.append(
        ...fact(W.d.where, W.cap(W.where(S.cities, l.lat, l.lon))),
        ...fact(U.altitude, `${W.n(l.alt)} km`),
        ...fact(U.speed, `${W.n(Math.round(l.speed / 10) * 10)} km/h`),
      );
      out.push(head('sats', s.id === 25544 ? W.d.iss.name : sat.name), dl, el('p', 'hint', W.d.iss.short));
    } else {
      const { lat, lon } = s,
        dl = el('dl');
      hash = `at=${lat.toFixed(2)},${lon.toFixed(2)}`;
      if (move && s.name) goto(lat, lon);
      const sh = solarHour(S.t, lon),
        hm = `${String(Math.floor(sh)).padStart(2, '0')}:${String(Math.floor((sh % 1) * 60)).padStart(2, '0')}`;
      out.push(head(null, s.name ?? W.cap(W.where(S.cities, lat, lon))), dl);
      const we = el('dd', '', '…'),
        lt = el('dd', '', '…');
      dl.append(el('dt', '', U.weather), we, el('dt', '', U.local), lt, ...fact(U.solar, hm));
      if (S.aurora) {
        const g = S.aurora[(Math.round(lat) + 90) * 360 + ((Math.round(lon) + 360) % 360)] / 2.55;
        dl.append(...fact(U.auroraHere, `${W.n(g)} %`));
      }
      const near = [...S.data.quakes, ...S.data.events]
        .filter((e) => at(e, S.t))
        .map((e) => ({ e, d: km(lat, lon, at(e, S.t)!.lat, at(e, S.t)!.lon) }))
        .filter((q) => q.d < 500)
        .sort((a, b) => (b.e.mag ?? 5) - (a.e.mag ?? 5))
        .slice(0, 5);
      out.push(el('h3', '', U.nearby), ...(near.length ? near.map((q) => evRow(q.e)) : [el('p', 'hint', U.nothing)]));
      const iss = S.sats.find((q) => q.id === 25544);
      if (iss) {
        const box = el('div');
        out.push(el('h3', '', U.passes), box);
        setTimeout(() => {
          if (id !== ticket) return;
          const p = passes(iss, lat, lon, Date.now());
          tz.then((zone) =>
            box.replaceChildren(
              ...(p.length
                ? p.map((q) =>
                    el(
                      'p',
                      'pass',
                      el(
                        'b',
                        '',
                        W.time(q.start, {
                          weekday: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: zone,
                        }),
                      ),
                      ` ${fill(U.elev, { n: W.n(q.elev) })}`,
                    ),
                  )
                : [el('p', 'hint', U.noPass)]),
            ),
          );
        }, 30);
      }
      const tz: Promise<string | undefined> = getJSON(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`,
      )
        .then((j) => {
          const c = j.current,
            k = c.weather_code,
            i = k < 2 ? 0 : k < 4 ? 1 : k < 50 ? 2 : k < 70 ? 3 : k < 80 || k === 85 || k === 86 ? 4 : k < 90 ? 5 : 6;
          we.textContent = `${W.n(c.temperature_2m)} °C, ${U.sky[i]}, ${W.n(c.wind_speed_10m)} km/h`;
          lt.textContent = W.time(Date.now(), {
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: j.timezone,
          });
          return j.timezone as string;
        })
        .catch(() => {
          we.textContent = lt.textContent = '–';
          return undefined;
        });
    }
    card.replaceChildren(...out);
    card.hidden = false;
    feed.hidden = true;
    panel.scrollTop = 0;
    try {
      history.replaceState(null, '', `#${hash}`);
    } catch {
      /* sandboxed */
    }
    if (innerWidth < 900 && move) card.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }
  function hacks(cc: string): Node[] {
    const C = W.d.cyber,
      share = (side: 'from' | 'to') => rank(S.cyber, side).find((r) => r.cc === cc)?.share,
      f = share('from'),
      g = share('to'),
      v = S.cyber.victims.filter((q) => q.cc === cc),
      dl = el('dl');
    if (f == null && g == null) return [];
    const pc = (n: number) => (n < 1 ? '< 1 %' : `${W.n(n)} %`);
    if (f != null) dl.append(...fact(C.frm, pc(f)));
    if (g != null) dl.append(...fact(C.to, pc(g)));
    const link = (side: 'from' | 'to') => {
      const o = side === 'from' ? 'to' : 'from',
        l = S.cyber.pairs.filter((p) => p[side] === cc && p.from !== p.to).slice(0, 4);
      return l.length ? fact(side === 'from' ? '→' : '←', l.map((p) => W.country(p[o])).join(', ')) : [];
    };
    dl.append(...link('from'), ...link('to'));
    return [el('h3', '', U.cyber), dl, el('p', 'hint', C.note), ...v.slice(0, 6).map(victimRow)];
  }
  const nearestCC = (lat: number, lon: number) => {
    let b = null as string | null,
      d = 900;
    for (const c of S.cities) {
      if (Math.abs(c[2] - lat) > 9) continue;
      const q = km(lat, lon, c[2], c[3]);
      if (q < d) {
        d = q;
        b = c[1];
      }
    }
    return b;
  };
  let satAsked = false;
  function fromHash() {
    const m = location.hash.slice(0, 200).match(/^#(e|c|at|s|v)=(.+)$/);
    if (!m || S.sel) return;
    if (m[1] === 'v') {
      const c = byId(unescape(m[2]));
      if (c) select({ k: 'cam', c });
    } else if (m[1] === 's') {
      if (satPos.has(+m[2])) select({ k: 'sat', id: +m[2] });
      else if (!satAsked) {
        satAsked = true;
        loadSatellites().then(fromHash);
      }
    } else if (m[1] === 'e') {
      const id = unescape(m[2]),
        e = [...S.data.quakes, ...S.data.events].find((q) => q.id === id);
      if (e) select({ k: 'ev', e });
    } else if (m[1] === 'c' && Object.hasOwn(CAP, m[2])) {
      if (S.news.length || S.cyber.at) select({ k: 'cc', cc: m[2] });
    } else if (m[1] === 'at') {
      const [a, b] = m[2].split(',').map(Number);
      if (Math.abs(a) <= 90 && Math.abs(b) <= 180 && S.cities.length && (S.data.quakes.length || S.bad.has('quakes'))) {
        goto(a, b);
        select({ k: 'place', lat: a, lon: b }, false);
      }
    }
  }

  // ───────── screens ─────────
  const byId = (id: string) =>
    [...CAMS, ...TV, ...SPACE].find((c) => uid(c) === id) ?? S.roads.find((c) => uid(c) === id) ?? null;
  const caption = (box: Element | null, c: Cam) => {
    if (!box) return;
    box.querySelector('b')!.textContent = c.name;
    const s = box.querySelector('small')!;
    s.textContent = [c.cc && W.country(c.cc), E[FORM[c.k]]].filter(Boolean).join(' · ');
    box.classList.toggle('rec', FORM[c.k] === 'live');
  };
  const idle = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData || calm;
  const tuned = {
    cam: null as Cam | null,
    tab: 'cam' as 'cam' | 'tv',
    i: { cam: -1, tv: -1 },
    p: null as Player | null,
  };
  const tvs = [...TV.filter((c) => c.tag === lang), ...TV.filter((c) => c.tag !== lang)],
    reel = (t: 'cam' | 'tv') => (t === 'tv' ? tvs : [...CAMS, SPACE[2]]);
  function tune(c: Cam, byHand = false) {
    tuned.cam = c;
    tuned.tab = c.k === 'tv' ? 'tv' : 'cam';
    const k = reel(tuned.tab).indexOf(c);
    if (k >= 0) tuned.i[tuned.tab] = k;
    if (!mon) return;
    caption(mon, c);
    for (const b of mon.querySelectorAll<HTMLElement>('.tab'))
      b.setAttribute('aria-pressed', String(b.dataset.tab === tuned.tab));
    tuned.p?.stop();
    tuned.p = null;
    if (!mon.offsetWidth || (innerWidth < 900 && !byHand)) return;
    let tries = 0;
    tuned.p = roll(mon.querySelector('.screen')!, c, {
      title: c.name,
      calm: idle && !byHand,
      fail: () => {
        if (tuned.cam !== c || tries++) return;
        mon.querySelector('small')!.textContent = E.off;
        setTimeout(() => {
          if (tuned.cam === c) step(1);
        }, 1600);
      },
    });
    touch();
  }
  const step = (by: number) => {
    const l = reel(tuned.tab);
    tune(l[(tuned.i[tuned.tab] + by + l.length) % l.length], true);
    if (!touring && tuned.cam && !isNaN(tuned.cam.lat)) {
      S.sel = { k: 'cam', c: tuned.cam };
      goto(tuned.cam.lat, tuned.cam.lon, Math.min(2, Math.max(1.35, globe.view.zoom)));
    }
  };
  mon?.querySelectorAll<HTMLElement>('.tab').forEach((b) =>
    b.addEventListener('click', () => {
      patrol(false);
      tuned.tab = b.dataset.tab as 'cam' | 'tv';
      tuned.i[tuned.tab]--;
      step(1);
    }),
  );
  mon?.querySelectorAll<HTMLElement>('.step').forEach((b) =>
    b.addEventListener('click', () => {
      patrol(false);
      step(+b.dataset.by!);
    }),
  );

  // Full-size player
  const big = root.querySelector<HTMLDialogElement>('.big');
  let bigP: Player | null = null,
    bigCam: Cam | null = null;
  function enlarge(c: Cam) {
    if (!big) return;
    bigCam = c;
    caption(big, c);
    big.querySelector<HTMLElement>('.find-it')!.hidden = isNaN(c.lat);
    if (!big.open) big.showModal();
    tuned.p?.pause(true);
    bigP?.stop();
    big.dataset.k = c.k;
    bigP = roll(big.querySelector('.screen')!, c, {
      title: c.name,
      big: true,
      fail: () => {
        big.querySelector('small')!.textContent = E.off.split(/(?<=[.。])\s?/)[0];
      },
    });
  }
  big?.addEventListener('close', () => {
    bigP?.stop();
    bigP = null;
    tuned.p?.pause(false);
  });
  big?.addEventListener('click', (e) => {
    if (e.target === big) big.close();
  });
  big?.querySelector('.shut')!.addEventListener('click', () => big.close());
  big?.querySelector('.find-it')!.addEventListener('click', () => {
    const c = bigCam!;
    big.close();
    root.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    patrol(false);
    S.sel = { k: 'cam', c };
    goto(c.lat, c.lon, c.k === 'L' || c.k === 'C' || c.k === 'F' ? 9 : 2.4);
    tune(c, true);
  });

  // Strip under the globe: five small screens, one of which changes every few seconds.
  const slotCam: (Cam | null)[] = slots.map(() => null),
    slotP: (Player | null)[] = slots.map(() => null),
    MIX: Cam['k'][] = ['L', 'C', 'G', 'F', 'L'],
    spare = ['1701', '4703', '2706', '4798', '4799'].map((ref, i): Cam => ({
      k: 'S',
      ref,
      name: ['Singapore, CTE', 'Tuas Second Link', 'Woodlands', 'Sentosa Gateway', 'Sentosa'][i],
      cc: 'SG',
      lat: [1.324, 1.3487, 1.4457, 1.2601, 1.265][i],
      lon: [103.858, 103.635, 103.7685, 103.8236, 103.8235][i],
      tag: 's',
    }));
  let turn = 0,
    stripOn = true;
  function fillSlot(i: number, tries = 0) {
    const k = MIX[i],
      pool =
        k === 'G'
          ? SPACE.filter((c) => c.k === 'G' && c !== slotCam[i])
          : k === 'F' && Math.random() < 0.5
            ? spare
            : ((l) => (l.length && tries < 3 ? l : S.roads.filter((c) => c.k === (k === 'L' ? 'F' : 'L'))))(
                S.roads.filter((c) => c.k === k),
              ),
      seen = pool.filter((c) => globe.project(vec(c.lat, c.lon)).z > 0.1),
      from = seen.length ? seen : pool,
      c = from[Math.floor(Math.random() * from.length)];
    if (!c || !slots[i].offsetWidth) return;
    slotP[i]?.stop();
    slotCam[i] = c;
    caption(slots[i], c);
    slotP[i] = roll(slots[i].querySelector('.screen')!, c, {
      title: c.name,
      calm,
      fail: () => {
        if (tries < 6 && slotCam[i] === c) fillSlot(i, tries + 1);
      },
    });
    touch();
  }
  slots.forEach((b, i) =>
    b.addEventListener('click', () => {
      if (slotCam[i]) {
        patrol(false);
        enlarge(slotCam[i]!);
      }
    }),
  );
  let booted = false;
  function screens() {
    if (embed || booted) return;
    booted = true;
    watchWall();
    const go = () => {
      if (!idle) slots.forEach((_, i) => setTimeout(() => fillSlot(i), i * 350));
      tune(reel('cam')[0]);
      if (!calm && !location.hash && !topic) patrol(true);
    };
    'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1800 }) : setTimeout(go, 700);
    if (!calm)
      setInterval(() => {
        if (!document.hidden && stripOn && !idle) fillSlot((turn += 2) % slots.length);
      }, 7000);
    const strip = root.querySelector('.strip');
    if (strip)
      new IntersectionObserver(([e]) => {
        stripOn = e.isIntersecting;
        slotP.forEach((p) => p?.pause(!stripOn));
        tuned.p?.pause(!stripOn && innerWidth >= 900);
      }).observe(strip);
  }

  // Patrol: the eye goes round the world on its own, from a camera to an earthquake, a headline, a storm, an attack.
  const lock = root.querySelector<HTMLElement>('.lock'),
    tourB = root.querySelector<HTMLButtonElement>('.tour');
  let touring = false,
    beat = 0,
    n = 0;
  type Stop = { lat: number; lon: number; a: string; b: string; c?: Cam };
  const pickOne = <T>(l: T[]) => (l.length ? l[Math.floor(Math.random() * l.length)] : null);
  function next(): Stop | null {
    const t = S.t,
      kind = n++ % 6;
    if (kind === 0 || kind === 3) {
      const l = CAMS,
        c = l[(tuned.i.cam + (n > 1 ? 1 : 0)) % l.length] ?? l[0];
      return { lat: c.lat, lon: c.lon, a: c.name, b: `${U.cams} · ${E[FORM[c.k]]}`, c };
    }
    if (kind === 1) {
      const q = [...S.data.quakes].filter((e) => e.t > t - DAY * 2).sort((a, b) => b.mag! - a.mag!)[
        Math.floor(n / 6) % 4
      ];
      return q ? { lat: q.lat, lon: q.lon, a: `M ${W.mag(q.mag!)}`, b: W.cap(W.where(S.cities, q.lat, q.lon)) } : null;
    }
    if (kind === 2) {
      const l = byCountry().slice(0, 14),
        r = l[Math.floor(n / 6) % Math.max(1, l.length)],
        c = r && CAP[r[0]];
      return c ? { lat: c[0], lon: c[1], a: W.country(r[0]), b: r[1][0].title } : null;
    }
    if (kind === 4) {
      const e = pickOne(
          S.data.events.filter((q) => q.kind === (['storm', 'volcano', 'fire'] as const)[Math.floor(n / 6) % 3]),
        ),
        w = e && at(e, t);
      return w ? { lat: w.lat, lon: w.lon, a: title(e), b: U[e.kind as Layer] } : null;
    }
    const o = rank(S.cyber, 'from').slice(0, 8)[Math.floor(n / 6) % 8],
      c = o && CAP[o.cc];
    return c
      ? { lat: c[0], lon: c[1], a: W.country(o.cc), b: `${W.d.cyber.frm} · ${W.n(Math.max(1, o.share))} %` }
      : null;
  }
  function advance() {
    if (!touring || document.hidden || !shown) return;
    let s: Stop | null = null;
    for (let i = 0; i < 6 && !s; i++) s = next();
    if (!s) return;
    aim = s;
    if (lock) {
      lock.hidden = false;
      lock.querySelector('b')!.textContent = s.a;
      lock.querySelector('span')!.textContent = s.b;
      lock.classList.remove('in');
      void lock.offsetWidth;
      lock.classList.add('in');
    }
    if (s.c && s.c !== tuned.cam) tune(s.c);
    goto(Math.max(-52, Math.min(58, s.lat * 0.82)), s.lon, 1.18, true);
  }
  function patrol(go: boolean) {
    if (go === touring) return;
    touring = go;
    clearInterval(beat);
    if (tourB) {
      tourB.textContent = go ? E.tourStop : E.tour;
      tourB.setAttribute('aria-pressed', String(go));
    }
    if (go) {
      select(null);
      touring = true;
      goLive();
      advance();
      beat = window.setInterval(advance, 9500);
    } else {
      aim = null;
      if (lock) lock.hidden = true;
      touch();
    }
  }
  tourB?.addEventListener('click', () => {
    const g = !touring;
    patrol(g);
    if (!g) spin = !calm;
  });

  // Headline belt
  let beltKey = '';
  const tick = root.querySelector<HTMLElement>('.tick');
  function belt() {
    if (!tick) return;
    const l: [Layer, string][] = [
        ...S.news.slice(0, 16).map((x): [Layer, string] => ['news', x.title]),
        ...S.data.quakes
          .filter((q) => q.mag! >= 5)
          .slice(0, 5)
          .map((q): [Layer, string] => ['quake', `M ${W.mag(q.mag!)}, ${W.where(S.cities, q.lat, q.lon)}`]),
        ...S.cyber.victims
          .slice(0, 5)
          .map((v): [Layer, string] => ['cyber', [v.cc && W.country(v.cc), claim(v)].filter(Boolean).join(', ')]),
      ],
      key = l.map((x) => x[1]).join();
    if (!l.length || key === beltKey || !S.cities.length) return;
    beltKey = key;
    const mixed = l
        .map((x, i) => ({ x, o: x[0] === 'news' ? i / 16 : ((i * 7) % 10) / 10 + 0.03 }))
        .sort((a, b) => a.o - b.o)
        .map((q) => q.x),
      run = () => el('p', '', ...mixed.map(([k, s]) => el('span', k, icon(k), s))),
      box = tick.querySelector<HTMLElement>('.belt')!;
    box.replaceChildren(run(), run());
    box.style.setProperty('--dur', `${Math.max(60, key.length / 9)}s`);
  }
  tick?.querySelector('.hush')!.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement,
      p = tick.classList.toggle('held');
    b.setAttribute('aria-pressed', String(p));
  });

  // Video wall further down the page
  let watchWall = () => {};
  const wall = document.querySelector<HTMLElement>('.wall');
  if (wall) {
    const light = (b: HTMLElement, c: Cam, n = 0) => {
      live.get(b)?.stop();
      live.set(
        b,
        roll(b.querySelector('.screen')!, c, {
          title: c.name,
          calm,
          fail: () => {
            const l = S.roads.filter((q) => q.k === c.k),
              d = l[Math.floor(Math.random() * l.length)];
            if (!d || n > 4) return void b.closest('li')?.remove();
            b.dataset.cam = uid(d);
            caption(b, d);
            b.setAttribute('aria-label', `${E.watch}: ${d.name}`);
            light(b, d, n + 1);
          },
        }),
      );
    };
    const live = new Map<Element, Player>(),
      io = new IntersectionObserver(
        (es) => {
          for (const e of es) {
            const b = e.target as HTMLElement,
              c = byId(b.dataset.cam!);
            if (!c) continue;
            if (e.isIntersecting && !live.has(b)) {
              if (live.size < 10 && !idle) light(b, c);
            } else if (!e.isIntersecting) {
              live.get(b)?.stop();
              live.delete(b);
            }
          }
        },
        { rootMargin: '80px' },
      );
    wall.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-cam]'),
        g = (e.target as Element).closest<HTMLElement>('.pick [data-g]');
      if (b) {
        const c = byId(b.dataset.cam!);
        if (c) enlarge(c);
      }
      if (g) {
        for (const q of wall.querySelectorAll('.pick [data-g]')) q.setAttribute('aria-pressed', String(q === g));
        for (const li of wall.querySelectorAll<HTMLElement>('li'))
          li.hidden = g.dataset.g !== 'all' && li.dataset.g !== g.dataset.g;
      }
    });
    for (const im of wall.querySelectorAll<HTMLImageElement>('img[data-yt]')) {
      const miss = () => {
        if (im.src.includes('_live')) im.src = `https://i.ytimg.com/vi/${im.dataset.yt}/hqdefault.jpg`;
        else im.remove();
      };
      im.addEventListener('error', miss);
      if (im.complete && !im.naturalWidth && im.src) miss();
    }
    watchWall = () => {
      for (const b of wall.querySelectorAll('[data-k="L"],[data-k="C"],[data-k="G"],[data-k="sun"]')) io.observe(b);
    };
  }

  // ───────── search ─────────
  if (!embed) {
    const q = $<HTMLInputElement>('#q'),
      box = $('.found'),
      norm = (s: string) =>
        s
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
    let res: { n: string; s: string; go: () => void }[] = [],
      cur = 0;
    const lands = Object.keys(CAP).map((cc) => ({ cc, n: W.country(cc) }));
    const paint = () => {
      box.replaceChildren(
        ...res.map((r, i) => {
          const o = el('div', 'opt', r.n, el('small', '', r.s));
          o.id = `o${i}`;
          o.setAttribute('role', 'option');
          o.setAttribute('aria-selected', String(i === cur));
          o.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            take(i);
          });
          return o;
        }),
      );
      box.hidden = !res.length;
      q.setAttribute('aria-expanded', String(!!res.length));
      res.length ? q.setAttribute('aria-activedescendant', `o${cur}`) : q.removeAttribute('aria-activedescendant');
    };
    const take = (i: number) => {
      const r = res[i];
      if (!r) return;
      q.value = r.n;
      res = [];
      paint();
      q.blur();
      r.go();
    };
    q.addEventListener('input', () => {
      const s = norm(q.value.trim());
      cur = 0;
      res = [];
      if (s) {
        for (const l of lands)
          if (norm(l.n).startsWith(s) && res.length < 3)
            res.push({ n: l.n, s: CAP[l.cc][2], go: () => select({ k: 'cc', cc: l.cc }) });
        for (const c of S.cities) {
          if (res.length > 6) break;
          if (norm(c[0]).startsWith(s))
            res.push({
              n: c[0],
              s: W.country(c[1]),
              go: () => select({ k: 'place', lat: c[2], lon: c[3], name: c[0] }),
            });
        }
      }
      paint();
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        cur = (cur + (e.key === 'ArrowDown' ? 1 : res.length - 1)) % Math.max(1, res.length);
        paint();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        take(cur);
      } else if (e.key === 'Escape') {
        res = [];
        paint();
      }
    });
    q.addEventListener('blur', () => {
      res = [];
      paint();
    });
    const say = $('.say');
    let sayT = 0;
    const toast = (s: string) => {
      say.textContent = s;
      clearTimeout(sayT);
      sayT = window.setTimeout(() => {
        say.textContent = '';
      }, 4000);
    };
    // Rounded to about 10 km at once: the place goes into the shareable address and to the weather service.
    $('.near').addEventListener('click', () =>
      navigator.geolocation
        ? navigator.geolocation.getCurrentPosition(
            ({ coords: c }) => {
              const lat = Math.round(c.latitude * 10) / 10,
                lon = Math.round(c.longitude * 10) / 10;
              goto(lat, lon, 3);
              select({ k: 'place', lat, lon }, false);
            },
            () => toast(U.geo),
            { timeout: 12000, maximumAge: 6e5 },
          )
        : toast(U.geo),
    );
    $('.share').addEventListener('click', () =>
      navigator.clipboard?.writeText(location.href).then(
        () => toast(U.copied),
        () => toast(location.href),
      ),
    );
    const talk = $<HTMLButtonElement>('.listen');
    if ('speechSynthesis' in window)
      talk.addEventListener('click', () => {
        if (speechSynthesis.speaking) {
          speechSynthesis.cancel();
          return;
        }
        const u = new SpeechSynthesisUtterance(briefing().join(' '));
        u.lang = W.loc.split('-u-')[0];
        u.onend = u.onerror = () => {
          talk.textContent = U.listen;
        };
        talk.textContent = U.stop;
        speechSynthesis.speak(u);
      });
    else talk.hidden = true;
    const al = $<HTMLButtonElement>('.alert');
    const mark = () => {
      al.setAttribute('aria-pressed', String(armed));
      al.textContent = armed ? U.alertsOn : U.alerts;
    };
    if (!('Notification' in window)) al.hidden = true;
    else {
      try {
        armed = localStorage.getItem('tl-alert') === '1' && Notification.permission === 'granted';
      } catch {
        /* storage unavailable */
      }
      mark();
      al.addEventListener('click', async () => {
        if (armed) armed = false;
        else if ((await Notification.requestPermission()) === 'granted') armed = true;
        else return toast(U.alertsNo);
        try {
          localStorage.setItem('tl-alert', armed ? '1' : '0');
        } catch {
          /* storage unavailable */
        }
        mark();
      });
    }
  }
  $('.zi').addEventListener('click', () => {
    patrol(false);
    zoomBy(1.6);
  });
  $('.zo').addEventListener('click', () => {
    patrol(false);
    zoomBy(1 / 1.6);
  });
  const vw = $<HTMLButtonElement>('.vw'),
    dress = () => {
      vw.textContent = globe.mono ? E.sat : E.tac;
    };
  dress();
  vw.removeAttribute('aria-pressed');
  vw.addEventListener('click', () => {
    globe.mono = globe.mono ? 0 : 1;
    dress();
    touch();
  });

  // ───────── data ─────────
  const briefing = () => W.brief(S.data, S.cities, S.t, S.news[0]?.title, topic);
  const status = $('.status'),
    stale = $('.stale');
  function refresh() {
    if (!embed && S.live) {
      const b = briefing();
      if (b.length)
        $('.brief').replaceChildren(topic ? W.d.short[topic] + ' ' : '', ...b.map((s) => el('span', '', s + ' ')));
    }
    if (S.good)
      status.textContent = fill(U.updated, {
        time: W.time(S.good, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });
    const main = topic === 'news' ? ['news'] : topic === 'quake' ? ['quakes'] : ['quakes', 'events', 'news'],
      down = main.every((k) => S.bad.has(k)) && S.data.at;
    root.classList.toggle('off', !!down);
    stale.hidden = !down;
    if (down) stale.textContent = fill(U.stale, { time: W.time((topic === 'news' && S.newsAt) || S.data.at!) });
    list();
    drawTimeline();
    touch();
    fromHash();
    belt();
  }
  async function pull(k: 'quakes' | 'events' | 'kp') {
    try {
      const j = await getJSON(URLS[k]);
      if (k === 'quakes') {
        const q = parseQuakes(j);
        if (S.seen.size && armed)
          for (const e of q)
            if (e.mag! >= 6 && !S.seen.has(e.id) && e.t > Date.now() - 36e5)
              new Notification(`M ${W.mag(e.mag!)}`, {
                body: W.cap(W.where(S.cities, e.lat, e.lon)),
                tag: e.id,
                icon: '/icon-192.png',
              });
        q.forEach((e) => S.seen.add(e.id));
        S.data.quakes = q;
      } else if (k === 'events') S.data.events = parseEonet(j);
      else S.data.kp = parseKp(j).slice(-1);
      S.good = Date.now();
      S.bad.delete(k);
    } catch {
      S.bad.add(k);
    }
    refresh();
  }
  async function pullNews() {
    let j: { at: number; items: News[] } | null = null;
    try {
      j = await getJSON(live(`news-${lang}`, `/api/news?lang=${lang}`), 15000);
      if (!(Date.now() - j!.at < OLD)) throw new Error('old copy');
      if (!LIVE) S.good = Date.now();
      S.bad.delete('news');
    } catch {
      S.bad.add('news');
      if (!S.news.length || Date.now() - S.newsAt > 9e5)
        try {
          j = await getJSON(`/data/news/${lang}.json?${Math.floor(Date.now() / 3e5)}`);
        } catch {
          /* offline */
        }
    }
    if (Array.isArray(j?.items) && j.items.length) {
      S.news = j.items.filter((n) => n && typeof n.title === 'string' && Number.isFinite(n.t) && web(n.url));
      S.newsAt = j.at;
    }
    refresh();
  }
  async function pullCyber() {
    let j: Cyber | null = null;
    try {
      j = await getJSON(live('cyber', '/api/cyber'), 25000);
    } catch {
      if (!S.cyber.at)
        try {
          j = await getJSON('/data/cyber.json');
        } catch {
          /* offline */
        }
    }
    if (j?.at) {
      const l = <T>(x: T[], ok: (v: T) => boolean) => (Array.isArray(x) ? x.filter((v) => v && ok(v)) : []),
        cc = (s: unknown) => typeof s === 'string' && /^[A-Z]{2}$/.test(s);
      S.cyber = {
        at: j.at,
        origins: l(j.origins, (o) => cc(o.cc) && o.n > 0),
        victims: l(j.victims, (v) => Number.isFinite(v.t)),
        pairs: l(j.pairs, (p) => cc(p.from) && cc(p.to) && p.share > 0),
      };
    }
    refresh();
  }
  async function loadAurora() {
    try {
      const j = await getJSON(URLS.aurora, 30000),
        g = new Uint8Array(360 * 181);
      for (const [lo, la, v] of j.coordinates) if (v > 1) g[(la + 90) * 360 + (lo % 360)] = Math.min(255, v * 2.55);
      S.aurora = g;
      globe.setAurora(g);
      touch();
    } catch {
      /* layer stays empty */
    }
  }
  let satLoad: Promise<void> | null = null;
  const loadSatellites = () =>
    (satLoad ??= (async () => {
      const m = await import('./sats');
      locate = m.locate;
      passes = m.passes;
      S.sats = await m.loadSats();
      moveSats();
      list();
      touch();
      if (topic === 'iss' && !S.sel) select({ k: 'sat', id: 25544 });
    })().catch(() => {
      satLoad = null;
    }));

  (async () => {
    range.max = String(WEEK / 6e5);
    syncTime();
    getJSON('/data/cities.json', 60000)
      .then((c) => {
        S.cities = c;
        globe.setCities(c);
        refresh();
      })
      .catch(() => {});
    globe
      .load('uAtlas', '/data/atlas.webp')
      .then(touch)
      .catch(() => {});
    globe
      .load('uEarth', '/data/earth-s.webp')
      .then(touch)
      .catch(() => {});
    globe
      .load('uNight', '/data/night.webp')
      .then(touch)
      .catch(() => {});
    if (!embed)
      getJSON('/data/cams.json', 30000)
        .then((l) => {
          S.roads = l.map(road);
          list();
          touch();
          fromHash();
          screens();
        })
        .catch(() => screens());
    const snap: Promise<Snapshot | null> = getJSON('/data/snapshot.json').catch(() => null);
    await Promise.all([pull('quakes'), pull('events'), pull('kp'), pullNews(), pullCyber()]);
    const s = await snap;
    if (s) {
      S.data.at = s.at;
      if (S.bad.has('quakes')) S.data.quakes = s.quakes;
      if (S.bad.has('events')) S.data.events = s.events;
      if (S.bad.has('kp')) S.data.kp = s.kp;
    }
    refresh();
    const save = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!save) {
      if (on('flights')) pullFlights(); // sharper planet once the page is settled: the build's image, or a newer one from NASA
      if (innerWidth > 900)
        globe
          .load('uEarth', '/data/earth.webp')
          .then(touch)
          .catch(() => {});
      if (root.dataset.earth && root.dataset.earth < photoDay)
        globe
          .load('uLive', `${GIBS}&TIME=${photoDay}&BBOX=-180,-90,180,90&WIDTH=2048&HEIGHT=1024`)
          .then(touch)
          .catch(() => {});
    }
    if (on('sats') && !save) loadSatellites();
    if (on('aurora') && !save) loadAurora();
    const every = (min: number, f: () => void) =>
      setInterval(() => {
        if (!document.hidden || armed) f();
      }, min * 6e4);
    every(1, () => pull('quakes'));
    every(15, () => pull('events'));
    every(5, () => pull('kp'));
    every(3, pullNews);
    every(5, pullCyber);
    every(2, () => {
      if (on('flights')) pullFlights();
    });
    every(15, () => {
      if (S.aurora) loadAurora();
    });
    every(0.5, () => {
      if (S.live) syncTime();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - S.good > 9e4) {
        pull('quakes');
        pullNews();
      }
    });
  })();
}
