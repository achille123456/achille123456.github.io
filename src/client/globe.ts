/**
 * The eye. One full-screen triangle, no mesh and no 3D library: the fragment shader intersects the
 * sphere, lights the satellite image with the real position of the Sun and colours countries by what
 * is measured there. Around it, the same shader draws the iris and the lids. On top, four small
 * programs: city lights, columns, arcs and rings. They draw what they are given and invent nothing.
 */
import { RAD, vec, dot, type V3, type City } from '../lib/geo';

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uC, uV; uniform float uR, uPx, uLod, uLodE, uFade, uMono, uT, uOpen, uIris, uHeat;
uniform vec3 uX, uY, uZ, uSun;
uniform sampler2D uAtlas, uIds, uEarth, uNight, uPal;
out vec4 o;
const float PI = 3.14159265;
const vec3 VOID = vec3(.012,.016,.024), LID = vec3(.031,.043,.060), ICE = vec3(.42,.80,1.), LAMP = vec3(1.,.74,.42);
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float a = mod(i.x,w), b = mod(i.x+1.,w);
  return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x), mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x), f.y); }
// The colour of the country at one point of the map; blended over four points so that edges stay smooth close up.
vec4 T(ivec2 i, int w, int h){ return texelFetch(uPal, ivec2(int(texelFetch(uIds, ivec2((i.x+w)%w, clamp(i.y,0,h-1)), 0).r*255.+.5), 0), 0); }
vec4 heat(vec2 uv){ ivec2 z = textureSize(uIds, 0); if (z.x < 2) return vec4(0.); vec2 q = uv*vec2(z)-.5, f = fract(q); ivec2 i = ivec2(floor(q));
  return mix(mix(T(i,z.x,z.y),T(i+ivec2(1,0),z.x,z.y),f.x), mix(T(i+ivec2(0,1),z.x,z.y),T(i+ivec2(1,1),z.x,z.y),f.x), f.y); }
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
    col = mix(col, ir, env*inside*.46*uIris);
    col = mix(col, vec3(.008,.014,.022), smoothstep(.10,0.,abs(t-1.02))*inside*.8*uIris);
  }
  if (r > 1.){ vec2 g = gl_FragCoord.xy/uPx/3., i = floor(g); float q = hash(i); if (q > .9965) col += ICE*(.25+.35*sin(uT*(q*900.-896.)+q*4e3))*smoothstep(.5,.05,length(fract(g)-.5))*smoothstep(1.,1.5,r)*.55; }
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
    float s = dot(P,uSun), day = smoothstep(-.12,.20,s), high = pow(clamp(s,0.,1.),.55);
    float lum = dot(e, vec3(.3,.59,.11));
    vec3 g = mix(vec3(lum), e, 1.12); g = pow(max(g,0.), vec3(1.22,1.15,1.06))*1.06;
    vec3 sun = g*(.16+.98*high);
    sun = mix(sun, sun*vec3(1.35,.86,.62), smoothstep(.22,.0,s)*day*.75);
    float lamp = textureLod(uNight, uv, max(0., uLodE-slant-.6)).r; lamp = smoothstep(.10,.95,lamp);
    vec3 dark = g*vec3(.085,.125,.200) + LAMP*(lamp*1.15+pow(lamp,3.)*1.6)*(1.-lum*.45);
    vec3 c = mix(dark, sun, day);
    // tactical view: relief and cloud fade to graphite so the data burns through
    vec3 tac = mix(vec3(.018,.030,.045), vec3(.055,.082,.110), land)*(.62+.55*day) + vec3(.10,.15,.20)*pow(lum,1.6)*.35 + LAMP*lamp*(1.-day)*.34;
    c = mix(c, tac, uMono);
    float cs = (1.-smoothstep(.45,1.5,abs(coast)/kmpx))*smoothstep(80.,45.,kmpx), bd = (1.-smoothstep(.4,1.4,border/kmpx))*land*smoothstep(mix(17.,34.,uMono),mix(8.,14.,uMono),kmpx);
    vec4 ht = heat(uv)*uHeat; float rimc = exp(-min(border,abs(coast))/(26.+kmpx*3.));
    c = c*(1.-.45*ht.a) + ht.rgb*(.20+.42*lum+.62*rimc+.10*sin(uT*1.3+lat*9.)*rimc);
    c = mix(c, ICE, cs*mix(mix(.40,.26,day),.62,uMono)); c = mix(c, ICE*.9+.1, bd*mix(mix(.28,.36,day),.36,uMono));
    // the gaze: a meridian that sweeps the planet and lights up what it crosses
    float sw = fract((lon/(2.*PI)+.5)-uT*.026), trail = pow(sw,26.), beam = pow(sw,900.);
    vec2 gr = abs(fract(vec2(lon,lat)/RADN/10.+.5)-.5)*10.*111.2*vec2(cos(lat),1.); float grid = 1.-smoothstep(.5,1.6,min(gr.x,gr.y)/kmpx);
    c += ICE*(trail*(.03+.55*cs+.09*grid*(1.+uMono)+lum*.12)+beam*.16)*uIris*(1.-smoothstep(2.2,4.,uR/uPx/300.));
    c += ICE*grid*.055*uMono;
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
/** Pieces shared by the three layers that rise above the ground: P on screen, and whether the globe hides it. */
const RISE = `precision highp float; uniform vec2 uC,uV; uniform float uR,uPx,uT,uA; uniform vec3 uX,uY,uZ;
vec2 scr(vec3 P){ return uC+uR*vec2(dot(P,uX),dot(P,uY)); }
float seen(vec3 P){ vec2 q = vec2(dot(P,uX),dot(P,uY)); return dot(P,uZ) > 0. ? 1. : smoothstep(.985,1.01,length(q)); }`;
// Columns of light: foot, height, colour. Height is the only thing that carries a value.
const CVERT = `#version 300 es
${RISE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; out vec3 col; out float v;
void main(){ vec2 k = vec2(gl_VertexID&1, gl_VertexID>>1); float h = a.w*uA; vec3 P = a.xyz*(1.+h*k.y);
  vec2 s0 = scr(a.xyz), s1 = scr(a.xyz*(1.+h)), d = s1-s0; float l = length(d); d = l > .5 ? d/l : vec2(0.,1.);
  float w = uPx*4.2*clamp(sqrt(uR/uPx/340.),.7,2.2);
  vec2 s = mix(s0,s1,k.y) + vec2(-d.y,d.x)*(k.x*2.-1.)*w + d*(k.y*2.-1.)*w;
  q = vec2(k.x*2.-1., mix(-w,l+w,k.y)/w); v = seen(P)*uA; col = b.rgb; gl_Position = vec4(s/uV*2.-1.,0.,1.); gl_PointSize = l/w; }`;
const CFRAG = `#version 300 es
precision highp float; in vec2 q; in vec3 col; in float v; out vec4 o;
void main(){ float core = smoothstep(.42,.18,abs(q.x)), halo = exp(-q.x*q.x*5.)*.42, foot = smoothstep(-1.,0.,q.y), up = clamp(q.y*.09,0.,1.);
  float a = (core*(.50+.5*up)+halo)*foot*v; o = vec4((col+core*up*.35)*a, a*.55); }`;
// Arcs: both ends are published by a source. A comet runs from origin to destination.
const ARC = 40;
const AVERT = `#version 300 es
${RISE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out float t, side, v; out vec3 col; flat out float ph;
vec3 at(float k){ float w = acos(clamp(dot(a.xyz,b.xyz),-1.,1.)), n = max(sin(w),1e-3); vec3 P = (sin((1.-k)*w)*a.xyz+sin(k*w)*b.xyz)/n; return normalize(P)*(1.+sin(3.14159*k)*(.04+.16*w)); }
void main(){ t = float(gl_VertexID>>1)/${ARC.toFixed(1)}; side = float(gl_VertexID&1)*2.-1.; vec3 P = at(t); vec2 s = scr(P), d = scr(at(t+.01))-scr(at(t-.01)); d /= max(length(d),1e-3);
  s += vec2(-d.y,d.x)*side*uPx*(1.4+b.w*1.6); v = seen(P)*uA; col = c.rgb; ph = a.w; gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const AFRAG = `#version 300 es
precision highp float; uniform float uT; in float t, side, v; in vec3 col; flat in float ph; out vec4 o;
void main(){ float e = smoothstep(1.,.2,abs(side)), h = fract(uT*(.16+.08*ph)+ph*7.)*1.35, d = h-t; float com = d > 0. ? exp(-d*9.) : exp(d*90.);
  float a = e*(.13+com*.95)*v*smoothstep(0.,.03,t)*smoothstep(1.,.97,t); o = vec4((col+com*.45)*a, a*.4); }`;
// Rings lying on the ground: one event, or one country worth a look.
const RVERT = `#version 300 es
${RISE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; out vec3 col; out float age, v;
void main(){ q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; vec3 e = normalize(cross(vec3(0.,0.,1.), a.xyz)+vec3(1e-5,0.,0.)), n = cross(a.xyz,e); float grow = b.w*max(.45,1./sqrt(max(1.,uR/uPx/340.)));
  age = a.w < 0. ? fract(uT*.42-a.w) : (uT-a.w)/2.6; vec3 P = a.xyz + (e*q.x+n*q.y)*grow; v = smoothstep(.02,.2,dot(a.xyz,uZ))*uA*step(0.,age)*step(age,1.); col = b.rgb; vec2 s = scr(P); gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const RFRAG = `#version 300 es
precision highp float; in vec2 q; in vec3 col; in float age, v; out vec4 o;
void main(){ float r = length(q), R = sqrt(age), w = max(fwidth(r)*1.6,.03); float ring = smoothstep(w,0.,abs(r-R*.96))*(1.-age), in2 = smoothstep(w,0.,abs(r-R*.55))*(1.-age)*.5, dot_ = smoothstep(.13,.05,r)*(1.-age*.6), a = (ring+in2+dot_)*v*step(r,1.);
  o = vec4((col+dot_*.4)*a, a*.4); }`;

/** Where, how high (0 to 1), which colour. */
export interface Column {
  p: V3;
  h: number;
  c: V3;
}
export interface Arc {
  a: V3;
  b: V3;
  w: number;
  c: V3;
}
export interface Ring {
  p: V3;
  c: V3;
  r: number;
  at: number;
}
export interface View {
  lat: number;
  lon: number;
  zoom: number;
}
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
  /** Strength of the country colours, 0 to 1. */
  heatOn = 1;
  mono = 0;
  open = 1;
  iris = 1;
  time = 0;
  private gl!: WebGL2RenderingContext;
  private P!: WebGLProgram;
  private L!: WebGLProgram;
  private u: U = {};
  private lu: U = {};
  private rise: Record<
    'col' | 'arc' | 'ring',
    { p: WebGLProgram; u: U; vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number; a: number; on: boolean }
  > = {} as never;
  private heat = 0;
  /** Country index of every point of the map, for knowing what was clicked. */
  ids: { w: number; h: number; d: Uint8Array } | null = null;
  private nCity = 0;
  private vao!: WebGLVertexArrayObject;
  private none!: WebGLVertexArrayObject;
  private fade = 0;
  private mo = -1;
  private T: Record<string, WebGLTexture> = {};
  private size: Record<string, number> = { uAtlas: 3072, uEarth: 2048 };
  private has = new Set<string>();

  constructor(private cv: HTMLCanvasElement) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return;
    this.gl = gl;
    try {
      this.P = this.link(VERT, FRAG);
      this.L = this.link(LVERT, LFRAG);
      for (const [k, v, f, sizes] of [
        ['col', CVERT, CFRAG, [4, 4]],
        ['arc', AVERT, AFRAG, [4, 4, 4]],
        ['ring', RVERT, RFRAG, [4, 4]],
      ] as const) {
        const p = this.link(v, f),
          vao = gl.createVertexArray()!,
          buf = gl.createBuffer()!,
          step = sizes.length * 16;
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        sizes.forEach((n, i) => {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, n, gl.FLOAT, false, step, i * 16);
          gl.vertexAttribDivisor(i, 1);
        });
        gl.bindVertexArray(null);
        this.rise[k] = { p, u: {}, vao, buf, n: 0, a: 0, on: true };
      }
    } catch (e) {
      console.warn(e);
      return;
    }
    for (const [p, u] of [
      [this.P, this.u],
      [this.L, this.lu],
      ...Object.values(this.rise).map((x) => [x.p, x.u] as const),
    ] as const)
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
        const n = gl.getActiveUniform(p, i)!.name;
        u[n] = gl.getUniformLocation(p, n);
      }
    this.none = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    gl.useProgram(this.P);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const [i, [n, c]] of (
      [
        ['uAtlas', [0, 255, 255]],
        ['uIds', [0, 0, 0]],
        ['uEarth', [8, 14, 22]],
        ['uNight', [0, 0, 0]],
        ['uPal', [0, 0, 0]],
      ] as [string, number[]][]
    ).entries()) {
      const t = (this.T[n] = gl.createTexture()!);
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(this.u[n], i);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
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
  async load(name: 'uAtlas' | 'uEarth' | 'uNight', url: string, signal?: AbortSignal) {
    if (!this.ok) return;
    const r = await fetch(url, { signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const blob = await r.blob();
    if (blob.size < 3000) throw new Error('empty image');
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
      gl = this.gl;
    this.size[name] = bmp.width;
    gl.activeTexture(gl.TEXTURE0 + ['uAtlas', 'uIds', 'uEarth', 'uNight', 'uPal'].indexOf(name));
    gl.bindTexture(gl.TEXTURE_2D, this.T[name]);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp);
    bmp.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.has.add(name);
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
  /** The map of countries: a grey picture where each level is one country. Kept in memory too, to answer clicks. */
  async countries(url: string) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
      { width: w, height: h } = bmp,
      cv = new OffscreenCanvas(w, h),
      x = cv.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(bmp, 0, 0);
    bmp.close();
    const px = x.getImageData(0, 0, w, h).data,
      d = new Uint8Array(w * h);
    for (let i = 0; i < d.length; i++) d[i] = px[i * 4];
    this.ids = { w, h, d };
    if (!this.ok) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.T.uIds);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, d);
  }
  /** Index of the country under a point, 0 at sea. */
  under(lat: number, lon: number) {
    const m = this.ids;
    if (!m) return 0;
    const x = Math.floor((((((lon + 180) % 360) + 360) % 360) / 360) * m.w) % m.w,
      y = Math.max(0, Math.min(m.h - 1, Math.floor(((90 - lat) / 180) * m.h)));
    return m.d[y * m.w + x];
  }
  /** 256 colours, premultiplied RGBA: one per country index. */
  paint(rgba: Uint8Array<ArrayBuffer>) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.T.uPal);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
  }
  private fill(k: 'col' | 'arc' | 'ring', d: number[], n: number) {
    if (!this.ok) return;
    const gl = this.gl,
      r = this.rise[k];
    gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW);
    r.n = n;
  }
  setColumns(l: Column[]) {
    this.fill(
      'col',
      l.flatMap((x) => [...x.p, x.h, ...x.c, 0]),
      l.length,
    );
    if (this.ok) this.rise.col.a = 0;
  }
  setArcs(l: Arc[]) {
    this.fill(
      'arc',
      l.flatMap((x, i) => [...x.a, (i * 0.618) % 1, ...x.b, x.w, ...x.c, 0]),
      l.length,
    );
  }
  setRings(l: Ring[]) {
    this.fill(
      'ring',
      l.flatMap((x) => [...x.p, x.at, ...x.c, x.r]),
      l.length,
    );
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
    this.heat = ease(this.heat, this.heatOn, 0.08);
    this.mo = this.mo < 0 ? this.mono : ease(this.mo, this.mono, 0.09);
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
      ['uHeat', this.heat],
      ['uMono', this.mo],
      ['uT', this.time],
      ['uOpen', this.open],
      ['uIris', this.iris],
      ['uLod', has('uAtlas') ? lod('uAtlas') : 0],
      ['uLodE', has('uEarth') ? lod('uEarth') : 0],
    ] as const)
      gl.uniform1f(u[n], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.nCity && this.open > 0.98) {
      gl.useProgram(this.L);
      gl.bindVertexArray(this.vao);
      view(this.lu);
      gl.drawArrays(gl.POINTS, 0, this.nCity);
    }
    if (this.open > 0.98)
      for (const k of ['ring', 'arc', 'col'] as const) {
        const r = this.rise[k];
        r.a = ease(r.a, r.on && r.n ? 1 : 0, 0.07);
        if (!r.n || r.a <= 0) continue;
        gl.useProgram(r.p);
        gl.bindVertexArray(r.vao);
        view(r.u);
        gl.uniform1f(r.u.uT, this.time);
        gl.uniform1f(r.u.uA, r.a);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, k === 'arc' ? (ARC + 1) * 2 : 4, r.n);
      }
    return busy;
  }
}
