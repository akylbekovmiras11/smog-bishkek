// 3D-сцена: настоящие границы районов, здания, улицы и рельеф. 1 единица = 1 км, x — восток, z — юг.
import * as T from 'three';
import type { DistrictId, Geo, RGB, SceneData, Sensor } from './types';

export type ScenePoint = Sensor & { c: RGB };
type Placed = ScenePoint & { p: [number, number, number] };
type Uniforms = Record<string, T.IUniform>;
interface Callbacks { pick(id: DistrictId): void; hover(id: DistrictId | null, x: number, y: number, s: ScenePoint | null): void; frame(progress: number): void }
interface Item { d: Geo['districts'][number]; g: T.Group; top: T.Group; body: T.Mesh; sm: T.Points; sens: Placed[]; u: { uC: T.IUniform<T.Color>; uH: T.IUniform<number>; uSel: T.IUniform<number>; uData: T.IUniform<number> }; h: number; pm: number | null; hover: number; sel: number; col: T.Color; to: T.Color }
export type CityScene = ReturnType<typeof createScene>;
T.ColorManagement.enabled = false;

const SMOG = `
uniform float uDens; uniform float uRed;
vec3 fogCol(float h){ return mix(vec3(.225,.25,.285), vec3(.50,.165,.125), clamp(uRed*exp(-max(h,0.)*.42),0.,1.)); }
float fogAmt(vec3 w){
  vec3 v=w-cameraPosition; float d=length(v), k=.55, y0=max(cameraPosition.y,0.);
  float dy=v.y; float t=abs(dy)<.02?1.:(1.-exp(-k*dy))/(k*dy);
  return 1.-exp(-uDens*d*exp(-k*y0)*t);
}
vec3 smog(vec3 c, vec3 w){ return mix(c, fogCol(w.y), clamp(fogAmt(w),0.,.97)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`;

const BASE = .16;   // высота района: BASE + PM2.5 × per, где per подбирается так, чтобы самый грязный район был не выше 4,6 км
const ease = (a: number, b: number, dt: number, s: number) => a + (b - a) * (1 - Math.exp(-dt * s));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function createScene(canvas: HTMLCanvasElement, data: SceneData, cb: Callbacks) {
  const stopAll = new AbortController(), on = { signal: stopAll.signal };
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.setClearColor(0x080b10);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .05, 160);
  const U = { uDens: { value: .08 }, uRed: { value: .3 }, uTime: { value: 0 }, uStep: { value: .5 }, uB: { value: 4 } };
  const mat = (o: T.ShaderMaterialParameters) => new T.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });

  // Небо
  const sky = new T.Mesh(new T.SphereGeometry(120, 32, 20), mat({ side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 p; ${SMOG}
      void main(){ float h=max(p.y,0.); vec3 c=mix(vec3(.105,.135,.18), vec3(.031,.043,.063), smoothstep(0.,.45,h));
      c=mix(c, fogCol(h*22.), exp(-h*mix(16.,4.6,clamp(uDens*6.,0.,1.)))*.95);
      if(p.y<0.) c=mix(fogCol(0.), vec3(.031,.043,.063), smoothstep(0.,.25,-p.y));
      gl_FragColor=vec4(c,1.); }` }));
  scene.add(sky);

  // Равнина
  const ground = new T.Mesh(new T.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), mat({
    vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; ${SMOG}
      void main(){ vec2 g=abs(fract(w.xz/5.+.5)-.5)*5.; vec2 fw=fwidth(w.xz); vec2 l=1.-smoothstep(vec2(0.),fw*1.4,g);
      vec3 c=vec3(.040,.054,.076)+max(l.x,l.y)*.035*exp(-length(w.xz)*.05);
      gl_FragColor=vec4(smog(c,w),1.); }` }));
  ground.position.y = -.06; scene.add(ground);

  // Ала-Тоо
  { const t = data.terrain, g = new T.PlaneGeometry(1, 1, t.w - 1, t.h - 1), p = g.attributes.position, e = new Float32Array(t.w * t.h);
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) {
      const n = j * t.w + i, x = t.x0 + (t.x1 - t.x0) * i / (t.w - 1), y = t.y0 + (t.y1 - t.y0) * j / (t.h - 1), m = t.e[n] / 100;
      e[n] = m; p.setXYZ(n, x, Math.max(0, m - 1.05) * 1.75 * smooth((-y - 12) / 12) - .1, -y);
    }
    const ix = g.index!.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; }
    g.setAttribute('e', new T.BufferAttribute(e, 1)); g.computeVertexNormals();
    scene.add(new T.Mesh(g, mat({ side: T.DoubleSide,
      vertexShader: `attribute float e; varying float h; varying vec3 w,n; void main(){ h=e; n=normal; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float h; varying vec3 w,n; ${SMOG}
        void main(){ vec3 N=normalize(n); if(N.y<0.) N=-N; float l=max(dot(N,normalize(vec3(-.75,.45,-.35))),0.);
        float s=smoothstep(1.9,2.9,h+(N.y-.75)*1.4);
        vec3 c=mix(vec3(.062,.074,.092), vec3(.50,.565,.65), s)*(.24+1.05*l);
        gl_FragColor=vec4(smog(c,w),1.); }` })));
  }

  // Районы
  const SENS = { uShow: { value: 0 }, uPx: { value: 1 } };
  const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), D = {} as Record<DistrictId, Item>, IDS = data.districts.districts.map(d => d.id), picks: T.Mesh[] = [];
  for (const d of data.districts.districts) {
    const g = new T.Group(), top = new T.Group(); g.add(top); scene.add(g);
    const u = { uC: { value: new T.Color(.4, .4, .4) }, uH: { value: .05 }, uSel: { value: 0 }, uData: { value: 1 } };
    const shapes = d.rings.map(r => new T.Shape(r.map(([x, y]) => new T.Vector2(x, y))));
    const eg = new T.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const body = new T.Mesh(eg, mat({ uniforms: u, side: T.DoubleSide,
      vertexShader: `varying vec3 w,n; varying float y; void main(){ y=position.y; n=normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 w,n; varying float y; uniform vec3 uC; uniform float uH,uSel,uData,uStep; ${SMOG}
        void main(){ vec3 c;
          if(abs(n.y)>.5){ c=mix(vec3(.085,.108,.14), uC, .25+.13*uSel); }
          else { float l=.62+.38*abs(dot(normalize(n),normalize(vec3(.5,0.,-.85)))); float a=y*uH;
            float b=abs(fract((a-${BASE.toFixed(2)})/uStep+.5)-.5)*uStep; float ln=(1.-smoothstep(0.,max(fwidth(a)*1.3,.008),b))*step(${(BASE + .1).toFixed(2)},a)*uData;
            c=uC*(.14+.62*pow(y,1.6))*l*(1.+.35*uSel); c=mix(c,c*.25,ln*.75); c+=uC*.5*smoothstep(1.-.05/max(uH,.06),1.,y);
          }
          gl_FragColor=vec4(smog(c,w),1.); }` }));
    body.userData.id = d.id; g.add(body); picks.push(body);

    // Световой контур
    const vp: number[] = [], vy: number[] = [], ii: number[] = []; let o = 0;
    for (const r of d.rings) { for (const [x, y] of [...r, r[0]]) { vp.push(x, 0, -y, x, 1, -y); vy.push(0, 1); }
      for (let i = 0; i < r.length; i++) { const a = o + i * 2; ii.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } o += (r.length + 1) * 2; }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(vp, 3)); wg.setAttribute('v', new T.Float32BufferAttribute(vy, 1)); wg.setIndex(ii);
    const wall = new T.Mesh(wg, mat({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float v; varying float y; uniform float uSel; varying vec3 w; void main(){ y=v; vec4 p=modelMatrix*vec4(position.x,0.,position.z,1.); p.y+=v*(.32+.5*uSel); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying float y; varying vec3 w; uniform vec3 uC; uniform float uSel,uH; ${SMOG} void main(){ float a=pow(1.-y,2.6)*(.34+.5*uSel)*smoothstep(.04,.4,uH); gl_FragColor=vec4(uC*a*(1.-fogAmt(w)*.6),1.); }` }));
    wall.renderOrder = 3; top.add(wall);

    // Улицы
    const rp: number[] = []; for (const s of data.roads[d.id]) for (let i = 0; i + 3 < s.length; i += 2) rp.push(s[i] / 100, .012, -s[i + 1] / 100, s[i + 2] / 100, .012, -s[i + 3] / 100);
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
    top.add(new T.LineSegments(rg, mat({ transparent: true, depthWrite: false,
      vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 w; ${SMOG} void main(){ gl_FragColor=vec4(smog(vec3(1.,.80,.56),w),.5*pow(1.-fogAmt(w),3.)); }` })));

    // Здания
    const b = data.buildings[d.id], n = b.length / 6, A = new Float32Array(n * 4), B = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const q = i * 6; A.set([b[q] / 1000, -b[q + 1] / 1000, b[q + 2] / 1000, b[q + 3] / 1000], i * 4); B.set([b[q + 4] * Math.PI / 180, b[q + 5] / 1000, (i * .618) % 1], i * 3); }
    const ig = new T.InstancedBufferGeometry(); ig.index = box.index; ig.setAttribute('position', box.attributes.position); ig.setAttribute('normal', box.attributes.normal);
    ig.setAttribute('a', new T.InstancedBufferAttribute(A, 4)); ig.setAttribute('b', new T.InstancedBufferAttribute(B, 3)); ig.instanceCount = n;
    const bm = new T.Mesh(ig, mat({ uniforms: u,
      vertexShader: `attribute vec4 a; attribute vec3 b; uniform float uB; varying vec3 w,n; varying vec2 q; varying float s,hh; varying vec3 wn;
        void main(){ float c=cos(b.x), d=sin(b.x); vec2 p=position.xz*vec2(a.z,a.w); p=vec2(p.x*c+p.y*d, -p.x*d+p.y*c);
        vec2 m=normal.xz; wn=vec3(m.x*c+m.y*d, normal.y, -m.x*d+m.y*c); hh=b.y; s=b.z;
        q=vec2(abs(normal.x)>.5?position.z*a.w:position.x*a.z, position.y*b.y);
        vec4 o=modelMatrix*vec4(p.x+a.x, position.y*b.y*uB, p.y+a.y,1.); w=o.xyz; gl_Position=projectionMatrix*viewMatrix*o; }`,
      fragmentShader: `varying vec3 w,wn; varying vec2 q; varying float s,hh; uniform vec3 uC; uniform float uSel; ${SMOG}
        void main(){ float d=length(w-cameraPosition); float l=.35+.65*max(dot(wn,normalize(vec3(-.6,.5,-.6))),0.);
          vec3 c=mix(vec3(.15,.175,.21),uC*.8,smoothstep(8.,20.,d)*(.45+.2*uSel))*l*(1.+smoothstep(8.,20.,d)*.9);
          if(wn.y<.5){ vec2 k=vec2(q.x/.0065, q.y/.0034); vec2 f=fract(k); float on=step(.66,hash(floor(k)+s*91.))*step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8);
            float near=1.-smoothstep(4.,11.,d); vec3 lamp=mix(vec3(1.,.74,.42),vec3(.8,.88,1.),step(.8,hash(floor(k.yx)+s)));
            c+=lamp*(on*near*.72+.10*(1.-near)*step(.3,s)); }
          gl_FragColor=vec4(smog(c,w),1.); }` }));
    bm.frustumCulled = false; top.add(bm);
    // Датчики
    const sm = new T.Points(new T.BufferGeometry(), mat({ uniforms: SENS, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: `attribute vec3 c; attribute float s; varying vec3 k; varying float q; uniform float uPx; void main(){ k=c; q=s; gl_PointSize=26.*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 k; varying float q; uniform float uShow,uTime; void main(){ float d=length(gl_PointCoord-.5)*26.; float r=mod(uTime*.45+q,1.); float a=smoothstep(4.6,3.6,d); float ring=smoothstep(1.4,0.,abs(d-4.-r*8.))*(1.-r)*.8; float e=smoothstep(6.2,5.2,d); vec3 c=mix(vec3(.03,.04,.06),mix(k,vec3(1.),.35),a); gl_FragColor=vec4(mix(k,c,e),max(e,ring)*uShow); }` }));
    sm.frustumCulled = false; sm.renderOrder = 7; sm.visible = false; top.add(sm);
    D[d.id] = { d, g, top, sm, sens: [], body, u, h: .05, pm: null, hover: 0, sel: 0, col: new T.Color(.4, .4, .4), to: new T.Color(.4, .4, .4) };
  }

  // Клубы смога
  const tex = (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n);
    const r = Array.from({ length: 4096 }, (_, i) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); });
    const v = (a: number, b: number) => { const i = Math.floor(a), j = Math.floor(b), f = smooth(a - i), g = smooth(b - j), k = (p: number, q: number) => r[((p & 63) + (q & 63) * 64)]; return mix(mix(k(i, j), k(i + 1, j), f), mix(k(i, j + 1), k(i + 1, j + 1), f), g); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, a = .5, q = 5 / n; for (let o = 0; o < 4; o++) { s += a * v(i * q + o * 9, j * q + o * 5); a *= .5; q *= 2; }
      const d = Math.hypot(i / n - .5, j / n - .5) * 2, m = Math.max(0, 1 - d), z = (j * n + i) * 4; im.data[z] = im.data[z + 1] = im.data[z + 2] = 255; im.data[z + 3] = 255 * Math.max(0, Math.min(1, smooth(m * 1.3) * (s * 1.9 - .42))); }
    x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
  const small = window.innerWidth < 700, NP = small ? 34 : 60, pg = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1), pa = new Float32Array(NP * 4);
  for (let i = 0; i < NP; i++) { const r = Math.sqrt((i + .5) / NP) * 14, t = i * 2.39996; pa.set([Math.cos(t) * r, .35 + ((i * .37) % 1) * 1.1, Math.sin(t) * r, 4.5 + ((i * .71) % 1) * 5], i * 4); }
  pg.index = quad.index; pg.setAttribute('position', quad.attributes.position); pg.setAttribute('uv', quad.attributes.uv); pg.setAttribute('a', new T.InstancedBufferAttribute(pa, 4)); pg.instanceCount = NP;
  const PU = { uT: { value: tex }, uA: { value: .3 }, uLift: { value: 0 } };
  const puffs = new T.Mesh(pg, mat({ uniforms: PU, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 a; uniform float uTime,uLift; varying vec2 v; varying float f; varying vec3 w; void main(){ v=uv; vec3 c=a.xyz; c.x=mod(c.x+uTime*.10+15.,30.)-15.; c.y=c.y*mix(.55,1.,step(.5,uLift))+uLift; f=smoothstep(15.,9.,length(c.xz));
      vec4 m=viewMatrix*vec4(c,1.); float r=a.x*3.+uTime*.012; vec2 p=position.xy; p=vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r)); m.xy+=p*a.w*vec2(1.25,.72); f*=smoothstep(1.2,4.5,-m.z); w=c; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 v; varying float f; varying vec3 w; uniform sampler2D uT; uniform float uA; ${SMOG} void main(){ float a=texture2D(uT,v).a*f*uA; gl_FragColor=vec4(fogCol(w.y*.8)*1.38+.03,a); }` }));
  puffs.frustumCulled = false; puffs.renderOrder = 5; scene.add(puffs);

  // Частицы сажи
  const N = small ? 260 : 520, sp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { const s = Math.sin(i * 12.9898) * 43758.5453; sp[i] = s - Math.floor(s); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const SU = { uP: { value: 1 }, uS: { value: .5 } };
  const soot = new T.Points(sg, mat({ uniforms: SU, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime,uP; varying float a; void main(){ vec3 s=vec3(8.,4.,8.); vec3 o=cameraPosition; vec3 p=position*s+vec3(uTime*.09,-uTime*.03,uTime*.04)+position.zxy*sin(uTime*.2)*.2; p=mod(p-o+s*.5,s)-s*.5+o; vec4 m=viewMatrix*vec4(p,1.); a=smoothstep(4.,2.,-m.z)*smoothstep(.2,.6,-m.z); gl_PointSize=uP*(1.2+position.x*2.2)/max(-m.z,.4)*1.6; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float a; uniform float uS; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.78,.70,.66,a*uS*smoothstep(.5,.15,d)); }` }));
  soot.frustumCulled = false; soot.renderOrder = 6; scene.add(soot);

  // Камера: из-под смога у центра города (0) к карте районов (1). Смотрим с севера на юг, на горы.
  const MAP = { az: 0, pol: .98, dist: 35 }, V = { ...MAP }, C = { ...MAP }, tgt = new T.Vector3(0, 0, 1.2), tc = tgt.clone();
  let per = .034, perTo = .034, prog = 0, pc = 0, pan = { x: 0, y: 0 }, px = 0, py = 0, mx = 0, my = 0, W = 1, H = 1, fx = true, still = false, run = false, last = 0, sel: DistrictId | null = null, avg: number | null = null, dirty = 9;
  const a = new T.Vector3(), b = new T.Vector3(), l = new T.Vector3(), l0 = new T.Vector3();

  function size() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; gl.setPixelRatio(Math.min(window.devicePixelRatio, fx ? 1.6 : 1)); gl.setSize(W, H, false); cam.aspect = W / H; SU.uP.value = gl.getPixelRatio(); dirty = 9; }
  function fit() { const w = W - Math.abs(pan.x) * 2, h = H - Math.abs(pan.y) * 2; return Math.max(1, 1.36 / Math.max(.3, w / h)); }
  function step(dt: number) {
    pc = still ? prog : ease(pc, prog, dt, 5); const k = smooth(pc);
    for (const m of ['az', 'pol', 'dist'] as const) C[m] = still ? V[m] : ease(C[m], V[m], dt, 6); tc.lerp(tgt, still ? 1 : 1 - Math.exp(-dt * 5));
    mx = ease(mx, px, dt, 3); my = ease(my, py, dt, 3);
    per = still ? perTo : ease(per, perTo, dt, 3); U.uStep.value = per * 15; SENS.uShow.value = smooth(pc * 4 - 3); SENS.uPx.value = gl.getPixelRatio();
    let max = 0, hs = 0;
    for (const id of IDS) { const o = D[id], s = id === sel ? 1 : 0; o.sel = still ? s : ease(o.sel, Math.max(s, o.hover * .55), dt, 8);
      const goal = mix(.03, (o.pm == null ? .05 : BASE + o.pm * per) + o.hover * .22, smooth(pc * 1.6 - .5)); o.h = still ? goal : ease(o.h, goal, dt, 4); max = Math.max(max, Math.abs(goal - o.h)); hs += o.h / 4;
      o.body.scale.y = o.h; o.top.position.y = o.h; o.u.uH.value = o.h; o.u.uSel.value = o.sel * k; o.u.uData.value = o.pm == null ? 0 : 1; o.col.lerp(o.to, still ? 1 : 1 - Math.exp(-dt * 4)); o.u.uC.value.copy(o.col); }
    const p = avg == null ? 20 : avg, q = Math.min(1, p / 170);
    U.uDens.value = still ? mix(.018 + .15 * q, .02 + .10 * q, k) : ease(U.uDens.value, mix(.018 + .15 * q, .02 + .10 * q, k), dt, 2); U.uRed.value = still ? .04 + .82 * smooth((p + 12) / 150) : ease(U.uRed.value, .04 + .82 * smooth((p + 12) / 150), dt, 2);
    PU.uA.value = mix(.26 + .74 * q, .05 + .50 * q, k); PU.uLift.value = mix(0, 1.1, k); SU.uS.value = mix(.25 + .5 * q, 0, k); U.uB.value = mix(3.4, 7, k);
    puffs.visible = soot.visible = fx;
    const f = fit(), R = C.dist * f, az = C.az;
    a.set(-1.3 + mx * .35, .5 - my * .1, -3.7); l0.set(.1 + mx * .12, .98, 4);
    tc.y = hs * .55; b.set(tc.x - Math.sin(az) * Math.sin(C.pol) * R, tc.y + Math.cos(C.pol) * R, tc.z - Math.cos(az) * Math.sin(C.pol) * R);
    cam.position.lerpVectors(a, b, k); cam.position.y += Math.sin(k * Math.PI) * 3; l.lerpVectors(l0, tc, k); cam.lookAt(l);
    cam.fov = mix(W < H ? 52 : 40, 38, k); cam.setViewOffset(W, H, -pan.x * k, -pan.y * k, W, H); cam.updateProjectionMatrix(); sky.position.copy(cam.position);
    return max;
  }
  function draw() { gl.render(scene, cam); cb.frame(pc); }
  function loop(t: number) { if (!run) return; requestAnimationFrame(loop); const dt = Math.min(.06, (t - last) / 1000 || .016); last = t;
    if (still || !fx) { if (dirty <= 0 && Math.abs(prog - pc) < .001) return; dirty -= dt * 6; } if (!still) U.uTime.value += dt; step(dt); draw(); }
  const kick = () => { dirty = 9; };

  const ray = new T.Raycaster(), pt = new T.Vector2();
  const pick = (x: number, y: number): DistrictId | null => { if (pc < .8) return null; const r = canvas.getBoundingClientRect(); pt.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(pt, cam); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData.id as DistrictId : null; };
  const sv = new T.Vector3(), near = (x: number, y: number, lim: number): Placed | null => { const r = canvas.getBoundingClientRect(); let best: Placed | null = null, m = lim; for (const id of IDS) for (const s of D[id].sens) { sv.set(s.p[0], D[id].h + s.p[1], s.p[2]).project(cam); const q = Math.hypot((sv.x + 1) / 2 * r.width - (x - r.left), (1 - sv.y) / 2 * r.height - (y - r.top)); if (q < m) { m = q; best = s; } } return best; };
  const hover = (id: DistrictId | null) => { for (const k of IDS) D[k].hover = k === id ? 1 : 0; kick(); };
  const clamp = () => { V.dist = Math.max(15, Math.min(50, V.dist)); V.pol = Math.max(.12, Math.min(1.32, V.pol)); };
  const P = new Map<number, [number, number]>(); let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', e => { if (pc < .8) return; P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; canvas.setPointerCapture(e.pointerId); }, on);
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1;
    const q = P.get(e.pointerId);
    if (!q) { if (e.pointerType === 'mouse') { const s = pc < .8 ? null : near(e.clientX, e.clientY, 11), id = s ? s.d : pick(e.clientX, e.clientY); hover(id); canvas.style.cursor = id ? 'pointer' : 'grab'; cb.hover(id, e.clientX - r.left, e.clientY - r.top, s); } return; }
    const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (P.size === 2) { const [m, n] = [...P.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pinch) V.dist *= pinch / d; pinch = d; }
    else { V.az -= dx * .006; if (e.pointerType === 'mouse') V.pol -= dy * .004; cb.hover(null, 0, 0, null); }
    clamp(); kick(); }, on);
  const up = (e: PointerEvent) => { if (P.has(e.pointerId) && P.size === 1 && moved < 7 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(), s = near(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 18), id = s ? s.d : pick(e.clientX, e.clientY); if (id) cb.pick(id); if (e.pointerType !== 'mouse') cb.hover(s ? id : null, e.clientX - r.left, e.clientY - r.top, s); } P.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up, on); canvas.addEventListener('pointercancel', up, on);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; hover(null); cb.hover(null, 0, 0, null); }, on);
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey || pc < .8) return; e.preventDefault(); V.dist *= 1 + e.deltaY * .006; clamp(); kick(); }, { passive: false, ...on });
  const ro = new ResizeObserver(size); ro.observe(canvas); size();

  return {
    D,
    data(map: Record<DistrictId, { pm: number | null; c: RGB }>, mean: number | null) { avg = mean; perTo = Math.min(.034, 4.6 / Math.max(1, ...Object.values(map).map(v => v.pm || 0))); for (const id of IDS) { D[id].pm = map[id].pm; { const [r, g, b] = map[id].c; D[id].to.setRGB(r / 255, g / 255, b / 255); } } kick(); },
    sensors(list: ScenePoint[]) { for (const id of IDS) { const o = D[id], O = data.districts, l = o.sens = list.filter(s => s.d === id).map(s => ({ ...s, p: [(s.lon - O.origin[0]) * O.kx, .16, -(s.lat - O.origin[1]) * O.ky] as [number, number, number] })); o.sm.visible = !!l.length; if (!l.length) continue;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.flatMap(s => s.p), 3));
      g.setAttribute('c', new T.Float32BufferAttribute(l.flatMap(s => s.c.map(v => v / 255)), 3)); g.setAttribute('s', new T.Float32BufferAttribute(l.map((s, i) => i * .37 % 1), 1)); o.sm.geometry.dispose(); o.sm.geometry = g; } kick(); },
    select(id: DistrictId, focus = false) { sel = id; if (focus) { const [x, y] = D[id].d.label; tgt.set(x * .42, 0, -y * .42 + .6); } kick(); },
    progress(p: number) { prog = p; kick(); }, jump(p: number) { prog = pc = p; kick(); },
    pan(x: number, y: number) { pan = { x, y }; kick(); },
    zoom(f: number) { V.dist *= f; clamp(); kick(); }, rotate(d: number) { V.az += d; kick(); },
    view(n: 'top' | 'map') { Object.assign(V, n === 'top' ? { az: Math.PI, pol: .12, dist: 38 } : MAP); C.az = ((C.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (n === 'top' && C.az < 0) C.az += 2 * Math.PI; tgt.set(0, 0, 1.2); kick(); },
    get az() { return C.az; },
    label(id: DistrictId, v: T.Vector3) { const o = D[id], [x, y] = o.d.label; v.set(x, o.h + .5, -y).project(cam); return v; },
    fx(v: boolean) { fx = v; size(); }, still(v: boolean) { still = v; kick(); },
    start() { if (!run) { run = true; last = performance.now(); requestAnimationFrame(loop); } }, stop() { run = false; },
    dispose() { run = false; stopAll.abort(); ro.disconnect(); scene.traverse(o => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose(); }); tex.dispose(); gl.dispose(); },
    once(dt = 3) { for (let i = 0; i < 30; i++) step(dt / 30); draw(); },
    vec: () => new T.Vector3()
  };
}
