// 3D-сцена: настоящие границы районов, здания, улицы и рельеф. 1 единица = 1 км, x — восток, z — юг.
import * as T from 'three';
import type { DistrictId, Geo, Layer, MapView, RGB, SceneData, Sensor } from './types';

export type ScenePoint = Sensor & { c: RGB };
type Placed = ScenePoint & { p: [number, number, number] };
type Uniforms = Record<string, T.IUniform>;
interface Callbacks { pick(id: DistrictId): void; hover(id: DistrictId | null, x: number, y: number, s: ScenePoint | null): void; frame(progress: number): void }
interface Item { d: Geo['districts'][number]; g: T.Group; top: T.Group; body: T.Mesh; cube: T.Group; dots: T.Points; sm: T.Points; sens: Placed[]; u: { uC: T.IUniform<T.Color>; uH: T.IUniform<number>; uSel: T.IUniform<number>; uData: T.IUniform<number>; uK: T.IUniform<number> }; h: number; pm: number | null; hover: number; sel: number; col: T.Color; to: T.Color }
export type CityScene = ReturnType<typeof createScene>;
T.ColorManagement.enabled = false;

const SMOG = `
uniform float uDens; uniform float uRed;
vec3 fogCol(float h){ return mix(vec3(.17,.215,.27), vec3(.40,.165,.15), clamp(uRed*exp(-max(h,0.)*.42),0.,1.)); }
float fogAmt(vec3 w){
  vec3 v=w-cameraPosition; float d=length(v), k=.55, y0=max(cameraPosition.y,0.);
  float dy=v.y; float t=abs(dy)<.02?1.:(1.-exp(-k*dy))/(k*dy);
  return 1.-exp(-uDens*d*exp(-k*y0)*t);
}
vec3 smog(vec3 c, vec3 w){ return mix(c, fogCol(w.y), clamp(fogAmt(w),0.,.97)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`;

const BASE = .14;   // толщина плиты города. Над ней столб воздуха высотой PM2.5 × per, самый высокий не выше 2,9 км
const CUBE = 3.1;   // ребро учебного куба в режиме «Частицы»
const ease = (a: number, b: number, dt: number, s: number) => a + (b - a) * (1 - Math.exp(-dt * s));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function createScene(canvas: HTMLCanvasElement, data: SceneData, cb: Callbacks) {
  const stopAll = new AbortController(), on = { signal: stopAll.signal };
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.setClearColor(0x080d13);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .05, 160);
  const U = { uDens: { value: .08 }, uRed: { value: .3 }, uTime: { value: 0 }, uStep: { value: .5 }, uB: { value: 4 }, uFlat: { value: 0 } };
  const mat = (o: T.ShaderMaterialParameters) => new T.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) } });

  // Небо
  const sky = new T.Mesh(new T.SphereGeometry(120, 32, 20), mat({ side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 p; ${SMOG}
      void main(){ float h=max(p.y,0.); vec3 c=mix(vec3(.105,.135,.18), vec3(.031,.051,.075), smoothstep(0.,.45,h));
      c=mix(c, fogCol(h*22.), exp(-h*mix(16.,4.6,clamp(uDens*6.,0.,1.)))*.95);
      if(p.y<0.) c=mix(fogCol(0.), vec3(.031,.051,.075), smoothstep(0.,.25,-p.y));
      gl_FragColor=vec4(c,1.); }` }));
  scene.add(sky);

  // Равнина
  const ground = new T.Mesh(new T.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), mat({
    vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; ${SMOG}
      void main(){ vec2 g=abs(fract(w.xz/5.+.5)-.5)*5.; vec2 fw=fwidth(w.xz); vec2 l=1.-smoothstep(vec2(0.),fw*1.4,g);
      vec3 c=vec3(.036,.056,.080)+max(l.x,l.y)*.030*exp(-length(w.xz)*.05);
      gl_FragColor=vec4(smog(c,w),1.); }` }));
  ground.position.y = -.06; scene.add(ground);

  // Ала-Тоо
  let hills: T.Mesh;
  { const t = data.terrain, g = new T.PlaneGeometry(1, 1, t.w - 1, t.h - 1), p = g.attributes.position, e = new Float32Array(t.w * t.h);
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) {
      const n = j * t.w + i, x = t.x0 + (t.x1 - t.x0) * i / (t.w - 1), y = t.y0 + (t.y1 - t.y0) * j / (t.h - 1), m = t.e[n] / 100;
      e[n] = m; p.setXYZ(n, x, Math.max(0, m - 1.05) * 1.75 * smooth((-y - 12) / 12) - .1, -y);
    }
    const ix = g.index!.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; }
    g.setAttribute('e', new T.BufferAttribute(e, 1)); g.computeVertexNormals();
    scene.add(hills = new T.Mesh(g, mat({ side: T.DoubleSide,
      vertexShader: `attribute float e; varying float h; varying vec3 w,n; void main(){ h=e; n=normal; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float h; varying vec3 w,n; ${SMOG}
        void main(){ vec3 N=normalize(n); if(N.y<0.) N=-N; float l=max(dot(N,normalize(vec3(-.75,.45,-.35))),0.);
        float s=smoothstep(1.9,2.9,h+(N.y-.75)*1.4);
        vec3 c=mix(vec3(.058,.074,.095), vec3(.40,.47,.56), s)*(.26+.86*l);
        gl_FragColor=vec4(smog(c,w),1.); }` })));
  }

  // Слои, которые можно выключить на карте
  const LY: Record<Layer, T.Object3D[]> = { borders: [], buildings: [], roads: [], green: [], sensors: [], pm: [], terrain: [hills!], haze: [], notes: [] };

  // Парки, вода и деревья. Контуры — OpenStreetMap, деревья расставлены условно внутри настоящих парков.
  { const G = data.green, poly = (list: number[][]) => { const g = new T.ShapeGeometry(list.map(s => { const p: T.Vector2[] = []; for (let i = 0; i < s.length; i += 2) p.push(new T.Vector2(s[i] / 100, s[i + 1] / 100)); return new T.Shape(p); })); return g.rotateX(-Math.PI / 2); };
    const flat = (c: string) => mat({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying vec3 w; ${SMOG} void main(){ gl_FragColor=vec4(smog(vec3(${c}),w),1.); }` });
    const add = (g: T.BufferGeometry, c: string, y: number) => { const m = new T.Mesh(g, flat(c)); m.position.y = BASE + y; scene.add(m); LY.green.push(m); };
    add(poly(G.green), '.055,.165,.125', .003);
    const vp: number[] = [], ii: number[] = []; for (const r of G.rivers) { const hw = r[0] ? .055 : .028; for (let i = 1; i + 3 < r.length; i += 2) { const [x, y, X, Y] = [r[i] / 100, -r[i + 1] / 100, r[i + 2] / 100, -r[i + 3] / 100], l = Math.hypot(X - x, Y - y) || 1, nx = -(Y - y) / l * hw, ny = (X - x) / l * hw, o = vp.length / 3; vp.push(x + nx, 0, y + ny, x - nx, 0, y - ny, X + nx, 0, Y + ny, X - nx, 0, Y - ny); ii.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(vp, 3)); rg.setIndex(ii); add(rg, '.13,.40,.58', .006); add(poly(G.water), '.13,.40,.58', .005);
    const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), tr: number[] = [], many = window.innerWidth < 700 ? 700 : 1600, area = (s: number[]) => { let a = 0; for (let i = 0; i < s.length; i += 2) { const j = (i + 2) % s.length; a += s[i] * s[j + 1] - s[j] * s[i + 1]; } return Math.abs(a / 2); }, all = G.green.reduce((a, s) => a + area(s), 0);
    for (const s of G.green) { let n = Math.round(area(s) / all * many), guard = n * 12, X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; for (let i = 0; i < s.length; i += 2) { X0 = Math.min(X0, s[i]); X1 = Math.max(X1, s[i]); Y0 = Math.min(Y0, s[i + 1]); Y1 = Math.max(Y1, s[i + 1]); }
      while (n > 0 && guard-- > 0) { const x = X0 + rnd() * (X1 - X0), y = Y0 + rnd() * (Y1 - Y0); let c = false; for (let i = 0, j = s.length - 2; i < s.length; j = i, i += 2) if ((s[i + 1] > y) !== (s[j + 1] > y) && x < (s[j] - s[i]) * (y - s[i + 1]) / (s[j + 1] - s[i + 1]) + s[i]) c = !c; if (c) { tr.push(x / 100, -y / 100, .6 + rnd() * .8); n--; } } }
    const cone = new T.ConeGeometry(.5, 1, 5, 1, true).translate(0, .5, 0), tg = new T.InstancedBufferGeometry(); tg.index = cone.index; tg.setAttribute('position', cone.attributes.position); tg.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(tr), 3)); tg.instanceCount = tr.length / 3;
    const trees = new T.Mesh(tg, mat({ side: T.DoubleSide, vertexShader: `attribute vec3 a; uniform float uB; varying vec3 w; varying float y; void main(){ y=position.y; w=vec3(a.x+position.x*.045*a.z, ${BASE.toFixed(2)}+position.y*.013*uB*a.z, a.y+position.z*.045*a.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying vec3 w; varying float y; ${SMOG} void main(){ gl_FragColor=vec4(smog(mix(vec3(.05,.17,.12),vec3(.16,.42,.28),y),w),1.); }` }));
    trees.frustumCulled = false; scene.add(trees); LY.green.push(trees); }

  // Куб с точками для режима «Частицы»
  const CU = { uShow: { value: 0 }, uPx: { value: 1 } }, cubeEdge = new T.EdgesGeometry(new T.BoxGeometry(CUBE, CUBE, CUBE).translate(0, CUBE / 2, 0)), NDOT = 620;
  function airCube(uC: T.IUniform<T.Color>) {
    const cube = new T.Group(), p = new Float32Array(NDOT * 3), q = new Float32Array(NDOT); for (let i = 0; i < NDOT; i++) { const r = (k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }; p.set([(r(1) - .5) * CUBE * .93, (.035 + r(2) * .93) * CUBE, (r(3) - .5) * CUBE * .93], i * 3); q[i] = r(4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('q', new T.BufferAttribute(q, 1)); g.setDrawRange(0, 0);
    const u = { ...CU, uC }, dots = new T.Points(g, mat({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `attribute float q; uniform float uTime,uPx; varying float a; void main(){ vec3 p=position+vec3(sin(uTime*(.3+q*.5)+q*40.),cos(uTime*(.25+q*.4)+q*70.),sin(uTime*(.2+q*.5)+q*20.))*.09; vec4 m=modelViewMatrix*vec4(p,1.); a=.55+.45*q; gl_PointSize=uPx*clamp((2.+q*2.6)*34./-m.z,1.5,13.); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform vec3 uC; uniform float uShow; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(uC,vec3(1.),.42),a*uShow*smoothstep(.5,.28,d)); }` }));
    const line = new T.LineSegments(cubeEdge, mat({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform vec3 uC; uniform float uShow; void main(){ gl_FragColor=vec4(mix(uC,vec3(1.),.35),.5*uShow); }` }));
    dots.frustumCulled = false; dots.renderOrder = 8; line.renderOrder = 8; cube.add(dots, line); cube.visible = false; return { cube, dots };
  }
  const WHOC = { value: new T.Color(.33, .84, .91) }, ref = airCube(WHOC); ref.cube.position.set(10.6, .1, -5.6); ref.dots.geometry.setDrawRange(0, 15); scene.add(ref.cube);

  // Районы
  const SENS = { uShow: { value: 0 }, uPx: { value: 1 } };
  const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), D = {} as Record<DistrictId, Item>, IDS = data.districts.districts.map(d => d.id), picks: T.Mesh[] = [];
  for (const d of data.districts.districts) {
    const g = new T.Group(), top = new T.Group(); g.add(top); scene.add(g);
    const u = { uC: { value: new T.Color(.4, .4, .4) }, uH: { value: .05 }, uSel: { value: 0 }, uData: { value: 1 }, uK: { value: 1 } };
    const shapes = d.rings.map(r => new T.Shape(r.map(([x, y]) => new T.Vector2(x, y))));
    const eg = new T.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const pos = `varying vec3 w,n; varying float y; void main(){ y=position.y; n=normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
    const slab = new T.Mesh(eg, mat({ uniforms: u, side: T.DoubleSide, vertexShader: pos,
      fragmentShader: `varying vec3 w,n; varying float y; uniform vec3 uC; uniform float uSel,uFlat,uData; ${SMOG}
        void main(){ vec3 c=abs(n.y)>.5 ? mix(vec3(.066,.096,.130), uC, (.10+.10*uSel+uFlat*(.42+.2*uSel))*(.25+.75*uData)) : mix(vec3(.045,.066,.092), uC, .25)+.10*smoothstep(.8,1.,y);
          gl_FragColor=vec4(smog(c,w),1.); }` }));
    slab.scale.y = BASE; g.add(slab);
    // Столб воздуха: высота равна PM2.5, каждая линия — ещё 15 мкг/м³
    const body = new T.Mesh(eg, mat({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: pos,
      fragmentShader: `varying vec3 w,n; varying float y; uniform vec3 uC; uniform float uH,uSel,uData,uStep,uK; ${SMOG}
        void main(){ vec3 e=normalize(w-cameraPosition); vec3 c; float a;
          if(abs(n.y)>.5){ if(y<.5) discard; c=uC*1.05; a=.10+.10*uSel; }
          else { float f=1.-abs(dot(e,normalize(n))); float q=y*uH;
            float b=abs(fract(q/uStep+.5)-.5)*uStep; float ln=(1.-smoothstep(0.,max(fwidth(q)*1.2,.006),b))*step(uStep*.5,q);
            a=.03+.12*y*y+.10*f*f+.10*uSel; c=uC*(.75+.45*y); a+=ln*(.13+.16*uSel)*(.35+.65*y); c=mix(c,uC*1.25,ln);
            float top=smoothstep(1.-.045/max(uH,.05),1.,y); a+=top*.5; c+=uC*.25*top; }
          gl_FragColor=vec4(mix(c,fogCol(w.y),fogAmt(w)*.45),min(a,.85)*uData*uK); }` }));
    body.position.y = BASE; body.renderOrder = 2; body.userData.id = d.id; g.add(body); picks.push(body, slab); slab.userData.id = d.id;

    // Световой контур
    const vp: number[] = [], vy: number[] = [], ii: number[] = []; let o = 0;
    for (const r of d.rings) { for (const [x, y] of [...r, r[0]]) { vp.push(x, 0, -y, x, 1, -y); vy.push(0, 1); }
      for (let i = 0; i < r.length; i++) { const a = o + i * 2; ii.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } o += (r.length + 1) * 2; }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(vp, 3)); wg.setAttribute('v', new T.Float32BufferAttribute(vy, 1)); wg.setIndex(ii);
    const wall = new T.Mesh(wg, mat({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float v; varying float y; uniform float uSel; varying vec3 w; void main(){ y=v; vec4 p=modelMatrix*vec4(position.x,0.,position.z,1.); p.y+=v*(.32+.5*uSel); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying float y; varying vec3 w; uniform vec3 uC; uniform float uSel; ${SMOG} void main(){ float a=pow(1.-y,2.6)*(.30+.75*uSel); gl_FragColor=vec4(mix(uC,vec3(.33,.84,.91),uSel)*a*(1.-fogAmt(w)*.5),1.); }` }));
    wall.renderOrder = 3; top.add(wall); LY.borders.push(wall); top.position.y = BASE;

    // Улицы
    const rp: number[] = []; for (const s of data.roads[d.id]) for (let i = 0; i + 3 < s.length; i += 2) rp.push(s[i] / 100, .012, -s[i + 1] / 100, s[i + 2] / 100, .012, -s[i + 3] / 100);
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
    const roads = new T.LineSegments(rg, mat({ transparent: true, depthWrite: false,
      vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 w; ${SMOG} void main(){ gl_FragColor=vec4(smog(vec3(1.,.82,.60),w),.55*pow(1.-fogAmt(w),2.)); }` })); top.add(roads); LY.roads.push(roads);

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
          vec3 c=mix(vec3(.27,.33,.41),uC*.7,.06+.10*uSel)*l*(1.+smoothstep(8.,24.,d)*.7);
          if(wn.y<.5){ vec2 k=vec2(q.x/.0065, q.y/.0034); vec2 f=fract(k); float on=step(.66,hash(floor(k)+s*91.))*step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8);
            float near=1.-smoothstep(4.,11.,d); vec3 lamp=mix(vec3(1.,.74,.42),vec3(.8,.88,1.),step(.8,hash(floor(k.yx)+s)));
            c+=lamp*(on*near*.72+(1.-near)*step(.35,s)*(.16+.30*step(.7,s))); }
          gl_FragColor=vec4(smog(c,w),1.); }` }));
    bm.frustumCulled = false; top.add(bm); LY.buildings.push(bm);
    // Учебный куб: 1 м³ воздуха, одна точка — 1 мкг PM2.5
    const { cube, dots } = airCube(u.uC); cube.position.set(d.label[0], BASE + .5, -d.label[1]); g.add(cube);
    // Датчики
    const sm = new T.Points(new T.BufferGeometry(), mat({ uniforms: SENS, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: `attribute vec3 c; attribute float s; varying vec3 k; varying float q; uniform float uPx,uFlat; void main(){ k=c; q=s; gl_PointSize=(26.+uFlat*8.)*uPx; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 k; varying float q; uniform float uShow,uTime; void main(){ float d=length(gl_PointCoord-.5)*26.; float r=mod(uTime*.45+q,1.); float a=smoothstep(4.6,3.6,d); float ring=smoothstep(1.4,0.,abs(d-4.-r*8.))*(1.-r)*.8; float e=smoothstep(6.2,5.2,d); vec3 c=mix(vec3(.03,.04,.06),mix(k,vec3(1.),.35),a); gl_FragColor=vec4(mix(k,c,e),max(e,ring)*uShow); }` }));
    sm.frustumCulled = false; sm.renderOrder = 7; sm.visible = false; top.add(sm);
    LY.sensors.push(sm);
    D[d.id] = { d, g, top, cube, dots, sm, sens: [], body, u, h: .05, pm: null, hover: 0, sel: 0, col: new T.Color(.4, .4, .4), to: new T.Color(.4, .4, .4) };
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
    vertexShader: `attribute vec4 a; uniform float uTime,uLift; varying vec2 v; varying float f,gy; varying vec3 w; void main(){ v=uv; vec3 c=a.xyz; c.x=mod(c.x+uTime*.10+15.,30.)-15.; c.y=c.y*mix(.55,1.,step(.5,uLift))+uLift; f=smoothstep(15.,9.,length(c.xz));
      vec4 m=viewMatrix*vec4(c,1.); float r=a.x*3.+uTime*.012; vec2 p=position.xy; p=vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r)); m.xy+=p*a.w*vec2(1.25,.72); f*=smoothstep(1.2,4.5,-m.z); w=c; gy=(inverse(viewMatrix)*m).y; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 v; varying float f,gy; varying vec3 w; uniform sampler2D uT; uniform float uA; ${SMOG} void main(){ float a=texture2D(uT,v).a*f*uA*smoothstep(.15,1.5,gy); gl_FragColor=vec4(fogCol(w.y*.8)*1.38+.03,a); }` }));
  puffs.frustumCulled = false; puffs.renderOrder = 5; scene.add(puffs); LY.haze.push(puffs);

  // Камера: город сверху под углом (0) и рабочая карта (1). Смотрим с севера на юг, на горы.
  const MAP = { az: 0, pol: .98, dist: 35 }, V = { ...MAP }, C = { ...MAP }, tgt = new T.Vector3(0, 0, 1.2), tc = tgt.clone();
  const on3 = { borders: true, buildings: true, roads: true, green: true, sensors: true, pm: true, terrain: true, haze: true, notes: false } as Record<Layer, boolean>;
  let per = .034, perTo = .034, prog = 0, pc = 0, pan = { x: 0, y: 0 }, hero = { x: 0, y: 0 }, px = 0, py = 0, mx = 0, my = 0, W = 1, H = 1, fx = true, still = false, run = false, last = 0, sel: DistrictId | null = null, avg: number | null = null, dirty = 9, view: MapView = '3d', weak = 0, slow = 0, seen = 0, gain = 1, intro = 1, flat = 0, kub = 0;
  const a = new T.Vector3(), b = new T.Vector3(), l = new T.Vector3(), l0 = new T.Vector3();

  function size() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; gl.setPixelRatio(Math.min(window.devicePixelRatio, fx ? [1.6, 1.1, .8][weak] : 1)); gl.setSize(W, H, false); cam.aspect = W / H; dirty = 9; }
  function fit() { const w = W - Math.abs(pan.x) * 2, h = H - Math.abs(pan.y) * 2; return Math.max(1, 1.36 / Math.max(.3, w / h)); }
  function step(dt: number) {
    pc = still ? prog : ease(pc, prog, dt, 5); const k = smooth(pc);
    for (const m of ['az', 'pol', 'dist'] as const) C[m] = still ? V[m] : ease(C[m], V[m], dt, 6); tc.lerp(tgt, still ? 1 : 1 - Math.exp(-dt * 5));
    mx = ease(mx, px, dt, 3); my = ease(my, py, dt, 3);
    per = still ? perTo : ease(per, perTo, dt, 3); U.uStep.value = per * 15; SENS.uShow.value = smooth(pc * 4 - 3) * (view === 'dots' ? .25 : 1); SENS.uPx.value = CU.uPx.value = gl.getPixelRatio();
    intro = still ? 1 : Math.min(1, intro + dt / 2.6); const grow = smooth(intro * 1.7 - .35), air = smooth(intro * 1.8 - .8);
    const top = view === '2d' || view === 'sens'; flat = still ? +top : ease(flat, +top, dt, 5); kub = still ? +(view === 'dots') : ease(kub, +(view === 'dots'), dt, 5); U.uFlat.value = flat * k * (view === 'sens' ? .35 : 1); CU.uShow.value = kub * k;
    let max = Math.abs(flat - +top) + Math.abs(kub - +(view === 'dots')) + (1 - intro), hs = 0;
    for (const id of IDS) { const o = D[id], s = id === sel ? 1 : 0; o.sel = still ? s : ease(o.sel, Math.max(s, o.hover * .5), dt, 8);
      const goal = o.pm === null || !on3.pm || top || view === 'dots' ? .015 : Math.max(.03, o.pm * per * mix(.16, 1, smooth(pc * 1.5 - .3)) * air); o.h = still ? goal : ease(o.h, goal, dt, 4); max = Math.max(max, Math.abs(goal - o.h)); hs += o.h / 4;
      o.body.scale.y = o.h; o.body.visible = o.h > .02; o.u.uH.value = o.h; o.u.uK.value = (1 - flat) * mix(.10, 1, smooth(pc * 1.6 - .35)); o.u.uSel.value = o.sel * k; o.u.uData.value = o.pm === null || !on3.pm ? 0 : 1; o.cube.visible = kub * k > .02;
      if (o.cube.visible) { const n = o.pm === null ? 0 : Math.min(NDOT, Math.round(o.pm)); o.dots.geometry.setDrawRange(0, Math.round(n * Math.min(1, kub * 1.05))); }
      o.col.lerp(o.to, still ? 1 : 1 - Math.exp(-dt * 4)); o.u.uC.value.copy(o.col); }
    ref.cube.visible = kub * k > .02;
    const p = avg == null ? 20 : avg, q = Math.min(1, p / 200), G = on3.haze ? gain * air * (1 - flat * .85) * (1 - kub * .6) : 0, dens = .006 + (.014 + .062 * q) * G, red = .04 + .62 * smooth((p + 12) / 190);
    U.uDens.value = still ? dens : ease(U.uDens.value, dens, dt, 2); U.uRed.value = still ? red : ease(U.uRed.value, red, dt, 2);
    PU.uA.value = mix(.10 + .42 * q, .05 + .40 * q, k) * G; PU.uLift.value = mix(.5, 1.1, k); U.uB.value = mix(6.5, 7, k) * Math.max(.02, grow) * (1 - flat * .8);
    puffs.visible = fx && G > .02;
    const f = fit(), R = C.dist * f, az = C.az, hf = Math.max(1, 1.25 / Math.max(.4, W / H)), hz = -.42 + Math.sin(U.uTime.value * .06) * .10 + mx * .05, hp = 1.13 - my * .02, hr = 17.5 * (hf > 1 ? hf * .8 : 1);
    a.set(-Math.sin(hz) * Math.sin(hp) * hr, Math.cos(hp) * hr, .6 - Math.cos(hz) * Math.sin(hp) * hr); l0.set(0, 0, .6);
    tc.y = hs * .45 + kub * .8; b.set(tc.x - Math.sin(az) * Math.sin(C.pol) * R, tc.y + Math.cos(C.pol) * R, tc.z - Math.cos(az) * Math.sin(C.pol) * R);
    cam.position.lerpVectors(a, b, k); l.lerpVectors(l0, tc, k); cam.lookAt(l);
    cam.fov = 38; cam.setViewOffset(W, H, -mix(hero.x, pan.x, k), -mix(hero.y, pan.y, k), W, H); cam.updateProjectionMatrix(); sky.position.copy(cam.position);
    return max;
  }
  function draw() { gl.render(scene, cam); cb.frame(pc); }
  function loop(t: number) { if (!run) return; requestAnimationFrame(loop); const dt = Math.min(.06, (t - last) / 1000 || .016); last = t;
    // Слабое устройство: если кадры идут медленнее 26 в секунду, снижаем чёткость, потом убираем половину дымки
    if (fx && weak < 2 && !document.hidden) { seen++; if (dt > .038) slow++; if (seen >= 60) { if (slow > 40) { weak++; pg.instanceCount = weak === 1 ? NP : NP >> 1; size(); } seen = slow = 0; } }
    if (still || !fx) { if (dirty <= 0 && Math.abs(prog - pc) < .001) return; dirty -= dt * 6; } if (!still) U.uTime.value += dt; step(dt); draw(); }
  const kick = () => { dirty = 9; };

  const ray = new T.Raycaster(), pt = new T.Vector2();
  const pick = (x: number, y: number): DistrictId | null => { if (pc < .8) return null; const r = canvas.getBoundingClientRect(); pt.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(pt, cam); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData.id as DistrictId : null; };
  const sv = new T.Vector3(), near = (x: number, y: number, lim: number): Placed | null => { const r = canvas.getBoundingClientRect(); let best: Placed | null = null, m = lim; for (const id of IDS) for (const s of D[id].sens) { sv.set(s.p[0], BASE + s.p[1], s.p[2]).project(cam); const q = Math.hypot((sv.x + 1) / 2 * r.width - (x - r.left), (1 - sv.y) / 2 * r.height - (y - r.top)); if (q < m) { m = q; best = s; } } return best; };
  const hover = (id: DistrictId | null) => { for (const k of IDS) D[k].hover = k === id ? 1 : 0; kick(); };
  const clamp = () => { V.dist = Math.max(9, Math.min(50, V.dist)); V.pol = Math.max(.02, Math.min(1.36, V.pol)); tgt.x = Math.max(-11, Math.min(11, tgt.x)); tgt.z = Math.max(-11, Math.min(11, tgt.z)); };
  const shift = (dx: number, dy: number) => { const s = 2 * Math.tan(cam.fov * Math.PI / 360) * C.dist * fit() / H, c = Math.cos(C.az), n = Math.sin(C.az), v = Math.max(.35, Math.cos(C.pol)); tgt.x += c * dx * s + n * dy * s / v; tgt.z += -n * dx * s + c * dy * s / v; };
  const P = new Map<number, [number, number]>(); let moved = 0, pinch = 0, mid = [0, 0];
  const top2 = () => view === '2d' || view === 'sens';
  canvas.addEventListener('contextmenu', e => { if (pc >= .8) e.preventDefault(); }, on);
  canvas.addEventListener('pointerdown', e => { if (pc < .8) return; P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; canvas.setPointerCapture(e.pointerId); }, on);
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1;
    const q = P.get(e.pointerId);
    if (!q) { if (e.pointerType === 'mouse') { const s = pc < .8 ? null : near(e.clientX, e.clientY, 11), id = s ? s.d : pick(e.clientX, e.clientY); hover(id); canvas.style.cursor = id ? 'pointer' : 'grab'; cb.hover(id, e.clientX - r.left, e.clientY - r.top, s); } return; }
    const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (P.size === 2) { const [m, n] = [...P.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); const c = [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]; if (pinch) { V.dist *= pinch / d; shift(c[0] - mid[0], c[1] - mid[1]); } pinch = d; mid = c; }
    else if (top2() || e.buttons & 2 || e.shiftKey) { shift(dx, top2() && e.pointerType !== 'mouse' ? 0 : dy); cb.hover(null, 0, 0, null); }
    else { V.az -= dx * .006; if (e.pointerType === 'mouse') V.pol -= dy * .004; cb.hover(null, 0, 0, null); }
    clamp(); kick(); }, on);
  const up = (e: PointerEvent) => { if (P.has(e.pointerId) && P.size === 1 && moved < 7 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(), s = near(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 18), id = s ? s.d : pick(e.clientX, e.clientY); if (id) cb.pick(id); if (e.pointerType !== 'mouse') cb.hover(s ? id : null, e.clientX - r.left, e.clientY - r.top, s); } P.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', up, on); canvas.addEventListener('pointercancel', up, on);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; hover(null); cb.hover(null, 0, 0, null); }, on);
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey || pc < .8) return; e.preventDefault(); V.dist *= 1 + e.deltaY * .006; clamp(); kick(); }, { passive: false, ...on });
  const ro = new ResizeObserver(size); ro.observe(canvas); size();

  return {
    D,
    data(map: Record<DistrictId, { pm: number | null; c: RGB }>, mean: number | null) { avg = mean; perTo = Math.min(.034, 2.9 / Math.max(1, ...Object.values(map).map(v => v.pm || 0))); for (const id of IDS) { D[id].pm = map[id].pm; { const [r, g, b] = map[id].c; D[id].to.setRGB(r / 255, g / 255, b / 255); } } kick(); },
    sensors(list: ScenePoint[]) { for (const id of IDS) { const o = D[id], O = data.districts, l = o.sens = list.filter(s => s.d === id).map(s => ({ ...s, p: [(s.lon - O.origin[0]) * O.kx, .05, -(s.lat - O.origin[1]) * O.ky] as [number, number, number] })); o.sm.visible = !!l.length && on3.sensors; if (!l.length) continue;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.flatMap(s => s.p), 3));
      g.setAttribute('c', new T.Float32BufferAttribute(l.flatMap(s => s.c.map(v => v / 255)), 3)); g.setAttribute('s', new T.Float32BufferAttribute(l.map((s, i) => i * .37 % 1), 1)); o.sm.geometry.dispose(); o.sm.geometry = g; } kick(); },
    select(id: DistrictId, focus = false) { sel = id; if (focus) { const [x, y] = D[id].d.label; tgt.set(x * .8, 0, -y * .8 + (top2() ? 0 : .5)); V.dist = top2() ? 24 : 25; if (view === 'dots') { V.dist = 30; tgt.set(x * .4, 0, -y * .4 - .6); } } kick(); },
    progress(p: number) { prog = p; if (p > .03) intro = 1; kick(); }, intro() { intro = 0; kick(); }, skip() { intro = 1; }, jump(p: number) { prog = pc = p; kick(); },
    pan(x: number, y: number) { pan = { x, y }; kick(); }, hero(x: number, y: number) { hero = { x, y }; kick(); }, gain(v: number) { gain = v; kick(); },
    layers(v: Record<Layer, boolean>) { for (const k of Object.keys(LY) as Layer[]) { on3[k] = v[k]; if (k !== 'pm') for (const o of LY[k]) o.visible = v[k]; } for (const id of IDS) D[id].sm.visible = v.sensors && D[id].sens.length > 0; kick(); },
    zoom(f: number) { V.dist *= f; clamp(); kick(); }, rotate(d: number) { V.az += d; kick(); },
    view(v: MapView) { view = v; const t2 = top2(); Object.assign(V, t2 ? { az: Math.PI, pol: .02, dist: 39 } : v === 'dots' ? { ...MAP, pol: 1.02, dist: 37 } : MAP); C.az = ((C.az + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (t2 && C.az < 0) C.az += 2 * Math.PI; tgt.set(0, 0, t2 ? .2 : v === 'dots' ? .2 : 1.2); kick(); },
    get az() { return C.az; },
    label(id: DistrictId, v: T.Vector3) { const o = D[id], [x, y] = o.d.label; v.set(x, BASE + (view === 'dots' ? CUBE + .75 : o.h + .3), -y).project(cam); return v; },
    at(x: number, y: number, v: T.Vector3) { return v.set(x, BASE + .35, -y).project(cam); }, whoLabel(v: T.Vector3) { return v.set(10.6, CUBE + .4, -5.6).project(cam); },
    fx(v: boolean) { fx = v; size(); }, still(v: boolean) { still = v; kick(); },
    start() { if (!run) { run = true; last = performance.now(); requestAnimationFrame(loop); } }, stop() { run = false; },
    dispose() { run = false; stopAll.abort(); ro.disconnect(); scene.traverse(o => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose(); }); tex.dispose(); gl.dispose(); },
    once(dt = 3) { for (let i = 0; i < 30; i++) step(dt / 30); draw(); },
    vec: () => new T.Vector3()
  };
}
