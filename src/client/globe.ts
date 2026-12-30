/**
 * The eye. One full-screen triangle, no mesh and no 3D library: the fragment shader intersects the
 * sphere and lights yesterday's satellite image with the real position of the Sun; around it, the
 * same shader draws the iris and the lids. Cities and aircraft are two point clouds on top.
 */
import { RAD, vec, dot, type V3, type City } from '../lib/geo';

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uC, uV; uniform float uR, uPx, uLod, uLodE, uFade, uAur, uMono, uT, uOpen, uIris, uDetOn, uFresh;
uniform vec3 uX, uY, uZ, uSun; uniform vec4 uBox;
uniform sampler2D uAtlas, uAurora, uEarth, uNight, uDet, uLive;
out vec4 o;
const float PI = 3.14159265;
const vec3 VOID = vec3(.012,.016,.024), LID = vec3(.031,.043,.060), ICE = vec3(.42,.80,1.), AUR = vec3(.30,1.,.66), LAMP = vec3(1.,.74,.42);
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = mod(i.x,w), b = mod(i.x+1.,w);
  return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x), mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x), f.y); }
void main(){
  vec2 p = (gl_FragCoord.xy-uC)/uR; float r = length(p), px = uPx/uR;
  // lids: two arcs across the whole stage, wider than the iris
  float wide = max(uV.x*.56/uR, 1.9), k = 1.-pow(min(abs(p.x)/wide,1.),2.), lidY = (p.y>0. ? 1.40 : 1.52)*k*uOpen;
  float gap = lidY-abs(p.y), inside = smoothstep(0.,.05,gap);
  vec3 col = mix(VOID, LID, inside*smoothstep(1.9,.4,abs(p.x)/wide*1.9)*uIris);
  col += ICE*.05*smoothstep(px*2.4,0.,abs(gap))*uIris;
  if (r > 1. && r < 1.6 && uIris > 0.){                // iris: fibres that breathe between pupil and limbus
    float a = atan(p.y,p.x)/(2.*PI)+.5, t = (r-1.)/.42, drift = uT*.035;
    float n = noise(vec2(a*84., r*3.4-drift),84.), m = noise(vec2(a*260., r*6.+drift*2.),260.), q = noise(vec2(a*22., r*2.+drift),22.);
    float f = pow(clamp(n*.62+m*.5,0.,1.),2.6)*(.55+.9*q);
    float env = smoothstep(.02,.20,t)*smoothstep(1.03,.90,t), collar = exp(-pow((t-.27-.10*q)/.10,2.));
    vec3 ir = mix(vec3(.02,.085,.14), vec3(.36,.78,.96), f*1.25) + vec3(.30,.16,.07)*collar*(.25+f);
    float sweep = pow(1.-fract(a+uT*.045),14.);        // a slow gleam runs round the iris
    ir += ICE*sweep*(.10+f*.8);
    col = mix(col, ir, env*inside*.62*uIris);
    col = mix(col, vec3(.008,.014,.022), smoothstep(.10,0.,abs(t-1.02))*inside*.8*uIris);
  }
  float sunside = dot(normalize(p.x*uX+p.y*uY+.001*uZ), uSun);
  col += ICE*(exp(-(r-1.)*15.)*.60+exp(-(r-1.)*4.5)*.13)*(.18+.82*smoothstep(-.5,.7,sunside))*step(1.,r)*uFade;
  float edge = smoothstep(1.+px*.75, 1.-px*.75, r);
  if (r < 1.){
    float z = sqrt(1.-r*r);
    vec3 P = p.x*uX + p.y*uY + z*uZ;
    float lat = asin(clamp(P.z,-1.,1.)), lon = atan(P.y,P.x);
    vec2 uv = vec2(lon/(2.*PI)+.5, .5-lat/PI);
    float slant = log2(max(z,.08))*.5;
    vec3 A = textureLod(uAtlas, uv, max(0., uLod-slant)).rgb;
    float coast = (A.r-.5)*240., border = A.g*120., kmpx = 6371.*px/max(z,.12), land = smoothstep(-.6,.6,coast/kmpx);
    vec3 e = textureLod(uEarth, uv, max(0., uLodE-slant-.5)).rgb;
    if (uFresh > 0.){ vec3 l = textureLod(uLive, uv, max(0., uLodE-slant-1.5)).rgb; e = mix(e, l, uFresh*smoothstep(.03,.09,l.r+l.g+l.b)); }
    float det = 0.;
    if (uDetOn > 0.){                                  // the part of the planet on screen, at full satellite resolution
      vec2 d = vec2(mod(lon/RADN-uBox.x+540.,360.)-180., lat/RADN-uBox.y)/uBox.zw; vec2 q = abs(d);
      vec3 t = texture(uDet, vec2(.5+d.x*.5,.5-d.y*.5)).rgb;
      det = uDetOn*smoothstep(1.,.86,max(q.x,q.y))*smoothstep(.02,.08,t.r+t.g+t.b); e = mix(e, t, det);
    }
    float s = dot(P,uSun), day = smoothstep(-.12,.20,s), high = pow(clamp(s,0.,1.),.55);
    float lum = dot(e, vec3(.3,.59,.11));
    vec3 g = mix(vec3(lum), e, 1.12); g = pow(max(g,0.), vec3(1.22,1.15,1.06))*1.06;
    vec3 sun = g*(.16+.98*high);
    sun = mix(sun, sun*vec3(1.35,.86,.62), smoothstep(.22,.0,s)*day*.75);
    float lamp = textureLod(uNight, uv, max(0., uLodE-slant-.6)).r; lamp = smoothstep(.10,.95,lamp);
    vec3 dark = g*vec3(.085,.125,.200)*(1.+det*3.) + LAMP*(lamp*1.15+pow(lamp,3.)*1.6)*(1.-lum*.45);
    vec3 c = mix(dark, sun, day);
    // tactical view: relief and cloud fade to graphite so the data burns through
    vec3 tac = mix(vec3(.018,.030,.045), vec3(.055,.082,.110), land)*(.62+.55*day) + vec3(.10,.15,.20)*pow(lum,1.6)*.35 + LAMP*lamp*(1.-day)*.34;
    c = mix(c, tac, uMono);
    float cs = (1.-smoothstep(.45,1.5,abs(coast)/kmpx))*smoothstep(80.,45.,kmpx), bd = (1.-smoothstep(.4,1.4,border/kmpx))*land*smoothstep(17.,8.,kmpx);
    c = mix(c, ICE, cs*mix(mix(.40,.26,day),.62,uMono)); c = mix(c, ICE*.9+.1, bd*mix(mix(.28,.36,day),.36,uMono));
    // the gaze: a meridian that sweeps the planet and lights up what it crosses
    float sw = fract((lon/(2.*PI)+.5)-uT*.026), trail = pow(sw,26.), beam = pow(sw,900.);
    vec2 gr = abs(fract(vec2(lon,lat)/RADN/10.+.5)-.5)*10.*111.2*vec2(cos(lat),1.); float grid = 1.-smoothstep(.5,1.6,min(gr.x,gr.y)/kmpx);
    c += ICE*(trail*(.03+.55*cs+.09*grid*(1.+uMono)+lum*.12)+beam*.16)*uIris*(1.-smoothstep(2.2,4.,uR/uPx/300.));
    c += ICE*grid*.055*uMono;
    if (uAur > 0.){
      float q = texture(uAurora, vec2(lon/(2.*PI)+(lon<0.?1.:0.), lat/PI+.5)).r, w = noise(vec2((lon/(2.*PI)+.5)*300., uT*.8),300.);
      c += AUR*clamp(q*2.4,0.,1.)*(.35+.85*w)*mix(.85,.30,day)*uAur;
    }
    float rim = pow(1.-z,2.6);
    c = mix(c, ICE*vec3(.50,.72,1.), rim*(.10+.72*day)*(1.-uMono*.45)); c *= 1.-.55*pow(1.-z,7.);
    col = mix(col, mix(vec3(.02,.03,.045), c, uFade), edge);
  }
  // eyelids closed over everything while the page opens
  col = mix(col, VOID, (1.-smoothstep(-.02,.02,gap))*step(uOpen,.985)*uIris);
  col += (hash(gl_FragCoord.xy+fract(uT)*61.)-.5)*.012;
  o = vec4(col,1.);
}`.replaceAll('RADN', RAD.toFixed(9));

const POINT = `layout(location=0) in vec4 a; uniform vec2 uC,uV; uniform float uR,uPx; uniform vec3 uX,uY,uZ,uSun;`;
const LVERT = `#version 300 es
${POINT} out float v;
void main(){ vec3 P=a.xyz; float z=dot(P,uZ); vec2 s=uC+uR*vec2(dot(P,uX),dot(P,uY));
  v = smoothstep(.02,-.14,dot(P,uSun))*smoothstep(0.,.25,z)*min(1.,.35+a.w*.22);
  gl_Position=vec4(s/uV*2.-1.,0.,1.); gl_PointSize = z<0.||v<=0. ? 0. : uPx*(1.0+a.w*.62)*(1.+.22*log2(max(1.,uR/uPx/300.))); }`;
const LFRAG = `#version 300 es
precision mediump float; in float v; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*v; o=vec4(vec3(1.,.86,.62)*a,a*.5); }`;
// Aircraft: position, direction of flight and angular speed; the shader flies them between two refreshes.
const PVERT = `#version 300 es
${POINT} layout(location=1) in vec4 b; uniform float uAge,uA; out vec2 h; out float v; flat out float mil;
void main(){ float d=b.w>0.?b.w:-b.w; mil=b.w<0.?1.:0.; vec3 P=normalize(a.xyz+b.xyz*d*uAge)*1.004; float z=dot(P,uZ);
  vec2 s=uC+uR*vec2(dot(P,uX),dot(P,uY)); vec2 g=vec2(dot(b.xyz,uX),dot(b.xyz,uY)); h=normalize(g+1e-5);
  float k=clamp(uR/uPx/300.,1.,5.); v=smoothstep(.02,.18,z)*uA*(mil>0.?1.:min(1.,.55+.45*log2(k))); gl_Position=vec4(s/uV*2.-1.,0.,1.); gl_PointSize=v<=0.?0.:uPx*(mil>0.?13.+3.*log2(k):6.5+4.6*log2(k)); }`;
const PFRAG = `#version 300 es
precision mediump float; in vec2 h; in float v; flat in float mil; out vec4 o;
void main(){ vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.); float x=dot(q,h), y=abs(dot(q,vec2(-h.y,h.x)));
  float body=smoothstep(.30,.16,y-(.15-x)*.42)*smoothstep(.62,.5,x)*smoothstep(-.28,-.16,x-y*.0), tail=smoothstep(.13,.02,y)*smoothstep(-1.,-.1,x)*step(x,0.)*.55;
  float a=max(body,tail)*v; vec3 c=mix(vec3(.62,.84,1.),vec3(1.,.36,.24),mil); o=vec4(c*a,a*.85); }`;

export interface View {
  lat: number;
  lon: number;
  zoom: number;
}
/** lat, lon, knots, track°, military */
export type Plane = [number, number, number, number, number];
type U = Record<string, WebGLUniformLocation | null>;

export class Globe {
  view: View = { lat: 18, lon: 10, zoom: 1 };
  cx = 0;
  cy = 0;
  base = 200;
  w = 1;
  h = 1;
  dpr = 1;
  cap = 1.75;
  sun: V3 = [1, 0, 0];
  X: V3 = [0, 1, 0];
  Y: V3 = [0, 0, 1];
  Z: V3 = [1, 0, 0];
  ok = false;
  auroraOn = false;
  planesOn = false;
  mono = 0;
  open = 1;
  iris = 1;
  time = 0;
  planesAt = 0;
  private gl!: WebGL2RenderingContext;
  private P!: WebGLProgram;
  private L!: WebGLProgram;
  private A!: WebGLProgram;
  private u: U = {};
  private lu: U = {};
  private pu: U = {};
  private nCity = 0;
  private nPlane = 0;
  private vao!: WebGLVertexArrayObject;
  private pvao!: WebGLVertexArrayObject;
  private pbuf!: WebGLBuffer;
  private none!: WebGLVertexArrayObject;
  private fade = 0;
  private aur = 0;
  private pl = 0;
  private mo = -1;
  private det = 0;
  private fresh = 0;
  private T: Record<string, WebGLTexture> = {};
  private size: Record<string, number> = { uAtlas: 3072, uEarth: 2048 };
  private has = new Set<string>();
  private box = [0, 0, 1, 1];

  constructor(private cv: HTMLCanvasElement) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return;
    this.gl = gl;
    try {
      this.P = this.link(VERT, FRAG);
      this.L = this.link(LVERT, LFRAG);
      this.A = this.link(PVERT, PFRAG);
    } catch (e) {
      console.warn(e);
      return;
    }
    for (const [p, u] of [
      [this.P, this.u],
      [this.L, this.lu],
      [this.A, this.pu],
    ] as const)
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
        const n = gl.getActiveUniform(p, i)!.name;
        u[n] = gl.getUniformLocation(p, n);
      }
    this.none = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    this.pvao = gl.createVertexArray()!;
    this.pbuf = gl.createBuffer()!;
    gl.useProgram(this.P);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const [i, [n, c]] of (
      [
        ['uAtlas', [0, 255, 255]],
        ['uAurora', [0, 0, 0]],
        ['uEarth', [8, 14, 22]],
        ['uNight', [0, 0, 0]],
        ['uDet', [0, 0, 0]],
        ['uLive', [0, 0, 0]],
      ] as [string, number[]][]
    ).entries()) {
      const t = (this.T[n] = gl.createTexture()!);
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(this.u[n], i);
      const wrap = n === 'uDet' ? gl.CLAMP_TO_EDGE : gl.REPEAT;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(c));
    }
    this.ok = true;
  }
  private link(v: string, f: string) {
    const gl = this.gl,
      p = gl.createProgram()!;
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const h = gl.createShader(t)!;
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) ?? 'shader');
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    return p;
  }
  /** Loads an image into one of the shader's textures. */
  async load(name: 'uAtlas' | 'uEarth' | 'uNight' | 'uLive' | 'uDet', url: string, signal?: AbortSignal) {
    if (!this.ok) return;
    const r = await fetch(url, { signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const blob = await r.blob();
    if (blob.size < 3000) throw new Error('empty image');
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
      gl = this.gl;
    this.size[name] = bmp.width;
    gl.activeTexture(gl.TEXTURE0 + ['uAtlas', 'uAurora', 'uEarth', 'uNight', 'uDet', 'uLive'].indexOf(name));
    gl.bindTexture(gl.TEXTURE_2D, this.T[name]);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp);
    bmp.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.has.add(name);
  }
  /** High-resolution patch: centre and half extents in degrees. */
  async detail(url: string, box: [number, number, number, number], signal: AbortSignal) {
    await this.load('uDet', url, signal);
    this.box = box;
    this.det = 0.02;
  }
  dropDetail() {
    this.has.delete('uDet');
  }
  setCities(cs: City[]) {
    if (!this.ok) return;
    const gl = this.gl,
      top = cs.filter((c) => c[4] >= 90),
      d = new Float32Array(top.length * 4);
    top.forEach((c, i) => {
      d.set(vec(c[2], c[3]), i * 4);
      d[i * 4 + 3] = Math.log10(c[4] / 90) * 1.6;
    });
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.nCity = top.length;
  }
  setPlanes(l: Plane[], at: number) {
    this.planesAt = at;
    if (!this.ok) return;
    const gl = this.gl,
      d = new Float32Array(l.length * 8);
    l.forEach(([la, lo, kt, tr, mil], i) => {
      d.set(vec(la, lo), i * 8);
      d.set(heading(la, lo, tr), i * 8 + 4);
      d[i * 8 + 7] = ((kt * 1.852) / 3600 / 6371) * (mil ? -1 : 1);
    });
    gl.bindVertexArray(this.pvao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    }
    gl.bindVertexArray(null);
    this.nPlane = l.length;
  }
  /** grid: 360 × 181 probabilities (0–100), longitude 0…359, latitude −90…90 */
  setAurora(grid: Uint8Array<ArrayBuffer>) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.T.uAurora);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 360, 181, 0, gl.RED, gl.UNSIGNED_BYTE, grid);
  }
  get R() {
    return this.base * this.view.zoom;
  }
  resize(w: number, h: number, cx: number, cy: number, base: number) {
    Object.assign(this, { w, h, cx, cy, base });
    this.dpr = Math.min(this.cap, window.devicePixelRatio || 1);
    const W = Math.round(w * this.dpr),
      H = Math.round(h * this.dpr);
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W;
      this.cv.height = H;
    }
  }
  frame() {
    const { lat, lon } = this.view,
      a = lat * RAD,
      o = lon * RAD,
      sa = Math.sin(a),
      ca = Math.cos(a),
      so = Math.sin(o),
      co = Math.cos(o);
    this.Z = [ca * co, ca * so, sa];
    this.X = [-so, co, 0];
    this.Y = [-sa * co, -sa * so, ca];
  }
  /** Screen position. `r` is the distance from Earth's centre in Earth radii; `vis` is false when hidden by the globe. */
  project(p: V3, r = 1) {
    const x = dot(p, this.X) * r,
      y = dot(p, this.Y) * r,
      z = dot(p, this.Z);
    return { x: this.cx + x * this.R, y: this.cy - y * this.R, z, vis: z > 0.02 || (r > 1 && x * x + y * y > 1) };
  }
  unproject(px: number, py: number) {
    const x = (px - this.cx) / this.R,
      y = (this.cy - py) / this.R,
      q = x * x + y * y;
    if (q > 1) return null;
    const z = Math.sqrt(1 - q),
      P = [0, 1, 2].map((i) => x * this.X[i] + y * this.Y[i] + z * this.Z[i]);
    return { lat: Math.asin(Math.max(-1, Math.min(1, P[2]))) / RAD, lon: Math.atan2(P[1], P[0]) / RAD };
  }
  /** Returns true while a fade is still running. */
  draw() {
    this.frame();
    if (!this.ok) return false;
    const gl = this.gl,
      k = this.dpr,
      R = this.R * k,
      C = [this.cx * k, (this.h - this.cy) * k] as const,
      has = (n: string) => (this.has.has(n) ? 1 : 0);
    let busy = false;
    const ease = (v: number, to: number, f: number) => {
      if (Math.abs(to - v) < 0.004) return to;
      busy = true;
      return v + (to - v) * f;
    };
    this.fade = ease(this.fade, has('uEarth') && has('uAtlas'), 0.06);
    this.aur = ease(this.aur, this.auroraOn ? 1 : 0, 0.1);
    this.pl = ease(this.pl, this.planesOn ? 1 : 0, 0.1);
    this.mo = this.mo < 0 ? this.mono : ease(this.mo, this.mono, 0.09);
    this.det = ease(this.det, has('uDet'), 0.08);
    this.fresh = ease(this.fresh, has('uLive'), 0.04);
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.P);
    gl.bindVertexArray(this.none);
    const u = this.u,
      view = (q: U) => {
        gl.uniform2f(q.uC, ...C);
        gl.uniform2f(q.uV, this.cv.width, this.cv.height);
        gl.uniform1f(q.uR, R);
        gl.uniform1f(q.uPx, k);
        gl.uniform3f(q.uX, ...this.X);
        gl.uniform3f(q.uY, ...this.Y);
        gl.uniform3f(q.uZ, ...this.Z);
        if (q.uSun) gl.uniform3f(q.uSun, ...this.sun);
      };
    const lod = (n: string) => Math.log2(this.size[n] / (2 * Math.PI * R));
    view(u);
    for (const [n, v] of [
      ['uFade', this.fade],
      ['uAur', this.aur],
      ['uMono', this.mo],
      ['uT', this.time],
      ['uOpen', this.open],
      ['uIris', this.iris],
      ['uDetOn', this.det],
      ['uFresh', this.fresh],
      ['uLod', has('uAtlas') ? lod('uAtlas') : 0],
      ['uLodE', has('uEarth') ? lod('uEarth') : 0],
    ] as const)
      gl.uniform1f(u[n], v);
    gl.uniform4f(u.uBox, ...(this.box as [number, number, number, number]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.nCity && this.open > 0.98) {
      gl.useProgram(this.L);
      gl.bindVertexArray(this.vao);
      view(this.lu);
      gl.drawArrays(gl.POINTS, 0, this.nCity);
    }
    if (this.nPlane && this.pl > 0 && this.open > 0.98) {
      gl.useProgram(this.A);
      gl.bindVertexArray(this.pvao);
      view(this.pu);
      gl.uniform1f(this.pu.uAge, Math.min(900, (Date.now() - this.planesAt) / 1000));
      gl.uniform1f(this.pu.uA, this.pl);
      gl.drawArrays(gl.POINTS, 0, this.nPlane);
    }
    return busy;
  }
}
/** Unit vector of a compass bearing, tangent to the sphere. */
export function heading(la: number, lo: number, track: number): V3 {
  const a = la * RAD,
    o = lo * RAD,
    t = track * RAD,
    n = Math.cos(t),
    e = Math.sin(t);
  return [
    -Math.sin(a) * Math.cos(o) * n - Math.sin(o) * e,
    -Math.sin(a) * Math.sin(o) * n + Math.cos(o) * e,
    Math.cos(a) * n,
  ];
}
