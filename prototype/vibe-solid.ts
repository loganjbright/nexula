/**
 * Vibe test, round 3: a solid, readable neuron. The real Nexula neuron (same geometry as src/main.ts) rendered in four
 * moods. Throwaway design exploration, not part of the app build.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PARTS, L1, type PartId } from '../src/content/parts';
import { rng, taperTube, roundedProfile } from '../src/lib/util';

THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
const PC = Object.fromEntries(PARTS.map(p => [p.id, p])) as Record<PartId, (typeof PARTS)[number]>;

/* ---------- styles ---------- */
interface Style {
  name: string; tag: string; notes: string; bg: number;
  color: number[] | null; rim: number[] | null; iri: number; core: number;
  bloom: [number, number, number]; head: string; trail: string; grain: number; tint: number[]; tintMix: number;
}
const STYLES: Style[] = [
  { name: 'Deep current', tag: 'A', bg: 0, color: null, rim: [.6, .8, 1], iri: .1, core: .1,
    bloom: [.6, .5, .62], head: '#fff6e6', trail: '#d4e6ff', grain: 1, tint: [.93, .9, .82], tintMix: .4,
    notes: 'Solid, softly lit parts in a cream-and-blue palette. The currents stay alive at the edges and go quiet behind the neuron.' },
  { name: 'Light road', tag: 'B', bg: 1, color: null, rim: [.9, .92, 1], iri: .8, core: .04,
    bloom: [.85, .55, .55], head: '#ffffff', trail: 'iri', grain: 1, tint: [.75, .8, 1], tintMix: .3,
    notes: 'Solid parts with an oil-on-water shimmer only on their edges. The rainbow comet trail is where the magic lives.' },
];

/* ---------- shaders ---------- */
const NOISE = `
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}`;

const BG_FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform int uStyle; uniform vec2 uA,uB; uniform float uCalm,uCalmR;
${NOISE}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y); float t=uTime; vec3 col;
  if(uStyle==0){
    vec2 q=p*1.6;
    vec2 a=vec2(fbm(q+t*.03),fbm(q+vec2(5.2,1.3)-t*.025));
    vec2 b=vec2(fbm(q+3.5*a+vec2(1.7,9.2)+t*.05),fbm(q+3.5*a+vec2(8.3,2.8)-t*.04));
    float f=fbm(q+3.8*b);
    col=mix(vec3(.01,.03,.09),vec3(.06,.26,.55),smoothstep(.25,.5,f));
    col=mix(col,vec3(.35,.62,.85),smoothstep(.45,.62,f));
    col=mix(col,vec3(.96,.92,.8),smoothstep(.58,.78,f*(.75+.5*length(b))));
    col*=.8;
  } else if(uStyle==1){
    col=mix(vec3(.004,.004,.01),vec3(.02,.03,.07),uv.y);
    col+=vec3(.05,.07,.16)*fbm(p*2.+t*.02)*.6;
    float s=h(floor(gl_FragCoord.xy*.5)); col+=step(.9975,s)*(.4+.6*sin(t*2.+s*90.))*vec3(.8,.85,1.);
  } else if(uStyle==2){
    col=vec3(.03,.015,.03);
    vec3 cs[4]; cs[0]=vec3(1.,.45,.15); cs[1]=vec3(1.,.25,.6); cs[2]=vec3(.1,.8,.85); cs[3]=vec3(1.,.85,.3);
    for(int i=0;i<4;i++){float fi=float(i);
      vec2 c=vec2(asp*(.5+.45*sin(t*.11+fi*1.9)),.5+.42*cos(t*.09+fi*2.4));
      vec2 dd=(p-c+.08*vec2(fbm(p*3.+fi),fbm(p*3.-fi)))*vec2(1.6,1.);
      col+=cs[i]*exp(-dot(dd,dd)*16.)*.7;}
  } else {
    float f=fbm(p*1.3+vec2(t*.015,-t*.01));
    col=vec3(.012,.012,.02)+vec3(.24,.12,.42)*pow(f,3.)*.55+vec3(.04,.2,.22)*pow(fbm(p*2.-t*.01),4.)*.6;
  }
  vec2 pa=gl_FragCoord.xy-uA, ba=uB-uA; float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  float dd=length(pa-ba*hh);
  col*=mix(1.,.18,uCalm*(1.-smoothstep(uCalmR*.35,uCalmR*1.7,dd)));
  gl_FragColor=vec4(col,1.);
}`;

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uGrain: { value: .07 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uGrain,uTime; varying vec2 vUv;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      c*=mix(.55,1.,smoothstep(1.1,.2,length((vUv-.5)*vec2(1.,1.3))));
      c=1.-exp(-c*1.35);
      float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.3)*vec2(91.,37.),vec2(127.1,311.7)))*43758.5453)-.5;
      gl_FragColor=vec4(c+g*uGrain,1.);
    }`,
};

const NEURON_VERT = `
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 p=vec4(position,1.); vec3 nn=normal;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
  #endif
  vec4 mv=modelViewMatrix*p;
  vN=normalize(normalMatrix*nn); vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
const NEURON_FRAG = `
uniform vec3 uColor,uRim,uTint; uniform float uIri,uCore,uAlpha,uSolidA,uGlass,uTime,uLit,uDim,uFlash;
varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n=normalize(vN), v=normalize(vV);
  float f=1.-abs(dot(n,v)), fr=f*f;
  vec3 iri=.5+.5*cos(6.2832*(f*1.3+uTime*.04+vec3(0.,.33,.67)));
  vec3 rim=mix(mix(uRim,iri,uIri),uTint,uLit*.6);
  vec3 base=mix(uColor,uTint,uLit*.55);
  vec3 L=normalize(vec3(-.35,.65,.65)), L2=normalize(vec3(.6,-.45,.3));
  float nl=dot(n,L), dif=max(nl,0.)*.7+.22*(nl*.5+.5), dif2=max(dot(n,L2),0.)*.22;
  float spec=pow(max(dot(n,normalize(L+v)),0.),36.)*.3;
  float dim=mix(1.,.58,uDim);
  vec3 solid=(base*(.2+dif+dif2)+spec+rim*fr*1.5)*dim*(1.+uLit*.3)+uTint*uLit*.14;
  vec3 ghost=(base*uCore*(1.+uLit*2.5)*1.6+rim*fr*2.)*dim*(1.+uLit*1.2);
  vec3 c=mix(solid,ghost,uGlass)+vec3(1.,.97,.9)*uFlash*(.6+fr);
  float aS=uSolidA*mix(1.,.8,uDim), aG=clamp(uAlpha*(uCore+fr*1.2)*dim,0.,1.);
  gl_FragColor=vec4(c,clamp(mix(aS,aG,uGlass)+uFlash*.6,0.,1.));
}`;

/* ---------- sprites ---------- */
function spriteTex(star: boolean) {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d')!, r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(star ? .08 : .2, 'rgba(255,255,255,.8)');
  r.addColorStop(star ? .25 : .5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
  if (star) {
    for (const [w, h] of [[s, 3], [3, s]] as const) {
      const l = g.createLinearGradient(w > h ? 0 : 0, w > h ? 0 : 0, w > h ? s : 0, w > h ? 0 : s);
      l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l; g.fillRect((s - w) / 2, (s - h) / 2, w, h);
    }
  }
  return new THREE.CanvasTexture(c);
}
const DOT = spriteTex(false), STAR = spriteTex(true);
function sprite(tex: THREE.Texture, color: string, scale: number) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  s.scale.setScalar(scale); s.renderOrder = 10; return s;
}

/* ---------- neuron (same construction as src/main.ts) ---------- */
function buildNeuron(mat: (pid: PartId) => THREE.Material) {
  const rand = rng(11);
  const spin = new THREE.Group(), body = new THREE.Group(); spin.add(body); body.position.x = -4.1;
  const add = (pid: PartId, geo: THREE.BufferGeometry, parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(geo, mat(pid)); parent.add(m); return m;
  };
  const somaGeo = new THREE.SphereGeometry(1, 64, 48);
  {
    const pos = somaGeo.attributes.position as THREE.BufferAttribute, v = new V3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); const n = v.clone().normalize();
      v.multiplyScalar(1 + .06 * Math.sin(3 * n.x + 1.3) * Math.sin(4 * n.y + .4) * Math.sin(3 * n.z + 2.1)); v.x *= 1.08;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    somaGeo.computeVertexNormals();
  }
  add('soma', somaGeo);
  add('nucleus', new THREE.SphereGeometry(.42, 40, 32)).position.set(-.12, .06, 0);
  {
    const hp: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) { const y = i / 24 * .95; hp.push(new THREE.Vector2(.07 + .42 * Math.pow(1 - y / .95, 1.8), y)); }
    const hl = add('hillock', new THREE.LatheGeometry(hp, 32)); hl.rotation.z = -Math.PI / 2; hl.position.x = .72;
  }
  const primaries: THREE.CatmullRomCurve3[] = [];
  const allDend: { curve: THREE.CatmullRomCurve3; r0: number; r1: number; depth: number }[] = [];
  const grow = (start: V3, dir: V3, len: number, r0: number, depth: number) => {
    const n = 7, pts = [start.clone()]; let p = start.clone(); const d = dir.clone().normalize();
    for (let i = 1; i <= n; i++) {
      d.add(new V3((rand() - .5) * .55, (rand() - .5) * .55, (rand() - .5) * .55)).normalize();
      p = p.clone().addScaledVector(d, len / n); pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts), r1 = Math.max(.02, r0 * .32);
    allDend.push({ curve, r0, r1, depth });
    add('dendrites', taperTube(curve, 28, 8, r0, r1));
    if (depth === 0) primaries.push(curve);
    if (depth < 2) {
      const nb = depth === 0 ? 2 : 1;
      for (let k = 0; k < nb; k++) {
        const tt = .3 + .45 * rand() + k * .1, bp = curve.getPointAt(tt), tan = curve.getTangentAt(tt);
        const side = new V3(rand() - .5, rand() - .5, rand() - .5).normalize();
        grow(bp, tan.clone().add(side.multiplyScalar(1.15)).normalize(), len * .55, (r0 + (r1 - r0) * tt) * .8, depth + 1);
      }
    }
  };
  ([[-1, .25, .1], [-.55, .9, .25], [-.5, -.9, -.1], [-.6, .1, .95], [-.6, -.25, -.9], [.05, .85, -.55], [.15, -.8, .55]] as const).forEach(d => {
    const dir = new V3(...d).normalize(); grow(dir.clone().multiplyScalar(.93), dir, 3 + rand() * .9, .17, 0);
  });
  const axonCurve = new THREE.CatmullRomCurve3([new V3(1.6, 0, 0), new V3(3, .18, .1), new V3(5, -.12, -.12), new V3(7, .2, .06), new V3(9, -.06, .12), new V3(11, 0, 0)]);
  add('axon', new THREE.TubeGeometry(axonCurve, 220, .075, 10, false));
  const MS = .1, ME = .88, NSEG = 7, GAP = .016, SL = (ME - MS + GAP) / NSEG;
  const nodeU: number[] = [];
  for (let i = 0; i < NSEG; i++) {
    const a = MS + i * SL, b = a + SL - GAP, A = axonCurve.getPointAt(a), B = axonCurve.getPointAt(b);
    const m = add('myelin', new THREE.LatheGeometry(roundedProfile(A.distanceTo(B), .21, .13, 30), 28));
    m.position.copy(A); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize());
    if (i < NSEG - 1) {
      const u = b + GAP / 2; nodeU.push(u);
      const t = add('nodes', new THREE.TorusGeometry(.1, .04, 10, 24));
      t.position.copy(axonCurve.getPointAt(u)); t.quaternion.setFromUnitVectors(new V3(0, 0, 1), axonCurve.getTangentAt(u));
    }
  }
  const E = axonCurve.getPointAt(1), T = axonCurve.getTangentAt(1);
  const boutons: { pos: V3; dir: V3 }[] = [];
  ([[0, 0, 0], [0, .9, .25], [0, -.85, .3], [0, .3, -.9], [0, -.4, -.85]] as const).forEach(s => {
    const dir = T.clone().add(new V3(...s).multiplyScalar(.95)).normalize(), pts = [E.clone()];
    for (let k = 1; k <= 3; k++) pts.push(E.clone().addScaledVector(dir, k * .5).add(new V3((rand() - .5) * .15, (rand() - .5) * .15, (rand() - .5) * .15)));
    const c = new THREE.CatmullRomCurve3(pts);
    add('terminals', taperTube(c, 20, 8, .065, .042));
    const end = c.getPointAt(1); add('terminals', new THREE.SphereGeometry(.15, 20, 16)).position.copy(end);
    boutons.push({ pos: end, dir });
  });
  {
    const sr = rng(5), neck = new THREE.CylinderGeometry(.011, .014, 1, 6); neck.translate(0, .5, 0);
    const head = new THREE.SphereGeometry(.034, 10, 8);
    const nm: THREE.Matrix4[] = [], hm: THREE.Matrix4[] = [], up = new V3(0, 1, 0), Tn = new V3(), C = new V3(), n = new V3();
    allDend.forEach(d => {
      const cnt = Math.floor(d.curve.getLength() / .09);
      for (let i = 0; i < cnt; i++) {
        const t = (i + sr() * .8) / cnt; if (d.depth === 0 && t < .18) continue;
        d.curve.getPointAt(t, C); d.curve.getTangentAt(t, Tn);
        n.set(sr() - .5, sr() - .5, sr() - .5).normalize(); n.addScaledVector(Tn, -n.dot(Tn)).normalize();
        const r = d.r0 + (d.r1 - d.r0) * t, len = .05 + sr() * .05, base = C.clone().addScaledVector(n, r * .85),
          q = new THREE.Quaternion().setFromUnitVectors(up, n), hs = .7 + sr() * .6;
        nm.push(new THREE.Matrix4().compose(base, q, new V3(1, len, 1)));
        hm.push(new THREE.Matrix4().compose(base.clone().addScaledVector(n, len), q, new V3(hs, hs, hs)));
      }
    });
    ([[neck, nm], [head, hm]] as const).forEach(([g, arr]) => {
      const im = new THREE.InstancedMesh(g, mat('spines'), arr.length);
      arr.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
      body.add(im);
    });
  }
  return { spin, body, axonCurve, nodeU, primaries, boutons };
}

/* ---------- shared state ---------- */
const state = { grain: .07, speed: 1, sel: 7 as number | null, glass: .1, calm: .75 };
const ALPHA: Partial<Record<PartId, number>> = { soma: .75, myelin: .8, spines: .4, nucleus: .9 };
const SOLID: Partial<Record<PartId, number>> = { soma: .34 };

interface View { tick(dt: number, clock: number): void; fire(): void; layout(): void; select(): void; }
const views: View[] = [];

function makeView(style: Style, root: HTMLElement): View {
  const phone = root.querySelector('.phone') as HTMLElement;
  const cv = phone.querySelector('canvas') as HTMLCanvasElement;
  const sheet = phone.querySelector('.sheet') as HTMLElement;

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 300);
  const controls = new OrbitControls(camera, cv);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = .08; controls.rotateSpeed = .6;

  const time = { value: 0 };
  const mats = {} as Record<PartId, THREE.ShaderMaterial>;
  const tint = new THREE.Color(...style.tint);
  const mat = (pid: PartId) => mats[pid] ??= new THREE.ShaderMaterial({
    vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG,
    transparent: true, depthWrite: pid !== 'soma',
    uniforms: {
      uColor: { value: new THREE.Color(PC[pid].color).lerp(tint, style.tintMix) },
      uRim: { value: new THREE.Color(...(style.rim ?? [1, 1, 1])) },
      uTint: { value: new THREE.Color(PC[pid].color) },
      uIri: { value: style.iri }, uCore: { value: style.core }, uAlpha: { value: ALPHA[pid] ?? 1 },
      uSolidA: { value: SOLID[pid] ?? 1 }, uGlass: { value: state.glass },
      uTime: time, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 },
    },
  });
  const world = new THREE.Group(); world.rotation.z = -Math.PI / 2 + .42; scene.add(world);
  const N = buildNeuron(mat); world.add(N.spin);

  // background + post
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BG_FRAG,
    uniforms: { uRes: { value: new THREE.Vector2() }, uTime: time, uStyle: { value: style.bg }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uCalm: { value: 0 }, uCalmR: { value: 100 } }, depthTest: false, depthWrite: false,
  });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(bgScene, bgCam));
  const main = new RenderPass(scene, camera); main.clear = false; composer.addPass(main);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 512), ...style.bloom); composer.addPass(bloom);
  const fin = new ShaderPass(FINAL); composer.addPass(fin);

  // signal sprites
  const head = sprite(STAR, style.head, 1.5); N.body.add(head);
  const TRAIL = 26, trail = Array.from({ length: TRAIL }, (_, i) => {
    const s = sprite(DOT, style.trail === 'iri' ? '#fff' : style.trail, .55 * (1 - i / TRAIL) + .08); N.body.add(s); return s;
  });
  const hist: V3[] = [];
  const dends = [0, 2, 3, 5].map(i => { const s = sprite(DOT, style.head, .55); N.body.add(s); return { s, c: N.primaries[i] }; });
  const nts = Array.from({ length: 30 }, () => { const s = sprite(DOT, style.trail === 'iri' ? '#ffd6f5' : style.trail, .16); N.body.add(s); return { s, v: new V3(), life: 0 }; });
  const flash: Partial<Record<PartId, number>> = {};
  let fireT = -1;
  const stops = [0, ...N.nodeU, 1], HOP = .13, AX0 = 1.0, AX1 = AX0 + (stops.length - 1) * HOP;
  let nodeHit = 0, termHit = false;

  // camera framing: keep the neuron in the space above the sheet
  const center = new V3(), half = new V3();
  {
    world.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(N.spin); box.getCenter(center); box.getSize(half).multiplyScalar(.5);
  }
  function layout() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    const pr = renderer.getPixelRatio(); bgMat.uniforms.uRes.value.set(w * pr, h * pr);
    const top = 50, ry = h - sheet.offsetTop + 6;
    const c = (top + h - ry) / 2; let y0: number, F: number;
    if (c <= h / 2) { y0 = h - 2 * c; F = h + y0; } else { y0 = 0; F = 2 * c; }
    camera.aspect = w / F; camera.setViewOffset(w, F, 0, y0, w, h); camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(half.y / (t * (h - ry - top) / F), half.x / (t * w / F)) * .9 + half.z * .3;
    camera.position.copy(center).add(new V3(0, 0, dist)); controls.target.copy(center); controls.update();
  }

  function fire() {
    fireT = 0; nodeHit = 0; termHit = false; hist.length = 0;
  }
  let down: [number, number] | null = null;
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) fire(); down = null; });
  (root.querySelector('.fire') as HTMLElement).onclick = fire;

  const tmp = new V3(), col = new THREE.Color();
  function tick(dt: number, clock: number) {
    time.value = clock * state.speed + style.bg * 17;
    fin.uniforms.uGrain.value = state.grain * style.grain; fin.uniforms.uTime.value = clock;
    N.spin.rotation.x += dt * .12 * state.speed;

    // selection highlight
    for (const pid of L1) {
      const m = mats[pid]; if (!m) continue;
      const on = state.sel !== null && L1[state.sel] === pid, related = on || (state.sel !== null && L1[state.sel] === 'dendrites' && pid === 'spines');
      const lit = related ? .8 + .2 * Math.sin(clock * 2.4) : 0, dim = state.sel !== null && !related ? .55 : 0;
      const u = m.uniforms, k = 1 - Math.exp(-dt * 4);
      u.uLit.value += (lit - u.uLit.value) * k; u.uDim.value += (dim - u.uDim.value) * k;
      u.uFlash.value = (flash[pid] ?? 0); u.uGlass.value = state.glass; flash[pid] = (flash[pid] ?? 0) * Math.exp(-dt * 3.5);
    }

    // signal
    let headPos: V3 | null = null;
    if (fireT >= 0) {
      fireT += dt;
      dends.forEach(({ s, c }, i) => {
        const p = Math.min(1, Math.max(0, (fireT - i * .06) / .75));
        s.material.opacity = p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0;
        c.getPointAt(1 - p * p * (3 - 2 * p), s.position);
      });
      if (fireT > .8 && (flash.soma ?? 0) < .05 && fireT < .9) { flash.soma = .8; flash.nucleus = .6; }
      if (fireT > .92 && fireT < 1) flash.hillock = 1;
      if (fireT >= AX0 && fireT < AX1) {
        const k = (fireT - AX0) / HOP, i = Math.floor(k), f = k - i, e = f * f * (3 - 2 * f);
        const u = stops[i] + (stops[i + 1] - stops[i]) * e;
        headPos = N.axonCurve.getPointAt(Math.min(1, u), tmp);
        while (nodeHit < N.nodeU.length && N.nodeU[nodeHit] <= u) { flash.nodes = 1; nodeHit++; }
        flash.axon = Math.max(flash.axon ?? 0, .12);
      } else if (fireT >= AX1 && !termHit) {
        termHit = true; flash.terminals = 1;
        nts.forEach((p, j) => {
          const b = N.boutons[j % N.boutons.length];
          p.s.position.copy(b.pos); p.life = 1;
          p.v.copy(b.dir).multiplyScalar(.4 + Math.random() * .5).add(new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5));
        });
      }
      if (fireT > AX1 + 2) fireT = -1;
    }
    head.material.opacity += ((headPos ? 1 : 0) - head.material.opacity) * (headPos ? 1 : 1 - Math.exp(-dt * 8));
    if (headPos) { head.position.copy(headPos); hist.unshift(headPos.clone()); if (hist.length > TRAIL) hist.pop(); }
    else if (hist.length) hist.pop();
    trail.forEach((s, i) => {
      if (i < hist.length) {
        s.position.copy(hist[i]); s.material.opacity = (1 - i / TRAIL) * .9;
        if (style.trail === 'iri') s.material.color.copy(col.setHSL((i / TRAIL * .8 + clock * .25) % 1, 1, .62));
      } else s.material.opacity = 0;
    });
    nts.forEach(p => {
      if (p.life <= 0) { p.s.material.opacity = 0; return; }
      p.life -= dt * .7; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-dt * 1.5));
      p.s.material.opacity = Math.max(0, p.life);
    });

    // calm zone: quiet the background along the soma → terminals line
    {
      const w = cv.clientWidth * renderer.getPixelRatio(), hgt = cv.clientHeight * renderer.getPixelRatio();
      const toPx = (v: V3, out: THREE.Vector2) => { v.project(camera); out.set((v.x + 1) / 2 * w, (v.y + 1) / 2 * hgt); };
      world.updateMatrixWorld();
      toPx(N.body.localToWorld(new V3(-.6, 0, 0)), bgMat.uniforms.uA.value);
      toPx(N.body.localToWorld(N.axonCurve.getPointAt(1, new V3())), bgMat.uniforms.uB.value);
      bgMat.uniforms.uCalm.value = state.calm; bgMat.uniforms.uCalmR.value = w * .2;
    }
    controls.update();
    composer.render(dt);
  }

  return { tick, fire, layout, select: () => {} };
}

/* ---------- page ---------- */
function renderSheets() {
  const pid = state.sel === null ? null : L1[state.sel], p = pid ? PC[pid] : null;
  document.querySelectorAll<HTMLElement>('.sheet').forEach(s => {
    (s.querySelector('.idx') as HTMLElement).innerHTML = p
      ? `<i style="background:${p.color};box-shadow:0 0 10px ${p.color}"></i>Structure ${String(state.sel! + 1).padStart(2, '0')} / ${String(L1.length).padStart(2, '0')}`
      : 'Level 1 · Whole neuron';
    (s.querySelector('h2') as HTMLElement).textContent = p ? p.name : 'Anatomy of a neuron';
    (s.querySelector('.desc') as HTMLElement).textContent = p ? p.short ?? '' : 'Tap any part to see what it does.';
    (s.querySelector('.fact') as HTMLElement).innerHTML = p?.fact ?? 'A neuron is one cell, but it can talk to thousands of others.';
  });
}

const grid = document.getElementById('grid')!;
for (const st of STYLES) {
  const el = document.createElement('section'); el.className = 'opt';
  el.innerHTML = `
    <div class="phone">
      <canvas></canvas>
      <div class="top"><span class="brand">NEXULA</span><span class="chip">LEVEL 1 · WHOLE NEURON</span></div>
      <div class="sheet">
        <div class="k idx"></div>
        <h2></h2>
        <p class="desc"></p>
        <div class="dyk"><div class="k">Did you know</div><p class="fact"></p></div>
        <div class="row"><button class="prev">←</button><button class="fire">Fire a signal</button><button class="next">Next →</button></div>
      </div>
    </div>
    <div class="meta"><div class="k">Option ${st.tag}</div><h3>${st.name}</h3><p>${st.notes}</p></div>`;
  grid.appendChild(el);
  views.push(makeView(st, el));
}
renderSheets();
const step = (d: number) => { state.sel = state.sel === null ? (d > 0 ? 0 : L1.length - 1) : (state.sel + d + L1.length) % L1.length; renderSheets(); };
document.querySelectorAll<HTMLElement>('.next').forEach(b => b.onclick = () => step(1));
document.querySelectorAll<HTMLElement>('.prev').forEach(b => b.onclick = () => step(-1));

const doLayout = () => views.forEach(v => v.layout());
doLayout(); addEventListener('resize', doLayout); document.fonts?.ready.then(doLayout);

let clock = 0, last = performance.now();
const autoAt = views.map((_, i) => 1.5 + i * 1.6);
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, .1); last = now; clock += dt;
  views.forEach((v, i) => { if (clock > autoAt[i]) { v.fire(); autoAt[i] = clock + 7.5; } v.tick(dt, clock); });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

(document.getElementById('grain') as HTMLInputElement).oninput = e => state.grain = +(e.target as HTMLInputElement).value;
(document.getElementById('speed') as HTMLInputElement).oninput = e => state.speed = +(e.target as HTMLInputElement).value;
(document.getElementById('glass') as HTMLInputElement).oninput = e => state.glass = +(e.target as HTMLInputElement).value;
(document.getElementById('calm') as HTMLInputElement).oninput = e => state.calm = +(e.target as HTMLInputElement).value;
document.getElementById('fireAll')!.onclick = () => views.forEach(v => v.fire());
document.getElementById('clearSel')!.onclick = () => { state.sel = state.sel === null ? 7 : null; renderSheets(); };
document.querySelectorAll<HTMLElement>('#fonts button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#fonts button').forEach(x => x.classList.toggle('on', x === b));
  document.documentElement.style.setProperty('--title', `'${b.dataset.f}'`);
});
