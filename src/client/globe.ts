// The Earth, as a globe or as a flat map: one full-screen triangle. The fragment shader draws the ground, the daylight,
// the countries and the flag of Algeria; four small programs add the city lights, the columns, the arcs and the rings.
// The flat map is a Miller projection: familiar, and it does not swell the poles as much as Mercator.
import { RAD, vec, dot, wrap, type V3, type City } from '../lib/geo';

/** Latitude to height on the flat map, and back. Both in radians. */
export const rise = (lat: number) => 1.25 * Math.asinh(Math.tan(0.8 * lat));
export const fall = (y: number) => 1.25 * Math.atan(Math.sinh(0.8 * y));

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uC, uV; uniform float uR, uRf, uPx, uLod, uLodE, uLodF, uFade, uMono, uT, uOpen, uHeat, uDz, uFlat; uniform vec2 uGeo;
uniform vec3 uX, uY, uZ, uSun;
uniform sampler2D uAtlas, uIds, uEarth, uNight, uPal;
out vec4 o;
const float PI = 3.14159265;
const vec3 VOID = vec3(.008,.040,.024), NIGHT = vec3(.014,.084,.050), ICE = vec3(.46,1.,.72), LAMP = vec3(1.,.74,.42);
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
// The colour of the country at one point of the map; blended over four points so that edges stay smooth close up.
vec4 T(ivec2 i, int w, int h){ return texelFetch(uPal, ivec2(int(texelFetch(uIds, ivec2((i.x+w)%w, clamp(i.y,0,h-1)), 0).r*255.+.5), 0), 0); }
vec4 heat(vec2 uv){ ivec2 z = textureSize(uIds, 0); if (z.x < 2) return vec4(0.); vec2 q = uv*vec2(z)-.5, f = fract(q); ivec2 i = ivec2(floor(q));
  return mix(mix(T(i,z.x,z.y),T(i+ivec2(1,0),z.x,z.y),f.x), mix(T(i+ivec2(0,1),z.x,z.y),T(i+ivec2(1,1),z.x,z.y),f.x), f.y); }
// Algeria wears its flag: green and white halves, red crescent and star, laid on the ground around 28° N, 1.65° E.
float isDz(ivec2 i, ivec2 z){ return abs(texelFetch(uIds, ivec2((i.x+z.x)%z.x, clamp(i.y,0,z.y-1)), 0).r*255.-uDz) < .5 ? 1. : 0.; }
float dz(vec2 uv){ ivec2 z = textureSize(uIds, 0); if (z.x < 2 || uDz < 1.) return 0.; vec2 q = uv*vec2(z)-.5, f = fract(q); ivec2 i = ivec2(floor(q));
  return mix(mix(isDz(i,z),isDz(i+ivec2(1,0),z),f.x), mix(isDz(i+ivec2(0,1),z),isDz(i+ivec2(1,1),z),f.x), f.y); }
vec3 flag(vec2 g, float w){                          // g in units of the crescent's radius
  vec3 c = mix(vec3(.0,.42,.215), vec3(.93,.95,.96), smoothstep(-w,w,g.x));
  float moon = smoothstep(w,-w,length(g)-1.)*smoothstep(-w,w,length(g-vec2(.2415,0.))-.8);
  vec2 s = g-vec2(.4045,0.); float a = atan(s.y,s.x), k = .2*PI, m = abs(mod(a+k,2.*k)-k), l = length(s);
  vec2 e = l*vec2(cos(m),sin(m))-vec2(.5,0.), n = vec2(sin(k*.5),cos(k*.5));
  float star = smoothstep(w,-w,dot(e,n));
  return mix(c, vec3(.86,.055,.17), max(moon,star)); }
// The ground at one point. z: how squarely it faces the reader (1 on the flat map); size: Earth radius in pixels.
vec3 ground(float lat, float lon, vec3 P, float z, float size, float lodE){
  vec2 uv = vec2(lon/(2.*PI)+.5, .5-lat/PI);
  float slant = log2(max(z,.08))*.5, dl = lodE-uLodE, px = uPx/size;
  vec3 A = textureLod(uAtlas, uv, max(0., uLod+dl-slant)).rgb;
  float coast = (A.r-.5)*240., border = A.g*120., kmpx = 6371.*px*mix(1.,cos(lat),uFlat)/max(z,.12), land = smoothstep(-.6,.6,coast/kmpx);
  vec3 e = textureLod(uEarth, uv, max(0., lodE-slant-.5)).rgb;
  float s = dot(P,uSun), day = smoothstep(-.12,.20,s), high = pow(clamp(s,0.,1.),.55);
  float lum = dot(e, vec3(.3,.59,.11));
  vec3 g = mix(vec3(lum), e, 1.12); g = pow(max(g,0.), vec3(1.22,1.15,1.06))*1.06;
  vec3 sun = g*(.16+.98*high);
  sun = mix(sun, sun*vec3(1.35,.86,.62), smoothstep(.22,.0,s)*day*.75);
  float raw = textureLod(uNight, uv, max(0., lodE-slant-.6)).r, lamp = smoothstep(.10,.95,raw);
  vec3 dark = g*vec3(.090,.165,.125) + LAMP*(lamp*1.15+pow(lamp,3.)*1.6)*(1.-lum*.45);
  vec3 c = mix(dark, sun, day);
  // Tactical view: green ground, amber cities, and light along the coasts so that the data burns through.
  float shelf = exp(-abs(coast)/(90.+kmpx*5.))*(1.-land);
  vec3 sea = vec3(.008,.044,.027) + vec3(.012,.190,.110)*shelf, soil = mix(vec3(.022,.150,.092), vec3(.150,.460,.300), clamp(lum*1.35,0.,1.));
  vec3 tac = mix(sea, soil, land)*(.72+.42*day) + LAMP*(smoothstep(.06,.8,raw)*.95+pow(lamp,3.)*.9)*(1.-.62*day)*mix(1.,1.25,uFlat);
  // A fine mesh of dots over the land.
  vec2 dt = fract(vec2(lon,lat)/RADN/1.25)-.5; float mesh = smoothstep(.34,.12,length(dt))*land*smoothstep(55.,18.,kmpx);
  tac += vec3(.10,.36,.23)*mesh*.30;
  c = mix(c, tac, uMono);
  float cs = (1.-smoothstep(.45,1.5,abs(coast)/kmpx))*smoothstep(80.,45.,kmpx), bd = (1.-smoothstep(.4,1.4,border/kmpx))*land*smoothstep(mix(17.,42.,uMono),mix(8.,18.,uMono),kmpx);
  vec4 ht = heat(uv)*uHeat; float rimc = exp(-min(border,abs(coast))/(26.+kmpx*3.));
  c = c*(1.-mix(.45,.72,uMono)*ht.a) + ht.rgb*(.20+.42*lum+.62*rimc+.10*sin(uT*1.3+lat*9.)*rimc);
  c = mix(c, ICE, cs*mix(mix(.40,.26,day),.62,uMono)); c = mix(c, ICE*.9+.1, bd*mix(mix(.28,.36,day),.36,uMono));
  float dm = dz(uv)*uHeat; if (dm > 0.){ vec2 g = vec2((lon/RADN-1.65)*.883, lat/RADN-28.)/4.7;
    vec3 F = flag(g, max(.02, kmpx/111.2/4.7)); F *= (.62+.30*day+.22*lum)*(1.+.035*sin(g.x*2.6-uT*1.5)); c = mix(c, F, dm*.94); }
  float ed = dm*(1.-smoothstep(1.,2.6,min(border,abs(coast))/kmpx)); c = mix(c, vec3(1.), ed*.80);
  vec2 gr = abs(fract(vec2(lon,lat)/RADN/10.+.5)-.5)*10.*111.2*vec2(cos(lat),1.); float grid = 1.-smoothstep(.5,1.6,min(gr.x,gr.y)/kmpx);
  return c + ICE*grid*.055*uMono;
}
vec3 globe(){
  vec2 p = (gl_FragCoord.xy-uC)/uR; float r = length(p), px = uPx/uR;
  vec3 col = mix(NIGHT, VOID, smoothstep(.1,.95,length((gl_FragCoord.xy-uC)/uV.y)));
  if (r > 1.){ vec2 g = gl_FragCoord.xy/uPx/3., i = floor(g); float q = hash(i); if (q > .9972) col += ICE*(.22+.25*sin(uT*(q*900.-896.)+q*4e3))*smoothstep(.5,.05,length(fract(g)-.5))*smoothstep(1.,1.5,r)*.6; }
  float sunside = dot(normalize(p.x*uX+p.y*uY+.001*uZ), uSun);
  col += ICE*(exp(-(r-1.)*15.)*.60+exp(-(r-1.)*4.5)*.13)*(.18+.82*smoothstep(-.5,.7,sunside))*step(1.,r)*uFade;
  if (r < 1.){
    float z = sqrt(1.-r*r); vec3 P = p.x*uX + p.y*uY + z*uZ;
    vec3 c = ground(asin(clamp(P.z,-1.,1.)), atan(P.y,P.x), P, z, uR, uLodE);
    float rim = pow(1.-z,2.6), day = smoothstep(-.12,.20,dot(P,uSun));
    c = mix(c, ICE*vec3(.55,1.,.78), rim*(.10+.72*day)*(1.-uMono*.45)); c *= 1.-.55*pow(1.-z,7.);
    col = mix(col, mix(vec3(.014,.034,.024), c, uFade), smoothstep(1.+px*.75, 1.-px*.75, r));
  }
  return col;
}
vec3 chart(){
  vec2 p = (gl_FragCoord.xy-uC)/uRf + uGeo; float lat = 1.25*atan(sinh(.8*p.y)), lon = p.x, cl = cos(lat);
  vec3 c = ground(lat, lon, vec3(cl*cos(lon), cl*sin(lon), sin(lat)), 1., uRf, uLodF);
  c = mix(vec3(.008,.040,.024), c, uFade);
  // A thin light crosses the map from west to east, then the edges fall into shadow.
  float x = gl_FragCoord.x/uV.x, w = fract(uT*.045)*1.5-.25, d = w-x; c += ICE*(d > 0. ? exp(-d*16.)*.085 : exp(d*400.)*.16)*uMono;
  vec2 q = gl_FragCoord.xy/uV-.5; return c*(1.-1.1*dot(q,q)*dot(q,q)*4.);
}
void main(){
  // From one to the other: the map opens as a disc over the globe, behind a line of light.
  vec3 col; float far = length((gl_FragCoord.xy-uC)/uV.x), at = uFlat*1.15, d = at-far;
  if (uFlat <= 0. || (uFlat < 1. && d < 0.)) col = globe(); else col = chart();
  if (uFlat > 0. && uFlat < 1.) col += ICE*(exp(-abs(d)*120.)*.9+exp(-abs(d)*22.)*.35);
  col = mix(VOID, col, uOpen);
  col += (hash(gl_FragCoord.xy+fract(uT)*61.)-.5)*.012;
  o = vec4(col,1.);
}`.replaceAll('RADN', RAD.toFixed(9));

/** Shared by the four layers: where a place falls on the screen, and whether the globe hides it. */
const PLACE = `precision highp float; uniform vec2 uC,uV,uGeo; uniform float uR,uRf,uPx,uT,uA,uFlat; uniform vec3 uX,uY,uZ;
bool flat_(){ return uFlat > .5; }
vec2 scr(vec3 P){ if (!flat_()) return uC+uR*vec2(dot(P,uX),dot(P,uY)); P = normalize(P);
  float x = atan(P.y,P.x)-uGeo.x; x -= 6.2831853*floor(x/6.2831853+.5); return uC+uRf*vec2(x, 1.25*asinh(tan(.8*asin(clamp(P.z,-.999,.999))))-uGeo.y); }
float seen(vec3 P){ if (flat_()) return 1.; vec2 q = vec2(dot(P,uX),dot(P,uY)); return dot(P,uZ) > 0. ? 1. : smoothstep(.985,1.01,length(q)); }
float near(){ return flat_() ? uRf/uPx/150. : uR/uPx/340.; }`;
const LVERT = `#version 300 es
${PLACE} uniform vec3 uSun; layout(location=0) in vec4 a; out float v;
void main(){ vec3 P=a.xyz; float z=dot(P,uZ), dusk = smoothstep(.02,-.14,dot(P,uSun)), tw = .8+.2*sin(uT*1.7+a.x*91.+a.y*47.);
  v = (flat_() ? .45+.55*dusk : dusk*smoothstep(0.,.25,z))*min(1.,.35+a.w*.22)*tw*uA;
  gl_Position=vec4(scr(P)/uV*2.-1.,0.,1.); gl_PointSize = (!flat_()&&z<0.)||v<=0. ? 0. : uPx*(1.0+a.w*.62)*(1.+.22*log2(max(1.,near()))); }`;
const LFRAG = `#version 300 es
precision mediump float; in float v; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*v; o=vec4(vec3(1.,.80,.50)*a,a*.5); }`;
// Columns of light on the globe, discs of light on the flat map. Height, or size, is the only thing that carries a value.
const CVERT = `#version 300 es
${PLACE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; out vec3 col; out float v;
void main(){ vec2 k = vec2(gl_VertexID&1, gl_VertexID>>1); float h = a.w*uA; col = b.rgb;
  if (flat_()){ q = k*2.-1.; v = uA; float R = uPx*(4.+a.w*52.)*clamp(pow(near(),.6),.75,2.6)*(.94+.06*sin(uT*2.2+a.x*40.)); gl_Position = vec4((scr(a.xyz)+q*R)/uV*2.-1.,0.,1.); return; } vec3 P = a.xyz*(1.+h*k.y);
  vec2 s0 = scr(a.xyz), s1 = scr(a.xyz*(1.+h)), d = s1-s0; float l = length(d); d = l > .5 ? d/l : vec2(0.,1.);
  float w = uPx*4.2*clamp(sqrt(uR/uPx/340.),.7,2.2);
  vec2 s = mix(s0,s1,k.y) + vec2(-d.y,d.x)*(k.x*2.-1.)*w + d*(k.y*2.-1.)*w;
  q = vec2(k.x*2.-1., mix(-w,l+w,k.y)/w); v = seen(P)*uA; gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const CFRAG = `#version 300 es
precision highp float; uniform float uFlat; in vec2 q; in vec3 col; in float v; out vec4 o;
void main(){ if (uFlat > .5){ float r = length(q), d = smoothstep(.24,.10,r), g = exp(-r*r*5.5)*smoothstep(1.,.7,r), e = smoothstep(.07,.0,abs(r-.56))*.35, s = (d+g*.55+e)*v; o = vec4((col+d*.55)*s, s*.5); return; }
  float core = smoothstep(.42,.18,abs(q.x)), halo = exp(-q.x*q.x*5.)*.42, foot = smoothstep(-1.,0.,q.y), up = clamp(q.y*.09,0.,1.);
  float a = (core*(.50+.5*up)+halo)*foot*v; o = vec4((col+core*up*.35)*a, a*.55); }`;
// Arcs: both ends are published by a source. A comet runs from origin to destination.
const ARC = 40;
const AVERT = `#version 300 es
${PLACE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out float t, side, v; out vec3 col; flat out float ph;
vec2 way(float k){ if (flat_()){ vec2 A = scr(a.xyz), B = scr(b.xyz); return mix(A,B,k)+vec2(0.,1.)*sin(3.14159*k)*length(B-A)*.24; }
   float w = acos(clamp(dot(a.xyz,b.xyz),-1.,1.)), n = max(sin(w),1e-3); vec3 P = (sin((1.-k)*w)*a.xyz+sin(k*w)*b.xyz)/n; return scr(normalize(P)*(1.+sin(3.14159*k)*(.04+.16*w))); }
float veil(float k){ if (flat_()) return 1.; float w = acos(clamp(dot(a.xyz,b.xyz),-1.,1.)), n = max(sin(w),1e-3); vec3 P = (sin((1.-k)*w)*a.xyz+sin(k*w)*b.xyz)/n; return seen(normalize(P)*(1.+sin(3.14159*k)*(.04+.16*w))); }
void main(){ t = float(gl_VertexID>>1)/${ARC.toFixed(1)}; side = float(gl_VertexID&1)*2.-1.; vec2 s = way(t), d = way(t+.01)-way(t-.01); d /= max(length(d),1e-3);
  s += vec2(-d.y,d.x)*side*uPx*(1.4+b.w*1.6); v = veil(t)*uA; col = c.rgb; ph = a.w; gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const AFRAG = `#version 300 es
precision highp float; uniform float uT; in float t, side, v; in vec3 col; flat in float ph; out vec4 o;
void main(){ float e = smoothstep(1.,.2,abs(side)), h = fract(uT*(.16+.08*ph)+ph*7.)*1.35, d = h-t; float com = d > 0. ? exp(-d*9.) : exp(d*90.);
  float a = e*(.10+com*.95)*v*smoothstep(0.,.03,t)*smoothstep(1.,.97,t); o = vec4((col+com*.45)*a, a*.4); }`;
// Rings lying on the ground: one event, or one country worth a look.
const RVERT = `#version 300 es
${PLACE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; out vec3 col; out float age, v;
void main(){ q = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; col = b.rgb; age = a.w < 0. ? fract(uT*.42-a.w) : (uT-a.w)/2.6;
  if (flat_()){ v = uA*step(0.,age)*step(age,1.); gl_Position = vec4((scr(a.xyz)+q*b.w*230.*uPx*clamp(pow(near(),.5),.8,2.))/uV*2.-1.,0.,1.); return; }
  vec3 e = normalize(cross(vec3(0.,0.,1.), a.xyz)+vec3(1e-5,0.,0.)), n = cross(a.xyz,e); float grow = b.w*max(.45,1./sqrt(max(1.,uR/uPx/340.)));
  vec3 P = a.xyz + (e*q.x+n*q.y)*grow; v = smoothstep(.02,.2,dot(a.xyz,uZ))*uA*step(0.,age)*step(age,1.); vec2 s = scr(P); gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const RFRAG = `#version 300 es
precision highp float; in vec2 q; in vec3 col; in float age, v; out vec4 o;
void main(){ float r = length(q), R = sqrt(age), w = max(fwidth(r)*1.6,.03); float ring = smoothstep(w,0.,abs(r-R*.96))*(1.-age), in2 = smoothstep(w,0.,abs(r-R*.55))*(1.-age)*.5, dot_ = smoothstep(.13,.05,r)*(1.-age*.6), a = (ring+in2+dot_)*v*step(r,1.);
  o = vec4((col+dot_*.4)*a, a*.4); }`;

// Missiles. One end only is on the ground, because one end only is known: the other fades into the sky.
const SHOT = 40;
const SVERT = `#version 300 es
${PLACE} layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; out float t, side, v; out vec3 col; flat out float h, up;
vec2 way(float k){ float n = 1.-k, l = c.x; if (flat_()){ vec2 B = scr(a.xyz); float H = uV.y*c.y; return n*n*(B+vec2(l*H*1.15,H*.92)) + 2.*n*k*(B+vec2(l*H*.30,H*.98)) + k*k*B; }
  vec3 e = normalize(cross(vec3(0.,0.,1.), a.xyz)+vec3(1e-5,0.,0.)), P = n*n*(a.xyz*(1.+c.y*1.5)+e*l*.7) + 2.*n*k*(a.xyz*(1.+c.y*1.1)+e*l*.12) + k*k*a.xyz; return scr(P); }
void main(){ t = float(gl_VertexID>>1)/${SHOT.toFixed(1)}; side = float(gl_VertexID&1)*2.-1.; float g = (uT-a.w)/c.z; up = b.w; h = up > .5 ? 1.-g*1.3 : g*1.3;
  vec2 s = way(t), d = way(min(1.,t+.02))-way(max(0.,t-.02)); d /= max(length(d),1e-3); float back = up > .5 ? t-h : h-t, near_ = exp(-pow(back*26.,2.));
  s += vec2(-d.y,d.x)*side*uPx*(1.5+2.2*exp(-max(back,0.)*3.)+2.2*near_)*c.w; v = uA*step(0.,g)*step(g,1.)*(flat_() ? 1. : smoothstep(.0,.22,dot(a.xyz,uZ))); col = b.rgb; gl_Position = vec4(s/uV*2.-1.,0.,1.); }`;
const SFRAG = `#version 300 es
precision highp float; in float t, side, v; in vec3 col; flat in float h, up; out vec4 o;
void main(){ float x = abs(side), core = smoothstep(.55,.10,x), halo = exp(-x*x*4.5), d = up > .5 ? t-h : h-t;
  float trail = d >= 0. ? exp(-d*2.7) : exp(d*170.), head = exp(-pow(d*34.,2.)), sky = smoothstep(.0,.30,t);
  float a = (trail*(core*.95+halo*.42)+head*(core*1.2+halo))*sky*v; o = vec4((col+core*(head*.9+trail*.22))*a, a*.45); }`;

/** A missile: where it touches the ground, when it leaves, how long it flies, which way it leans, and whether it goes up. */
export interface Shot {
  p: V3;
  c: V3;
  at: number;
  d: number;
  lean: number;
  high: number;
  w: number;
  up: boolean;
}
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
  /** Pixels per radian of the flat map at zoom 1. */
  wide = 150;
  /** 0: globe, 1: flat map. In between while one turns into the other. */
  flat = 0;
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
  /** Index of Algeria on the map of countries; 0 leaves the flag out. */
  flag = 0;
  time = 0;
  private gl!: WebGL2RenderingContext;
  private P!: WebGLProgram;
  private L!: WebGLProgram;
  private u: U = {};
  private lu: U = {};
  private rise: Record<
    'col' | 'arc' | 'ring' | 'shot',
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
        ['shot', SVERT, SFRAG, [4, 4, 4]],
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
    // The picture of the poster and the text come first.
    const r = await fetch(url, { signal, priority: 'low' });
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
  private fill(k: 'col' | 'arc' | 'ring' | 'shot', d: number[], n: number) {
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
  setShots(l: Shot[]) {
    this.fill(
      'shot',
      l.flatMap((x) => [...x.p, x.at, ...x.c, x.up ? 1 : 0, x.lean, x.high, x.d, x.w]),
      l.length,
    );
    if (this.ok) this.rise.shot.a = 1;
  }
  /** Earth radius on the screen for the view in use, in pixels. */
  get R() {
    return (this.flat > 0.5 ? this.wide : this.base) * this.view.zoom;
  }
  resize(w: number, h: number, cx: number, cy: number, base: number, wide = base) {
    Object.assign(this, { w, h, cx, cy, base, wide });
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
    if (this.flat > 0.5) {
      const x = this.cx + wrap(Math.atan2(p[1], p[0]) / RAD - this.view.lon) * RAD * this.R,
        y = this.cy - (rise(Math.asin(Math.max(-1, Math.min(1, p[2])))) - rise(this.view.lat * RAD)) * this.R;
      return { x, y, z: 1, vis: x > 0 && x < this.w && y > 0 && y < this.h };
    }
    const x = dot(p, this.X) * r,
      y = dot(p, this.Y) * r,
      z = dot(p, this.Z);
    return { x: this.cx + x * this.R, y: this.cy - y * this.R, z, vis: z > 0.02 || (r > 1 && x * x + y * y > 1) };
  }
  unproject(px: number, py: number) {
    if (this.flat > 0.5) {
      const lat = fall((this.cy - py) / this.R + rise(this.view.lat * RAD)) / RAD;
      return Math.abs(lat) > 89 ? null : { lat, lon: wrap(this.view.lon + (px - this.cx) / this.R / RAD) };
    }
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
      R = this.base * this.view.zoom * k,
      F = this.wide * this.view.zoom * k,
      geo = [wrap(this.view.lon) * RAD, rise(this.view.lat * RAD)] as const,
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
        gl.uniform1f(q.uRf, F);
        gl.uniform1f(q.uFlat, this.flat);
        gl.uniform2f(q.uGeo, ...geo);
        gl.uniform1f(q.uT, this.time);
        gl.uniform1f(q.uPx, k);
        gl.uniform3f(q.uX, ...this.X);
        gl.uniform3f(q.uY, ...this.Y);
        gl.uniform3f(q.uZ, ...this.Z);
        if (q.uSun) gl.uniform3f(q.uSun, ...this.sun);
      };
    const lod = (n: string, r = R) => Math.log2(this.size[n] / (2 * Math.PI * r));
    view(u);
    for (const [n, v] of [
      ['uFade', this.fade],
      ['uHeat', this.heat],
      ['uMono', this.mo],
      ['uOpen', this.open],
      ['uDz', this.flag],
      ['uLod', has('uAtlas') ? lod('uAtlas') : 0],
      ['uLodE', has('uEarth') ? lod('uEarth') : 0],
      ['uLodF', has('uEarth') ? lod('uEarth', F) : 0],
    ] as const)
      gl.uniform1f(u[n], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // The layers step aside while the map unrolls.
    const veil = Math.abs(2 * this.flat - 1) ** 3;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.nCity && this.open > 0.98) {
      gl.useProgram(this.L);
      gl.bindVertexArray(this.vao);
      view(this.lu);
      gl.uniform1f(this.lu.uA, veil);
      gl.drawArrays(gl.POINTS, 0, this.nCity);
    }
    if (this.open > 0.98)
      for (const k of ['ring', 'arc', 'col', 'shot'] as const) {
        const r = this.rise[k];
        r.a = ease(r.a, r.on && r.n ? 1 : 0, 0.07);
        if (!r.n || r.a <= 0) continue;
        gl.useProgram(r.p);
        gl.bindVertexArray(r.vao);
        view(r.u);
        gl.uniform1f(r.u.uA, r.a * veil);
        gl.drawArraysInstanced(
          gl.TRIANGLE_STRIP,
          0,
          k === 'arc' ? (ARC + 1) * 2 : k === 'shot' ? (SHOT + 1) * 2 : 4,
          r.n,
        );
      }
    return busy;
  }
}
