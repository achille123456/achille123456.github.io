/** The 3D background: a floor, some stars, and the data of the page as points. Plain WebGL2, no library. */
import { hideTip, showTip } from './lib/charts';
import { calm, h, resized } from './lib/dom';

export type V3 = [number, number, number];
export interface Shape {
  id: string;
  label: string;
  /** x, y, z, size in pixels */
  pos: Float32Array;
  /** red, green, blue, glow */
  col: Float32Array;
  tags?: { p: V3; text: string; sub?: string }[];
  /** Lines, two ends each: x, y, z, red, green, blue, opacity, phase (0–1 along the line, or -1 for a still line) */
  wires?: Float32Array;
  /** Dim points that are scenery, not data: x, y, z, size, red, green, blue, glow */
  decor?: Float32Array;
  pitch?: number;
  yaw?: number;
  /** Height of the wave that runs through a cloth. */
  wave?: number;
}
export interface Scene {
  note: string;
  shapes: Shape[];
  tip?: (i: number) => (string | [string, string, string?])[];
  pick?: (i: number) => void;
}

const D = 3.4;
const COMMON = `#version 300 es
precision highp float;
uniform mat3 uR; uniform vec2 uF, uC; uniform float uT, uP, uDim, uPx, uHot, uLive, uWave;
float h(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
vec4 cam(vec3 q){ vec3 v = uR*q; float z = ${D.toFixed(1)}-v.z; return vec4(v.x*uF.x+uC.x*z, v.y*uF.y+uC.y*z, 0., z); }
`;
const PV = `${COMMON}
layout(location=0) in vec3 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out vec4 col; out float glow;
void main(){
  float id = float(gl_VertexID), d = h(id), k = clamp(uP*1.55-d*.55, 0., 1.);
  k = k*k*k*(k*(k*6.-15.)+10.);
  vec3 q = mix(a, b.xyz, k);
  float w = sin(k*3.14159), an = w*(.9+d);
  q.xz = mat2(cos(an), -sin(an), sin(an), cos(an))*q.xz;
  q += w*.32*(vec3(h(id+.1), h(id+.2), h(id+.3))-.5);
  float far = (q.x+1.07)/2.14, swell = 6.*q.x-q.y*1.4-uT*2.1;
  q.z += uWave*far*sin(swell); q.y += uWave*far*.22*sin(swell*.7+1.);
  q.y += .005*sin(uT*1.2+id)*uLive*(1.-step(.001,uWave));
  gl_Position = cam(q);
  float z = max(gl_Position.w, .2), hot = uHot == id ? 1. : 0.;
  gl_PointSize = clamp(b.w*uPx*${D.toFixed(1)}/z*(1.+c.a*1.8)*(1.+hot*1.6), 1.5, 90.);
  float tw = uWave > 0. ? 1.-.42*far*(.5-.5*cos(swell)) : 1.-.32*uLive*(.5+.5*sin(uT*(1.+2.*d)+id*1.7));
  col = vec4(mix(c.rgb, vec3(1.), hot), smoothstep(5.8, 2.6, z)*1.12*tw*uDim*(.45+.55*k));
  glow = c.a+hot;
}`;
const PF = `#version 300 es
precision highp float; in vec4 col; in float glow; out vec4 o;
void main(){
  float r = length(gl_PointCoord-.5)*2.;
  if (r > 1.) discard;
  float edge = 1./(1.+glow*1.8), core = smoothstep(edge, edge*.35, r), halo = pow(1.-r, 3.)*min(1., glow)*.55;
  o = vec4((col.rgb*(core+halo)+vec3(core*core*.18*glow))*col.a, 1.);
}`;
const WV = `${COMMON}
layout(location=0) in vec3 a; layout(location=1) in vec4 b; layout(location=2) in float f; out vec4 col; out float ph;
void main(){ gl_Position = cam(a); col = vec4(b.rgb, b.a*uDim*smoothstep(.55, 1., uP)*smoothstep(5.4, 2.4, gl_Position.w)); ph = f; }`;
const WF = `#version 300 es
precision highp float; in vec4 col; in float ph; uniform float uT; out vec4 o;
void main(){ float k = ph < 0. ? 1. : .35+1.9*smoothstep(.86, 1., fract(ph-uT*.22)); o = vec4(col.rgb*col.a*k, 1.); }`;
const BV = `#version 300 es
out vec2 v; void main(){ v = vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1.; gl_Position = vec4(v, 0., 1.); }`;
const BF = `${COMMON}
in vec2 v; uniform vec3 uHue; out vec4 o;
void main(){
  vec3 ro = transpose(uR)*vec3(0., 0., ${D.toFixed(1)}), rd = transpose(uR)*normalize(vec3((v-uC)/uF, -1.));
  vec2 g = (v-uC)/uF;
  vec3 c = vec3(.0085, .026, .017)+uHue*.12*exp(-dot(g, g)*2.6)+vec3(.015, .085, .050)*exp(-length(g-vec2(-.5, .55))*2.6);
  float t = (-1.02-ro.y)/rd.y;
  if (t > 0.) {
    vec2 p = (ro+rd*t).xz*3.2, w = fwidth(p), q = abs(fract(p-.5)-.5)/max(w, vec2(1e-4));
    float far = exp(-length(p)*.2), lx = 1.-min(q.x, 1.), ly = 1.-min(q.y, 1.);
    float sx = floor(p.x+.5), sy = floor(p.y+.5);
    float a = smoothstep(.93, 1., fract(p.y*.05-uT*(.05+.05*h(sx))+h(sx+9.)))*step(.62, h(sx+3.));
    float b = smoothstep(.93, 1., fract(p.x*.05+uT*(.05+.05*h(sy))+h(sy+5.)))*step(.62, h(sy+7.));
    float fine = 1.-smoothstep(.25, .7, max(w.x, w.y));
    c += far*fine*(max(lx, ly)*.11*mix(vec3(.35, .95, .62), uHue, .35)*1.5+(lx*a+ly*b)*.75*uHue);
    c += uHue*.05*exp(-length(p)*.55);
  }
  c *= mix(.72, 1., uDim);
  c += (h(dot(gl_FragCoord.xy, vec2(.0671, .0583))+fract(uT))-.5)/255.;
  o = vec4(c, 1.);
}`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const still = calm;
class Sky {
  ok = false;
  hue: V3 = [0.12, 0.72, 0.44];
  private gl!: WebGL2RenderingContext;
  private P!: Prog;
  private W!: Prog;
  private B!: Prog;
  private vao: WebGLVertexArrayObject[] = [];
  private buf: WebGLBuffer[] = [];
  private n = 0;
  private nw = 0;
  private nd = 0;
  private from = new Float32Array(0);
  private now: Shape | null = null;
  private sc: Scene | null = null;
  private t0 = 0;
  private born = performance.now();
  private yaw = 0.5;
  private pitch = 0.42;
  private toPitch = 0.42;
  private toYaw: number | null = null;
  private spin = 0;
  private hot = -1;
  private m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private w = 1;
  private hgt = 1;
  private cx = 0;
  private cy = 0;
  private r = 200;
  private top = 0;
  private tall = 600;
  private wide = false;
  /** What the text leaves to the labels, from left to right. */
  private free = [0, 0];
  private k = 1;
  private slow = 0;
  private last = 0;
  private dirty = 3;
  private busy = false;
  private tags: { el: HTMLElement; p: V3; w: number; on: boolean }[] = [];
  private box: HTMLElement | null;
  private intro: HTMLElement | null;
  private lab = h('div', { class: 'tags3', 'aria-hidden': 'true' });

  constructor(private cv: HTMLCanvasElement) {
    this.box = document.getElementById('sc');
    this.intro = document.querySelector('.intro');
    const gl = cv.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.off();
      return;
    }
    this.gl = gl;
    try {
      this.P = this.link(PV, PF);
      this.W = this.link(WV, WF);
      this.B = this.link(BV, BF);
    } catch (e) {
      console.warn(e);
      this.off();
      return;
    }
    for (let i = 0; i < 4; i++) this.vao.push(gl.createVertexArray()!);
    for (let i = 0; i < 5; i++) this.buf.push(gl.createBuffer()!);
    const at = (v: number, b: number, l: [loc: number, n: number, stride: number, off: number][]) => {
      gl.bindVertexArray(this.vao[v]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[b]);
      for (const [i, n, s, o] of l) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, s * 4, o * 4);
      }
    };
    at(0, 0, [[0, 3, 4, 0]]);
    at(0, 1, [[1, 4, 4, 0]]);
    at(0, 2, [[2, 4, 4, 0]]);
    at(1, 3, [
      [0, 3, 8, 0],
      [1, 4, 8, 3],
      [2, 1, 8, 7],
    ]);
    at(2, 4, [
      [0, 3, 8, 0],
      [1, 4, 8, 0],
      [2, 4, 8, 4],
    ]);
    gl.bindVertexArray(null);
    this.ok = true;
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ok = false;
    });
    cv.addEventListener('webglcontextrestored', () => location.reload());
    resized(document.documentElement, () => this.size());
    if (this.intro) resized(this.intro, () => this.size());
    this.size();
    this.hands();
    this.scenery();
    addEventListener(
      'scroll',
      () => {
        this.dirty = 2;
        hideTip();
        this.wake();
      },
      { passive: true },
    );
    document.addEventListener('visibilitychange', () => this.wake());
    this.wake();
  }
  private off() {
    document.documentElement.classList.add('flat');
  }
  private link(v: string, f: string): Prog {
    const gl = this.gl,
      p = gl.createProgram()!;
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const x = gl.createShader(t)!;
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(x) ?? 'shader');
      gl.attachShader(p, x);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const u: Prog['u'] = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const n = gl.getActiveUniform(p, i)!.name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  }
  private size() {
    const w = document.documentElement.clientWidth,
      H = innerHeight,
      b = this.intro?.getBoundingClientRect();
    this.w = w;
    if (b) this.box?.style.setProperty('--l', `${-b.left}px`);
    this.hgt = H;
    this.top = b ? b.top + scrollY : 56;
    this.tall = b?.height || H * 0.6;
    const wide = w > 900,
      rtl = document.documentElement.dir === 'rtl';
    // The scene stands opposite the text: on the left of an Arabic page.
    this.cx = wide ? w * (rtl ? 0.29 : 0.71) : w * 0.5;
    this.cy = wide ? this.top + this.tall * 0.455 : this.top + this.tall - 330;
    this.r = wide ? Math.min(this.tall * 0.53, w * 0.265) : Math.min(170, w * 0.42);
    this.wide = wide;
    this.free = !wide
      ? [0, w]
      : rtl
        ? [0, (b?.right ?? w) - Math.min(540, w * 0.4)]
        : [(b?.left ?? 0) + Math.min(540, w * 0.4), w];
    const q = Math.min(devicePixelRatio, 1.75) * this.k,
      W = Math.round(w * q),
      Y = Math.round(H * q);
    if (this.cv.width !== W || this.cv.height !== Y) {
      this.cv.width = W;
      this.cv.height = Y;
    }
    this.dirty = 3;
    this.wake();
  }
  /** Far stars: scenery. */
  private scenery(extra?: Float32Array) {
    const N = 420,
      a = new Float32Array(N * 8 + (extra?.length ?? 0));
    for (let i = 0; i < N; i++) {
      const u = rnd(i * 3 + 1) * 2 - 1,
        t = rnd(i * 3 + 2) * 6.283,
        r = 1.7 + rnd(i * 3 + 3) * 1.5,
        s = Math.sqrt(1 - u * u);
      a.set([r * s * Math.cos(t), Math.abs(r * u) - 0.6, r * s * Math.sin(t), 1.1, 0.3, 0.42, 0.62, 0], i * 8);
    }
    if (extra) a.set(extra, N * 8);
    this.nd = a.length / 8;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buf[4]);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, a, this.gl.STATIC_DRAW);
  }
  /** Puts a scene on. Called again with fresh data, it keeps the arrangement the visitor chose. */
  show(s: Scene) {
    this.sc = s;
    if (!this.box) return;
    const id = this.now && s.shapes.some((x) => x.id === this.now!.id) ? this.now.id : s.shapes[0].id;
    this.box.replaceChildren(
      this.lab,
      h(
        'div',
        { class: 'under3' },
        s.shapes.length > 1
          ? h(
              'div',
              { class: 'modes' },
              s.shapes.map((x) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'mini',
                    'data-m': x.id,
                    'aria-pressed': String(x.id === id),
                    on: { click: () => this.form(x.id) },
                  },
                  x.label,
                ),
              ),
            )
          : null,
        h('p', { class: 'note' }, s.note),
      ),
    );
    if (this.ok) this.form(id);
  }
  form(id: string) {
    const s = this.sc?.shapes.find((x) => x.id === id),
      gl = this.gl;
    if (!s || !this.ok) return;
    this.box!.querySelectorAll('[data-m]').forEach((b) =>
      b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.m === id)),
    );
    const n = s.pos.length / 4,
      f = new Float32Array(s.pos.length);
    // New points come in from far away; the others leave from where they are.
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      if (j < this.from.length && this.now) f.set(this.now.pos.subarray(j, j + 3), j);
      else {
        const u = rnd(i + 0.5) * 2 - 1,
          t = rnd(i + 0.7) * 6.283,
          r = 2.2 + rnd(i + 0.9) * 1.2,
          q = Math.sqrt(1 - u * u);
        f.set([r * q * Math.cos(t), r * u, r * q * Math.sin(t)], j);
      }
    }
    this.from = f;
    this.now = s;
    this.n = n;
    this.nw = (s.wires?.length ?? 0) / 8;
    [f, s.pos, s.col, s.wires ?? new Float32Array(8)].forEach((x, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[i]);
      gl.bufferData(gl.ARRAY_BUFFER, x, gl.STATIC_DRAW);
    });
    this.scenery(s.decor);
    this.t0 = still ? -1e9 : performance.now();
    this.toPitch = s.pitch ?? 0.42;
    if (s.yaw !== undefined) this.toYaw = this.yaw + wrap(s.yaw - this.yaw);
    if (still) {
      this.pitch = this.toPitch;
      if (this.toYaw !== null) this.yaw = this.toYaw;
      this.toYaw = null;
    }
    this.hot = -1;
    hideTip();
    this.lab.replaceChildren();
    this.tags = (s.tags ?? []).map((t) => {
      const el = h('span', null, h('b', null, t.text), t.sub ? h('i', null, t.sub) : null);
      this.lab.append(el);
      return { el, p: t.p, w: 0, on: false };
    });
    for (const t of this.tags) t.w = t.el.offsetWidth;
    this.dirty = 3;
    this.wake();
  }
  /** New colours for the same points, and the camera brought round to `yaw`. */
  paint(col: Float32Array, yaw?: number) {
    if (!this.ok || !this.now) return;
    this.now.col = col;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buf[2]);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, col, this.gl.STATIC_DRAW);
    if (yaw !== undefined) {
      this.toYaw = this.yaw + wrap(yaw - this.yaw);
      if (still) {
        this.yaw = this.toYaw;
        this.toYaw = null;
      }
    }
    this.dirty = 3;
    this.wake();
  }
  private hands() {
    const b = this.box;
    if (!b) return;
    let id = -1,
      x = 0,
      y = 0,
      far = 0,
      wait = false;
    b.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('button') || e.button) return;
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      far = 0;
      this.toYaw = null;
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === id) {
        const dx = e.clientX - x,
          dy = e.clientY - y;
        far += Math.abs(dx) + Math.abs(dy);
        if (far > 6 && !b.hasPointerCapture(id)) {
          b.setPointerCapture(id);
          b.classList.add('held');
        }
        this.yaw += dx * 0.006;
        this.spin = dx * 0.35;
        if (e.pointerType === 'mouse')
          this.toPitch = this.pitch = Math.max(-0.1, Math.min(1.35, this.pitch + dy * 0.004));
        x = e.clientX;
        y = e.clientY;
        this.dirty = 2;
        this.wake();
      }
    });
    const end = () => {
      id = -1;
      b.classList.remove('held');
    };
    b.addEventListener('pointerup', (e) => {
      const tap = id === e.pointerId && far < 6;
      end();
      if (tap && !(e.target as Element).closest('button')) {
        const i = this.at(e.clientX, e.clientY, e.pointerType === 'mouse' ? 13 : 24);
        if (i >= 0) {
          this.point(i, e.clientX, e.clientY);
          this.sc?.pick?.(i);
        } else this.point(-1, 0, 0);
      }
    });
    b.addEventListener('pointercancel', end);
    b.addEventListener('pointermove', (e) => {
      if (id >= 0 || wait || e.pointerType !== 'mouse') return;
      wait = true;
      requestAnimationFrame(() => {
        wait = false;
        this.point(
          (e.target as Element).closest?.('.under3') ? -1 : this.at(e.clientX, e.clientY, 13),
          e.clientX,
          e.clientY,
        );
      });
    });
    b.addEventListener('pointerleave', () => this.point(-1, 0, 0));
  }
  private point(i: number, x: number, y: number) {
    if (i !== this.hot) {
      this.hot = i;
      this.dirty = 2;
      this.wake();
    }
    this.box!.classList.toggle('over', i >= 0 && !!this.sc?.pick);
    if (i >= 0 && this.sc?.tip) showTip(x, y - 6, ...this.sc.tip(i));
    else hideTip();
  }
  /** Which point is under the pointer: the nearest on screen, and the one in front when several are. */
  private at(x: number, y: number, reach: number) {
    if (!this.now || performance.now() - this.t0 < 1700) return -1;
    const p = this.now.pos,
      [a, b, c, d, e, f, g, i, j] = this.m,
      cy = this.cy - scrollY,
      k = this.r * D;
    let best = -1,
      score = reach;
    for (let q = 0; q < p.length; q += 4) {
      const X = p[q],
        Y = p[q + 1],
        Z = p[q + 2],
        z = D - (g * X + i * Y + j * Z),
        sx = this.cx + ((a * X + b * Y + c * Z) * k) / z - x;
      if (sx > reach || sx < -reach) continue;
      const s = Math.hypot(sx, cy - ((d * X + e * Y + f * Z) * k) / z - y) + (z - 2.4) * 3;
      if (s < score) {
        score = s;
        best = q / 4;
      }
    }
    return best;
  }
  private wake() {
    if (this.busy || !this.ok || document.hidden) return;
    this.busy = true;
    requestAnimationFrame((t) => this.frame(t));
  }
  private frame(t: number) {
    this.busy = false;
    if (!this.ok || document.hidden) return;
    const gone = Math.min(1, scrollY / Math.max(1, this.tall));
    // Once the scene is behind the text it is only an atmosphere: half the pictures are enough.
    const due = gone >= 1 ? 48 : 0;
    if (!still) {
      this.wake();
      if (t - this.last < due) return;
    } else if (this.dirty-- <= 0) return;
    else this.wake();
    const dt = Math.min(60, t - this.last);
    if (gone < 1 && !still && dt < 60) {
      this.slow += dt > 27 ? 1 : -0.5;
      if (this.slow > 45 && this.k > 0.5) {
        this.k *= 0.8;
        this.slow = 0;
        this.size();
      } else if (this.slow < 0) this.slow = 0;
    }
    this.last = t;
    if (!still) {
      if (this.toYaw !== null) {
        const d = this.toYaw - this.yaw;
        this.yaw += d * (1 - Math.exp(-dt / 420));
        if (Math.abs(d) < 0.004) this.toYaw = null;
      } else {
        const turn = this.now?.wave ? 0.09 * Math.cos(t / 3600) - 0.12 * wrap(this.yaw + 0.3) : 0.075;
        this.yaw += (dt / 1000) * ((this.hot >= 0 ? 0 : turn) + this.spin * 0.06);
        this.spin *= Math.exp(-dt / 500);
      }
      this.pitch += (this.toPitch - this.pitch) * (1 - Math.exp(-dt / 600));
    }
    this.draw(t, gone);
  }
  private draw(t: number, gone: number) {
    const gl = this.gl,
      cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw),
      pi = this.pitch + gone * 0.35,
      cp = Math.cos(pi),
      sp = Math.sin(pi);
    // Turn round the vertical, then lean towards the viewer. Row by row; WebGL reads it column by column, hence `true`.
    const m = (this.m = [cy, 0, sy, sp * sy, cp, -sp * cy, -cp * sy, sp, cp * cy]);
    const y = this.cy - scrollY * 0.82,
      age = (t - this.t0) / 2300,
      s = (t - this.born) / 1000,
      dim = 1 - 0.82 * gone;
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    const use = (P: Prog) => {
      const u = P.u;
      gl.useProgram(P.p);
      gl.uniformMatrix3fv(u.uR, true, m);
      gl.uniform2f(u.uF, (2 * this.r * D) / this.w, (2 * this.r * D) / this.hgt);
      gl.uniform2f(u.uC, (2 * this.cx) / this.w - 1, 1 - (2 * y) / this.hgt);
      gl.uniform1f(u.uT, still ? 3 : s);
      gl.uniform1f(u.uDim, dim);
      gl.uniform1f(u.uP, still ? 1 : Math.min(1, age));
      gl.uniform1f(u.uPx, (this.cv.width / this.w) * Math.max(0.72, this.r / 330));
      gl.uniform1f(u.uHot, this.hot);
      gl.uniform1f(u.uLive, still ? 0 : 1);
    };
    gl.disable(gl.BLEND);
    use(this.B);
    gl.uniform3f(this.B.u.uHue, ...this.hue);
    gl.bindVertexArray(this.vao[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (this.nw) {
      use(this.W);
      gl.bindVertexArray(this.vao[1]);
      gl.drawArrays(gl.LINES, 0, this.nw);
    }
    use(this.P);
    gl.uniform1f(this.P.u.uWave, this.now?.wave ?? 0);
    if (this.n) {
      gl.bindVertexArray(this.vao[0]);
      gl.drawArrays(gl.POINTS, 0, this.n);
    }
    gl.uniform1f(this.P.u.uWave, 0);
    gl.uniform1f(this.P.u.uHot, -1);
    gl.uniform1f(this.P.u.uP, 1);
    gl.bindVertexArray(this.vao[2]);
    gl.drawArrays(gl.POINTS, 0, this.nd);
    this.name(still ? 1 : age, gone);
  }
  /** Names, held next to what they name. The first of the list is the most important: it keeps its place when two would overlap. */
  private name(age: number, gone: number) {
    const [a, b, c, d, e, f, g, i, j] = this.m,
      k = this.r * D,
      put: [number, number, number][] = [],
      oy = this.cy - this.top;
    for (const t of this.tags) {
      const [X, Y, Z] = t.p,
        z = D - (g * X + i * Y + j * Z),
        x = this.cx + ((a * X + b * Y + c * Z) * k) / z,
        y = oy - ((d * X + e * Y + f * Z) * k) / z,
        l = Math.max(6, Math.min(this.w - t.w - 6, x - t.w / 2));
      const on =
        age > 0.8 &&
        gone < 0.5 &&
        z < D + 0.55 &&
        l > this.free[0] &&
        l + t.w <= this.free[1] &&
        y > (this.wide ? 14 : 0) &&
        y < this.tall - (this.wide ? 96 : 170) &&
        !put.some(([p, q, w]) => l < p + w + 8 && l + t.w + 8 > p && Math.abs(q - y) < 34);
      if (on) {
        put.push([l, y, t.w]);
        t.el.style.setProperty('translate', `${l.toFixed(1)}px ${y.toFixed(1)}px`);
      }
      if (on !== t.on) t.el.classList.toggle('on', (t.on = on));
    }
  }
}
const wrap = (x: number) => ((((x + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;
/** Always the same "chance" for the same number, so that a scene looks alike from one visit to the next. */
export const rnd = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const cv = document.querySelector<HTMLCanvasElement>('#sky');
export const sky = cv ? new Sky(cv) : null;
