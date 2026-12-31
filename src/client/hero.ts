/**
 * The poster of the home page: the guardian, the flag on his back, Algiers at night.
 * The flag is a real piece of fabric computed at each picture, drawn from the exact file of the flag.
 * The place of each thing comes from the style sheet: the page keeps its layout with or without this scene.
 */
import { GUARDIAN, GUARDIAN_S, NARROW } from '../lib/poster';
import { Cloth, weave, type Pin } from './cloth';
import { $, calm, resized } from './lib/dom';

const HEAD = `#version 300 es
precision highp float;`,
  QUAD = `${HEAD}
in vec2 a; uniform vec4 uBox; uniform vec2 uSize; out vec2 uv; out vec2 px;
void main(){ uv=a; px=uBox.xy+a*uBox.zw; vec2 c=px/uSize*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }`,
  NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`,
  // Night, stars, two beams rising from the memorial, the bay with its lights and its water.
  CITY = `${HEAD}
in vec2 uv; in vec2 px; uniform vec2 uSize; uniform vec4 uCity; uniform sampler2D uTex; uniform float uT, uOn; uniform vec2 uM; out vec4 o;
${NOISE}
float beam(vec2 p, vec2 a, float ang, float w){ vec2 d=p-a; float c=cos(ang),s=sin(ang); float y=-(d.x*s+d.y*c)*-1.; y=dot(d,vec2(s,-c)); float x=abs(dot(d,vec2(c,s)));
 float k=w*(1.+y*.0035); return step(0.,y)*exp(-pow(x/k,2.))*exp(-y/(uSize.y*.8)); }
void main(){
 float y=px.y/uSize.y;
 vec3 c=mix(vec3(.004,.030,.028),vec3(.005,.070,.075),smoothstep(0.,.8,y));
 c+=vec3(.0,.085,.05)*noise(px*.004+vec2(uT*.02,uT*.012))*smoothstep(.95,.1,y)*(.5+.5*noise(px*.0016-uT*.01));
 vec2 g=px/3.; float st=hash(floor(g)); vec2 f=fract(g)-.5;
 c+=step(.9972,st)*smoothstep(.5,.05,length(f))*(.35+.3*sin(uT*.35+st*900.))*smoothstep(.75,.2,y);
 vec2 q=(px-uCity.xy-uM*vec2(5.,2.))/uCity.zw;
 float sea=smoothstep(.62,.68,q.y)*smoothstep(.62,.5,q.x);
 vec2 w=q; w.x+=sea*(sin(q.y*420.+uT*1.7)+sin(q.y*190.-uT*1.1+q.x*20.))*.0011;
 w=clamp(w,.001,.999); vec3 t=texture(uTex,w).rgb; float wide=dot(textureLod(uTex,w,3.5).rgb,vec3(.5,.4,.1));
 float lit=smoothstep(.10,.45,dot(t,vec3(.5,.4,.1))-wide);
 t=pow(t,vec3(1.12))*1.08; t*=1.+lit*.55*sin(uT*.8+noise(q*vec2(210.,80.))*30.);
 t=mix(t,t*vec3(.80,1.04,.96),.55);
 float on=smoothstep(.0,.34,q.y)*step(0.,q.x)*step(q.x,1.)*smoothstep(0.,.10,q.x);
 vec3 land=vec3(.003,.018,.014);
 c=mix(c,t,on*smoothstep(1.0,.97,q.y)); c=mix(c,land,smoothstep(.97,1.0,q.y));
 vec2 top=uCity.xy+uCity.zw*vec2(.878,.13)+uM*vec2(5.,2.);
 float b=beam(px,top,-.30+.10*sin(uT*.21),9.)+beam(px,top,.16+.12*sin(uT*.17+2.),9.);
 c+=b*vec3(.34,.86,.60)*.34*uOn; c+=vec3(1.,.72,.38)*.22*exp(-length((px-top-vec2(0.,uCity.w*.18))/vec2(70.,90.)))*uOn;
 c*=1.-.55*smoothstep(.72,1.,y);
 o=vec4(c+(hash(px+uT)-.5)*.012,1.); }`,
  // The planet at night: land, cities, air, and a net of light over it.
  ORB = `${HEAD}
in vec2 uv; uniform sampler2D uDay, uNight; uniform float uT, uOn, uHas; uniform vec2 uM; out vec4 o;
${NOISE}
void main(){
 vec2 p=(uv*2.-1.)*1.28; float r2=dot(p,p), r=sqrt(r2);
 vec3 air=vec3(.10,.95,.58); float halo=exp(-max(r-1.,0.)*9.)*step(.98,r)*(.62+.38*(-p.y));
 vec4 c=vec4(air*halo*.55,0.);
 if(r<1.){ float z=sqrt(1.-r2); vec3 n=vec3(p.x,-p.y,z); float t=.42; n=vec3(n.x,n.y*cos(t)+n.z*sin(t),n.z*cos(t)-n.y*sin(t));
  float la=asin(clamp(n.y,-1.,1.)), lo=atan(n.x,n.z)+.10+uT*.035+uM.x*.05; vec2 e=vec2(fract(lo/6.28318+.5),.5-la/3.14159);
  vec3 d=textureLod(uDay,e,1.).rgb*uHas, l=textureLod(uNight,e,0.).rgb*uHas; float g=dot(d,vec3(.3,.5,.2)), land=smoothstep(-.02,.06,d.g+d.r-d.b*1.25);
  vec3 s=mix(vec3(.004,.045,.050),vec3(.02,.20,.125)*(.55+g*1.8),land);
  s+=pow(l,vec3(1.25))*vec3(1.5,1.25,.75)*1.5;
  float k=30.; vec2 m=vec2(lo*cos(la)*k/3.14159*2.4,la*k/3.14159*2.4); vec2 h=abs(fract(m)-.5); float dots=smoothstep(.16,.05,length(h));
  s+=dots*land*vec3(.08,.62,.38)*.75;
  float a2=pow(1.-z,2.6); s+=air*a2*.95; s*=.55+.55*smoothstep(-.8,.9,p.x*.45-p.y);
  float pass=fract(uT*.045)*2.6-1.3; s+=air*.22*exp(-pow((p.y-pass)*9.,2.));
  c=vec4(s,1.)*smoothstep(1.,.985,r)+c*smoothstep(.985,1.,r); }
 o=c*uOn*mix(1.,.34,smoothstep(.30,.74,uv.y)); }`,
  // Rings of the sight behind the shoulders.
  RING = `${HEAD}
in vec2 uv; uniform float uT, uOn; out vec4 o;
float ring(float r,float a,float b){ return smoothstep(b,b*.35,abs(r-a)); }
void main(){ vec2 p=uv*2.-1.; float r=length(p), a=atan(p.y,p.x); float s=0.;
 s+=ring(r,.93,.004)*.55;
 s+=ring(r,.86,.013)*step(.42,fract((a+uT*.10)/6.28318*3.))*.8;
 s+=ring(r,.80,.018)*step(.5,fract((a-uT*.05)/6.28318*90.))*.42;
 s+=ring(r,.68,.004)*.5+ring(r,.64,.012)*step(.72,fract((a-uT*.16)/6.28318*4.))*.8;
 float q=mod(a-uT*.35,6.28318); s+=smoothstep(.93,.70,r)*step(.68,r)*exp(-q*2.2)*.24;
 vec3 c=mix(vec3(.10,.95,.56),vec3(.75,1.,.88),ring(r,.86,.01));
 o=vec4(c*s*.46*uOn*smoothstep(1.,.9,r),0.); }`,
  CLOTH_V = `${HEAD}
in vec3 p; in vec3 n; in vec2 t; uniform vec4 uBot; uniform vec2 uSize; uniform vec2 uM; out vec3 N; out vec3 P; out vec2 T;
void main(){ N=n; P=p; T=t; float d=1./(1.-p.z*.34); vec2 c=vec2(.52,.42); vec2 q=c+(p.xy-c)*d; vec2 px=uBot.xy+q*uBot.zw+uM*vec2(4.,2.)*(p.z-.6);
 vec2 k=px/uSize*2.-1.; gl_Position=vec4(k.x,-k.y,-p.z*.4,1.); }`,
  CLOTH_F = `${HEAD}
in vec3 N; in vec3 P; in vec2 T; uniform sampler2D uTex, uRel; uniform float uT, uOn; out vec4 o;
void main(){ vec3 n=normalize(N); if(n.z<0.) n=-n;
 vec3 c=texture(uTex,T).rgb; c=c*c;
 vec3 key=normalize(vec3(-.74,-.46,.52)), rim=normalize(vec3(.85,-.25,.25)), v=vec3(0,0,1);
 float d=dot(n,key), w=max(0.,(d+.32)/1.32), thru=max(0.,-d)*.18;
 float fold=smoothstep(.15,.95,n.z);
 vec3 h=normalize(key+v); float sh=pow(max(0.,dot(n,h)),26.)*.30, satin=pow(1.-n.z,3.)*.35;
 float grain=.97+.03*sin(T.x*2100.)*sin(T.y*1400.);
 vec3 s=c*(.17+1.36*w*w+thru)*mix(.42,1.,fold)*grain;
 s+=c*max(0.,dot(n,rim))*vec3(.55,.9,.75)*.42 + vec3(1.)*sh*(.35+c)*.55 + c*satin*.5;
 vec2 b=P.xy+vec2(-.035,-.03); float shade=(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.)?textureLod(uRel,b,3.).r:0.;
 s*=1.-.62*smoothstep(.05,.75,shade);
 float hem=smoothstep(0.,.006,min(min(T.x,1.-T.x),min(T.y,1.-T.y)*.66)); s*=.72+.28*hem;
 s=s/(1.+s*.16); o=vec4(sqrt(max(s,0.)),1.)*uOn; }`,
  // The guardian: he breathes, looks towards the pointer, his lights run along the armour.
  BOT = `${HEAD}
in vec2 uv; uniform sampler2D uTex, uRel; uniform float uT, uOn, uUp; uniform vec2 uM; out vec4 o;
void main(){ vec2 q=uv; float r=texture(uRel,q).r;
 float head=smoothstep(.30,.17,q.y); float in_=sin(uT*.95)*.5+.5;
 q.x-=uM.x*(.0055*r+.0065*head)*-1.*-1.; q.y-=uM.y*(.003*r+.002*head);
 float chest=smoothstep(.95,.45,q.y); q.y+=chest*in_*.0042; q.x+=(q.x-.56)*-.0052*in_*smoothstep(.16,.0,abs(q.y-.46))*1.;
 vec4 c=texture(uTex,q); vec3 g=texture(uRel,q).rgb; float a=c.a*smoothstep(0.,.002,min(q.x,1.-q.x));
 float e=1./1024.; float gx=texture(uRel,q+vec2(8.*e,0.)).r-texture(uRel,q-vec2(8.*e,0.)).r, gy=texture(uRel,q+vec2(0.,8.*e)).r-texture(uRel,q-vec2(0.,8.*e)).r;
 vec3 n=normalize(vec3(-gx*7.,-gy*7.,1.)); float lum=dot(c.rgb,vec3(.3,.6,.1));
 vec3 l=c.rgb*mix(vec3(.80,.94,.90),vec3(1.05),lum);
 l*=.66+.42*max(0.,dot(n,normalize(vec3(-.4+uM.x*.7,-.6+uM.y*.4,.7))));
 l+=pow(max(0.,n.x),2.)*vec3(.10,.55,.34)*(.12+lum)*.42;
 l+=pow(max(0.,-n.x),2.)*vec3(.55,.75,.70)*(.1+lum)*.18;
 float band=(q.x+q.y*.42)-(fract(uT/9.)*3.4-.7); l+=exp(-pow(band*13.,2.))*lum*vec3(.75,1.,.9)*.4;
 float run=.62+.38*sin(q.y*15.-uT*1.5); l+=g.g*vec3(.12,1.,.55)*(.30+.75*run)*uOn;
 l+=g.b*vec3(.30,1.,.62)*(.85+.25*sin(uT*1.1))*uOn;
 l*=mix(.18,1.,uUp); l*=1.-.35*smoothstep(.72,1.,q.y);
 a*=smoothstep(1.,.965,uv.y);
 o=vec4(l*a,a); }`,
  DUST_V = `${HEAD}
in vec4 a; uniform vec2 uSize; uniform float uT, uD; uniform vec2 uM; out float k; out float w;
void main(){ float z=a.z; float y=fract(a.y-uT*(.006+.016*z)); float x=fract(a.x+sin(uT*.11+a.w*6.28)*.02+uT*.004*(z-.3));
 vec2 c=vec2(x,y)*2.-1.; c+=uM*z*.012; gl_Position=vec4(c.x,-c.y,0.,1.); k=(.18+.6*z)*smoothstep(0.,.15,y)*smoothstep(1.,.75,y)*(.6+.4*sin(uT*.5+a.w*40.)); w=a.w; gl_PointSize=(1.4+3.4*z*z)*uD; }`,
  DUST_F = `${HEAD}
in float k; in float w; uniform float uOn; out vec4 o;
void main(){ float r=length(gl_PointCoord-.5); vec3 c=w>.93?vec3(1.,.25,.30):w>.6?vec3(.9,1.,.95):vec3(.16,.92,.54); o=vec4(c*k*smoothstep(.5,.05,r)*uOn*.6,0.); }`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const box = $('#hero');
if (box)
  start(box).catch((e: unknown) => {
    box.classList.add('flat');
    console.warn(`poster: ${e instanceof Error ? e.message : 'not drawn'}`);
  });

async function start(host: HTMLElement) {
  const cv = $<HTMLCanvasElement>('canvas', host)!,
    gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return void host.classList.add('flat');
  const make = (vs: string, fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [k, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(k)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    for (const [i, n] of ['a', 'p', 'n', 't'].entries()) gl.bindAttribLocation(p, n === 'a' ? 0 : i - 1, n);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const why = gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s));
      throw new Error(`${why} ${gl.getProgramInfoLog(p)}`);
    }
    const u: Prog['u'] = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const n = gl.getActiveUniform(p, i)!.name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  };
  const tex = (unit: number, src: TexImageSource | null, mip = true) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (mip && src) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip && src ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const get = async (u: string, priority: RequestPriority = 'auto') => {
    const r = await fetch(u, { priority });
    if (!r.ok) throw new Error(`${r.status}`);
    return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none' });
  };
  const narrow = matchMedia(NARROW).matches;
  const [bot, rel, city, flag] = await Promise.all([
    get(narrow ? GUARDIAN_S : GUARDIAN),
    get('/hero/relief.webp'),
    get(narrow ? '/hero/algiers-s.webp' : '/hero/algiers.webp'),
    banner(),
  ]);
  tex(0, bot);
  tex(1, rel);
  tex(2, city);
  tex(3, flag);
  const soft = gl.getExtension('EXT_texture_filter_anisotropic');
  if (soft) gl.texParameterf(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  tex(4, null);
  tex(5, null);
  let has = 0;
  // The planet comes after: the poster does not wait for it.
  void Promise.all([get('/data/earth-s.webp', 'low'), get('/data/night.webp', 'low')]).then(
    ([d, n]) => {
      tex(4, d);
      tex(5, n);
      has = 1;
      if (calm) draw(0);
    },
    () => {},
  );

  const city_ = make(QUAD, CITY),
    orb = make(QUAD, ORB),
    ring = make(QUAD, RING),
    man = make(QUAD, BOT),
    dust = make(DUST_V, DUST_F),
    silk = make(CLOTH_V, CLOTH_F);
  const flat = gl.createVertexArray();
  gl.bindVertexArray(flat);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const grains = 90,
    motes = gl.createVertexArray();
  gl.bindVertexArray(motes);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    Float32Array.from({ length: grains * 4 }, (_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1).map(Math.abs),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  // ── the flag: green on the shoulders, white and the emblem in the wind ──
  const small = matchMedia('(max-width: 900px)').matches,
    c = cape(small);
  const mesh = gl.createVertexArray(),
    pb = gl.createBuffer(),
    nb = gl.createBuffer(),
    tris = weave(c.nx, c.ny);
  gl.bindVertexArray(mesh);
  for (const [loc, b, d] of [
    [0, pb, c.p],
    [1, nb, c.n],
  ] as const) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    Float32Array.from({ length: c.nx * c.ny * 2 }, (_, i) =>
      i % 2 ? Math.floor(i / 2 / c.nx) / (c.ny - 1) : ((i / 2) % c.nx) / (c.nx - 1),
    ),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tris, gl.STATIC_DRAW);

  // ── places, read from the page ──
  let W = 1,
    H = 1,
    D = 1,
    man_ = [0, 0, 1, 1],
    orb_ = [0, 0, 1, 1],
    ring_ = [0, 0, 1, 1],
    bay = [0, 0, 1, 1];
  const place = () => {
    const o = host.getBoundingClientRect(),
      of = (q: string) => {
        const b = $(q, host)!.getBoundingClientRect();
        return [b.left - o.left, b.top - o.top, b.width, b.height];
      };
    W = o.width;
    H = o.height;
    D = Math.min(devicePixelRatio || 1, W > 1500 ? 1.5 : 2) * keen;
    cv.width = Math.round(W * D);
    cv.height = Math.round(H * D);
    man_ = of('.man');
    orb_ = of('.orb');
    ring_ = of('.sight');
    bay = of('.bay');
  };

  let mx = 0,
    my = 0,
    tx = 0,
    ty = 0,
    seen = true,
    last = 0,
    age = 0,
    going = false,
    born = performance.now(),
    slow = 0,
    keen = 1,
    rests = 0;
  place();
  const quad = (g: Prog, b: number[], more?: () => void) => {
    gl.useProgram(g.p);
    gl.uniform4f(g.u.uBox, b[0], b[1], b[2], b[3]);
    gl.uniform2f(g.u.uSize, W, H);
    gl.uniform1f(g.u.uT, age);
    if (g.u.uM) gl.uniform2f(g.u.uM, mx, my);
    if (g.u.uOn) gl.uniform1f(g.u.uOn, lit(0.5, 1.6));
    more?.();
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const lit = (from: number, long: number) => {
    if (calm) return 1;
    const k = Math.min(1, Math.max(0, ((performance.now() - born) / 1000 - from) / long));
    return k * k * (3 - 2 * k);
  };
  function draw(dt: number) {
    if (dt) c.run(dt);
    mx += (tx - mx) * Math.min(1, dt * 3.2);
    my += (ty - my) * Math.min(1, dt * 3.2);
    gl!.viewport(0, 0, cv.width, cv.height);
    gl!.disable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);
    gl!.bindVertexArray(flat);
    quad(city_, [0, 0, W, H], () => {
      gl!.uniform1i(city_.u.uTex, 2);
      gl!.uniform4f(city_.u.uCity, bay[0], bay[1], bay[2], bay[3]);
    });
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    quad(orb, [orb_[0] + mx * 3, orb_[1] + my * 2, orb_[2], orb_[3]], () => {
      gl!.uniform1i(orb.u.uDay, 4);
      gl!.uniform1i(orb.u.uNight, 5);
      gl!.uniform1f(orb.u.uHas, has);
    });
    quad(ring, ring_);
    // Fabric
    gl!.bindVertexArray(mesh);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, pb);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, c.p);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, nb);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, c.n);
    gl!.clear(gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.useProgram(silk.p);
    gl!.uniform4f(silk.u.uBot, man_[0], man_[1], man_[2], man_[3]);
    gl!.uniform2f(silk.u.uSize, W, H);
    gl!.uniform2f(silk.u.uM, mx, my);
    gl!.uniform1i(silk.u.uTex, 3);
    gl!.uniform1i(silk.u.uRel, 1);
    gl!.uniform1f(silk.u.uOn, lit(0, 0.9));
    gl!.drawElements(gl!.TRIANGLES, tris.length, gl!.UNSIGNED_SHORT, 0);
    gl!.disable(gl!.DEPTH_TEST);
    gl!.bindVertexArray(flat);
    quad(man, [man_[0] + mx * 5, man_[1] + my * 3, man_[2], man_[3]], () => {
      gl!.uniform1i(man.u.uTex, 0);
      gl!.uniform1i(man.u.uRel, 1);
      gl!.uniform1f(man.u.uUp, lit(0, 1.1));
      gl!.uniform1f(man.u.uOn, lit(0.7, 1.4));
    });
    gl!.bindVertexArray(motes);
    gl!.useProgram(dust.p);
    gl!.uniform1f(dust.u.uT, age + 40);
    gl!.uniform1f(dust.u.uD, D);
    gl!.uniform2f(dust.u.uM, mx, my);
    gl!.uniform1f(dust.u.uOn, lit(0.6, 2));
    gl!.drawArrays(gl!.POINTS, 0, small ? 40 : grains);
  }
  const loop = (now: number) => {
    if (!seen || document.hidden) return void (going = false);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    // A machine that cannot follow gets a lighter picture, then pauses between two pictures: the page stays quick to use
    // and the flag never stops. Full pace is tried again now and then, in case only the start was slow.
    slow = !rests && now - last > 45 ? slow + Math.min(8, (now - last) / 45) : Math.max(0, slow - 0.5);
    last = now;
    if (slow > 24) {
      slow = 0;
      if (keen < 0.6) {
        born = -1e5;
        rests = 40;
      } else {
        keen *= 0.7;
        place();
      }
    }
    age += dt;
    draw(dt);
    if (rests) (rests--, setTimeout(requestAnimationFrame, 250, loop));
    else requestAnimationFrame(loop);
  };
  const wake = () => {
    if (going || calm || !seen || document.hidden) return;
    going = true;
    last = performance.now();
    requestAnimationFrame(loop);
  };
  resized(host, () => {
    place();
    if (!going) draw(0);
  });
  if (calm) age = 12;
  draw(0);
  host.classList.add('on');
  if (calm) return;
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  }).observe(host);
  document.addEventListener('visibilitychange', wake);
  host.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = Math.min(1, e.clientY / Math.max(1, H)) * 2 - 1;
    },
    { passive: true },
  );
  host.addEventListener('pointerleave', () => (tx = ty = 0));
  cv.addEventListener('webglcontextlost', () => host.classList.remove('on'));
  wake();
}

/** The flag of the site, drawn from its own file. */
async function banner() {
  const src = new Image();
  src.src = '/flag-dz.svg';
  await src.decode();
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 1024;
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** The flag tied to his shoulders and to his back; the green side flies in the wind, on the left of the picture. */
function cape(small: boolean) {
  const nx = 61,
    ny = 41,
    w = small ? 1.05 : 1.12,
    h = (w * 2) / 3,
    held = 47,
    u0 = held / (nx - 1),
    pins: Pin[] = [];
  // Along the shoulders the edge is gathered: that is where the folds are born.
  for (let i = held; i < nx; i++) {
    const k = (i - held) / (nx - 1 - held);
    pins.push({ i, x: 0.2 + 0.52 * k, y: 0.27 + 0.03 * k, z: -0.12 + 0.02 * Math.sin(k * 25) });
  }
  for (let j = 4; j < ny; j += 4)
    pins.push({ i: j * nx + held, x: 0.19 + j * 0.0016, y: 0.27 + (j / (ny - 1)) * h * 0.93, z: -0.12 });
  const c = new Cloth(
    nx,
    ny,
    w,
    h,
    (u, v) => [
      u < u0 ? 0.2 - (u0 - u) * w * 0.96 : 0.2 + ((u - u0) / (1 - u0)) * 0.52,
      0.27 + v * h * 0.94,
      -0.12 + 0.05 * Math.sin((u0 - u) * 16 + v * 3) * Math.max(0, u0 - u),
    ],
    pins,
    (x, y, t) => {
      const gust = 0.9 + 0.16 * Math.sin(t * 0.43) + 0.1 * Math.sin(t * 1.13 + 1.7);
      return [
        -2.95 * gust,
        -0.75 * gust + 0.3 * Math.sin(t * 1.9 - x * 3.1),
        3.6 * Math.sin(t * 3.9 + x * 9.4 + y * 2.1) + 1.2 * Math.sin(t * 1.9 + y * 4.3 + x * 2.6),
      ];
    },
    0.62,
  );
  for (let i = 0; i < 150; i++) {
    c.step(1 / 60);
    if (i % 2) c.normals();
  }
  c.normals();
  return c;
}
