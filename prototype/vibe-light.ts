/**
 * Vibe test, round 7: ten light backgrounds (three from the grainy gradient posters), around the clean neuron
 * (./neuron-shape.ts). Throwaway design exploration, not part of the app build.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PARTS, L1, type PartId } from '../src/content/parts';
import { buildNeuron } from './neuron-shape';

THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
const PC = Object.fromEntries(PARTS.map(p => [p.id, p])) as Record<PartId, (typeof PARTS)[number]>;

/* ---------- themes ---------- */
interface Style {
  name: string; tag: string; notes: string; bg: number; light: boolean; mood: string;
  tint: number[]; tintMix: number; rim: number[]; rimK: number; iri: number; core: number;
  bloom: [number, number, number]; head: string; trail: string | string[]; grain: number; vig: number; calm: number[];
}
const STYLES: Style[] = [
  { name: 'Flow', tag: '01', bg: 0, light: true, mood: 'Light · slow',
    tint: [.08, .1, .22], tintMix: .85, rim: [.15, .2, .45], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff7a1a', trail: ['#1d3fd8', '#ff7a1a'], grain: 1.8, vig: 0.08, calm: [.94, .92, .87],
    notes: 'The FLOW poster: a grainy band of deep blue melting into orange drifts across the top of warm paper.' },
  { name: 'Shift', tag: '02', bg: 1, light: true, mood: 'Light · slow',
    tint: [.14, .08, .22], tintMix: .85, rim: [.3, .15, .45], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff2d55', trail: ['#5b3df5', '#ff2d55', '#ff8fb1'], grain: 1.8, vig: 0.08, calm: [.94, .92, .87],
    notes: 'The SHIFT poster: a violet-to-red-to-pink ribbon snakes down the right edge.' },
  { name: 'Balance', tag: '03', bg: 2, light: true, mood: 'Light · slow',
    tint: [.1, .07, .07], tintMix: .85, rim: [.3, .15, .1], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff5a1f', trail: ['#ffb020', '#e8262a', '#1a1014'], grain: 1.8, vig: 0.08, calm: [.94, .92, .87],
    notes: 'The BALANCE poster: orange into red into near-black smoke curls up the left edge.' },
  { name: 'Cobalt print', tag: '04', bg: 3, light: true, mood: 'Light · still',
    tint: [.07, .19, .56], tintMix: .85, rim: [.12, .28, .72], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff6a3d', trail: '#ff6a3d', grain: 1.3, vig: 0.08, calm: [.94, .91, .84],
    notes: 'The blue brain print on cream paper. Cobalt ink, faint printed rings, a warm orange signal.' },
  { name: 'Light halo', tag: '05', bg: 4, light: true, mood: 'Light · pulsing',
    tint: [.06, .14, .42], tintMix: .85, rim: [.15, .3, .7], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#2f5bff', trail: '#5b8cff', grain: 1.1, vig: 0.08, calm: [.965, .955, .935],
    notes: 'The dove image, in daylight: pale blue rings ripple out from the cell body on cream.' },
  { name: 'Atlas', tag: '06', bg: 5, light: true, mood: 'Light · still',
    tint: [.24, .14, .09], tintMix: .85, rim: [.4, .25, .15], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#d6342a', trail: '#d6342a', grain: 1.2, vig: 0.08, calm: [.95, .93, .88],
    notes: 'An old anatomy plate: sepia-ink cell on graph paper, with a red signal like a pen mark.' },
  { name: 'Pastel aura', tag: '07', bg: 6, light: true, mood: 'Light · slow',
    tint: [.12, .12, .16], tintMix: .85, rim: [.3, .3, .4], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff3d8b', trail: 'aura', grain: 1.3, vig: 0.08, calm: [.965, .955, .94],
    notes: 'A soft orange, pink and teal bloom in one corner, a charcoal cell, a pink-to-teal signal.' },
  { name: 'Lagoon', tag: '08', bg: 7, light: true, mood: 'Light · slow',
    tint: [.03, .18, .28], tintMix: .85, rim: [.05, .3, .4], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#ff7a4d', trail: '#ff7a4d', grain: 1.1, vig: 0.08, calm: [.8, .92, .93],
    notes: 'The blurred teal wave: pale aqua with a slow band of deeper teal and a coral signal.' },
  { name: 'Morning fog', tag: '09', bg: 8, light: true, mood: 'Light · drifting',
    tint: [.13, .17, .26], tintMix: .85, rim: [.25, .3, .45], rimK: 0.5, iri: 0, core: .1,
    bloom: [0, .1, .99], head: '#e8a317', trail: '#e8a317', grain: 1.1, vig: 0.08, calm: [.97, .965, .96],
    notes: 'The cloud-and-sky image: pale blue fog drifting over a warm morning light, with a gold signal.' },
  { name: 'White room', tag: '10', bg: 9, light: true, mood: 'Light · still',
    tint: [.07, .08, .11], tintMix: .85, rim: [.2, .2, .25], rimK: 0.6, iri: 0.55, core: .1,
    bloom: [0, .1, .99], head: '#7b5cff', trail: 'iri', grain: 0.7, vig: 0.06, calm: [.97, .97, .965],
    notes: 'The simplest: near-white, an ink cell with an oil-on-water edge, a rainbow signal.' },
];

/* ---------- shaders ---------- */
const NOISE = `
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}`;

const BG_FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform int uStyle; uniform vec2 uA,uB; uniform float uCalm,uCalmR,uNight; uniform vec3 uCalmCol;
${NOISE}
vec3 pal(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
vec3 aura(float r){return mix(mix(vec3(1.,.58,.22),vec3(1.,.3,.62),smoothstep(0.,.22,r)),vec3(.15,.75,.85),smoothstep(.2,.5,r));}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y); float t=uTime; vec3 col;
  vec2 c=uA/uRes; c.x*=asp; float rc=length(p-c);
  float j=h(gl_FragCoord.xy)-.5;                      // per-pixel spray for grainy edges
  vec3 paper=vec3(.94,.92,.87)-vec3(.02)*(fbm(p*30.)-.5);
  if(uStyle==0){            // flow
    float s=clamp(p.x/asp,0.,1.);
    float yc=.8+.09*sin(p.x*3.2+.6+t*.08)+.04*sin(p.x*7.-t*.05), w=.06+.06*(1.-s);
    float d=(p.y-yc)+j*.06, a=exp(-d*d/(w*w))*(1.-.75*smoothstep(.8,1.05,s));
    vec3 rc=mix(mix(vec3(.04,.1,.55),vec3(.12,.36,.92),smoothstep(0.,.45,s)),vec3(1.,.55,.12),smoothstep(.4,.9,s));
    rc*=1.-.35*exp(-d*d/(w*w*.12));
    col=mix(paper,rc,a*.92);
  } else if(uStyle==1){     // shift
    float y=uv.y, xc=asp*(.8+.12*sin(y*5.2+.4+t*.08)), w=.05+.03*sin(y*3.+1.);
    float d=(p.x-xc)+j*.05, a=exp(-d*d/(w*w))*smoothstep(0.,.15,y)*smoothstep(1.04,.85,y);
    vec3 rc=mix(mix(vec3(1.,.55,.72),vec3(.95,.18,.24),smoothstep(.1,.45,y)),vec3(.34,.24,.86),smoothstep(.5,.85,y));
    col=mix(paper,rc,a*.9);
  } else if(uStyle==2){     // balance
    float y=uv.y, xc=asp*(.16+.13*sin(y*4.4+2.+t*.08)), w=.06+.03*sin(y*2.6+.3);
    float d=(p.x-xc)+j*.06, a=exp(-d*d/(w*w))*smoothstep(0.,.12,y)*smoothstep(1.06,.8,y);
    vec3 rc=mix(mix(vec3(.08,.05,.07),vec3(.92,.2,.2),smoothstep(.12,.45,y)),vec3(1.,.6,.12),smoothstep(.5,.9,y));
    col=mix(paper,rc,a*.9);
  } else if(uStyle==3){     // cobalt print
    col=vec3(.94,.91,.84);
    col-=vec3(.03,.035,.04)*((fbm(p*vec2(40.,6.))*.5+fbm(p*9.)*.5)-.5)*1.4;
    col-=vec3(.05,.045,.03)*smoothstep(.3,1.2,length((uv-.5)*vec2(1.,1.4)));
    col=mix(col,vec3(.5,.62,.86),pow(.5+.5*cos(rc*90.),14.)*exp(-rc*3.)*.28);
  } else if(uStyle==4){     // light halo
    col=vec3(.965,.955,.935);
    col=mix(col,vec3(.55,.68,.95),pow(.5+.5*cos(rc*70.-t*1.),12.)*exp(-rc*2.6)*.35);
    col=mix(col,vec3(.75,.82,.98),exp(-rc*4.)*.35);
  } else if(uStyle==5){     // atlas
    col=vec3(.95,.93,.88)-vec3(.02,.02,.025)*(fbm(p*25.)-.5);
    vec2 g=abs(fract(p*14.)-.5); col=mix(col,vec3(.55,.4,.3),(1.-smoothstep(0.,.03,min(g.x,g.y)))*.1);
    vec2 G=abs(fract(p*2.8)-.5); col=mix(col,vec3(.55,.4,.3),(1.-smoothstep(0.,.012,min(G.x,G.y)))*.18);
  } else if(uStyle==6){     // pastel aura
    col=vec3(.965,.955,.94);
    vec2 q=p-(vec2(asp*.02,.98)+.05*vec2(sin(t*.12),cos(t*.1)));
    q+=.06*vec2(fbm(p*2.5+t*.05),fbm(p*2.5-t*.05));
    float r=length(q);
    col=mix(col,mix(aura(r),vec3(1.),.25),exp(-r*r*5.)*.6);
  } else if(uStyle==7){     // lagoon
    col=mix(vec3(.86,.94,.95),vec3(.62,.84,.88),uv.y);
    float w=fbm(vec2(p.x*1.2+t*.02,p.y*.8-t*.015));
    float band=exp(-pow((p.x-asp*(.3+.4*w)+.15*sin(p.y*2.+t*.1))*3.,2.));
    col=mix(col,vec3(.12,.58,.68),band*.42);
    col=mix(col,vec3(.95,.98,.98),smoothstep(.55,.8,fbm(p*2.+t*.03))*.35);
  } else if(uStyle==8){     // morning fog
    col=mix(vec3(.985,.975,.965),vec3(.84,.88,.94),smoothstep(.2,1.,uv.y));
    col=mix(col,vec3(1.),smoothstep(.45,.75,fbm(p*1.6+vec2(t*.02,t*.005)))*.5);
    col=mix(col,vec3(.98,.9,.82),smoothstep(.45,0.,uv.y)*.45);
  } else {                  // white room
    col=mix(vec3(.985,.985,.98),vec3(.92,.925,.935),length((uv-vec2(.5,.62))*vec2(1.,1.2)));
  }
  vec2 pa=gl_FragCoord.xy-uA, ba=uB-uA; float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  float dd=length(pa-ba*hh);
  col=mix(col,uCalmCol,.85*uCalm*(1.-smoothstep(uCalmR*.35,uCalmR*1.7,dd)));
  col=mix(col,vec3(.012,.014,.03)+col*.05,uNight*.94);
  gl_FragColor=vec4(col,1.);
}`;

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uGrain: { value: .07 }, uTime: { value: 0 }, uVig: { value: .45 }, uTone: { value: 1 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uGrain,uTime,uVig,uTone; varying vec2 vUv;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      c*=mix(1.-uVig,1.,smoothstep(1.1,.2,length((vUv-.5)*vec2(1.,1.3))));
      c=mix(c,1.-exp(-c*1.35),uTone);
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
uniform vec3 uColor,uRim,uTint,uFlashCol; uniform float uNight,uRimK,uIri,uCore,uAlpha,uSolidA,uGlass,uTime,uLit,uDim,uFlash;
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
  vec3 solid=(base*(.1+dif*.78+dif2)+spec*.7+rim*fr*1.15*uRimK)*dim*(1.+uLit*.3)+uTint*uLit*.14;
  vec3 ghost=(base*uCore*(1.+uLit*2.5)*1.6+rim*fr*2.)*dim*(1.+uLit*1.2);
  vec3 c=mix(solid,ghost,uGlass)+uFlashCol*uFlash*(.6+fr);
  float aS=uSolidA*mix(1.,.8,uDim), aG=clamp(uAlpha*(uCore+fr*1.2)*dim,0.,1.);
  vec3 g=mix(vec3(.85,.9,1.),uTint,.4)*(.12+dif*.22+fr*1.3)*dim*(1.+uLit*.8)+uFlashCol*uFlash*(.6+fr);
  c=mix(c,g,uNight);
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
function sprite(tex: THREE.Texture, color: string, scale: number, light = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, depthTest: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: 0 }));
  s.scale.setScalar(scale); s.renderOrder = 10; return s;
}

/* ---------- shared state ---------- */
const state = { grain: .07, speed: 1, sel: 7 as number | null, glass: 0, calm: .45, dimOnFire: false };
const ALPHA: Partial<Record<PartId, number>> = { soma: .75, myelin: .8, spines: .4, nucleus: .9 };
const SOLID: Partial<Record<PartId, number>> = {};

interface View { tick(dt: number, clock: number): void; fire(): void; layout(): void; select(): void; }
const views: View[] = [];

function makeView(style: Style, root: HTMLElement): View {
  const phone = root.querySelector('.phone') as HTMLElement;
  const cv = phone.querySelector('canvas') as HTMLCanvasElement;
  const sheet = phone.querySelector('.sheet') as HTMLElement;

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 300);
  const controls = new OrbitControls(camera, cv);
  controls.enableZoom = true; controls.zoomSpeed = .6; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = .08; controls.rotateSpeed = .6;

  const time = { value: 0 }, night = { value: 0 };
  const mats = {} as Record<PartId, THREE.ShaderMaterial>;
  const tint = new THREE.Color(...style.tint);
  const mat = (pid: PartId) => mats[pid] ??= new THREE.ShaderMaterial({
    vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG,
    transparent: true, depthWrite: true,
    uniforms: {
      uColor: { value: new THREE.Color(PC[pid].color).lerp(tint, style.tintMix) },
      uRim: { value: new THREE.Color(...style.rim) }, uRimK: { value: style.rimK }, uFlashCol: { value: new THREE.Color(style.light ? style.head : '#fff8ec') },
      uTint: { value: new THREE.Color(PC[pid].color) },
      uIri: { value: style.iri }, uCore: { value: style.core }, uAlpha: { value: ALPHA[pid] ?? 1 },
      uSolidA: { value: SOLID[pid] ?? 1 }, uGlass: { value: state.glass },
      uTime: time, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 }, uNight: night,
    },
  });
  const world = new THREE.Group(); world.rotation.z = -Math.PI / 2 + .42; scene.add(world);
  const N = buildNeuron(mat); world.add(N.spin);

  // background + post
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BG_FRAG,
    uniforms: { uRes: { value: new THREE.Vector2() }, uTime: time, uStyle: { value: style.bg }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uCalm: { value: 0 }, uCalmR: { value: 100 }, uCalmCol: { value: new THREE.Color(...style.calm) }, uNight: { value: 0 } }, depthTest: false, depthWrite: false,
  });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(bgScene, bgCam));
  const main = new RenderPass(scene, camera); main.clear = false; composer.addPass(main);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 512), 0, .5, .6); bloom.enabled = false; composer.addPass(bloom);
  const fin = new ShaderPass(FINAL); composer.addPass(fin);
  fin.uniforms.uVig.value = style.vig; fin.uniforms.uTone.value = style.light ? 0 : 1;
  if (style.light) phone.classList.add('light');

  // signal sprites
  const L = style.light, AURA = ['#ff7a2e', '#ff3d8b', '#1fc8d0'];
  const GRAD = Array.isArray(style.trail) ? style.trail : style.trail === 'aura' ? AURA : null, SOLO = typeof style.trail === 'string' && !GRAD && style.trail !== 'iri' ? style.trail : null;
  const sprites: THREE.Sprite[] = [];
  const head = sprite(STAR, style.head, L ? .9 : 1.5, L); N.body.add(head);
  const TRAIL = 26, trail = Array.from({ length: TRAIL }, (_, i) => {
    const s = sprite(DOT, SOLO ?? '#fff', (L ? .3 : .55) * (1 - i / TRAIL) + .06, L); N.body.add(s); return s;
  });
  const hist: V3[] = [];
  const dends = N.inPaths.map(c => { const s = sprite(DOT, style.head, L ? .22 : .4, L); N.body.add(s); return { s, c }; });
  const outs = N.outPaths.map(c => { const s = sprite(DOT, style.head, L ? .18 : .3, L); N.body.add(s); return { s, c }; });
  const nts = Array.from({ length: 30 }, (_, j) => { const s = sprite(DOT, GRAD ? GRAD[j % GRAD.length] : SOLO ?? '#ffd6f5', L ? .1 : .16, L); N.body.add(s); return { s, v: new V3(), life: 0 }; });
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

  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(phone);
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
    if (!visible) return;
    fin.uniforms.uGrain.value = state.grain * style.grain; fin.uniforms.uTime.value = clock;
    N.spin.rotation.x += dt * .12 * state.speed;

    // selection highlight
    for (const pid of L1) {
      const m = mats[pid]; if (!m) continue;
      const on = state.sel !== null && L1[state.sel] === pid, related = on || (state.sel !== null && L1[state.sel] === 'dendrites' && pid === 'spines');
      const lit = related ? .8 + .2 * Math.sin(clock * 2.4) : 0, dim = state.sel !== null && !related ? .55 : 0;
      const u = m.uniforms, k = 1 - Math.exp(-dt * 4);
      u.uLit.value += (lit - u.uLit.value) * k; u.uDim.value += (dim - u.uDim.value) * k;
      u.uFlash.value = (flash[pid] ?? 0); u.uGlass.value = state.glass;
      if (pid === 'soma') { const want = state.sel !== null && L1[state.sel] === 'nucleus' ? .3 : 1; u.uSolidA.value += (want - u.uSolidA.value) * k; } flash[pid] = (flash[pid] ?? 0) * Math.exp(-dt * 3.5);
    }

    // signal
    let headPos: V3 | null = null;
    if (fireT >= 0) {
      fireT += dt;
      dends.forEach(({ s, c }, i) => {
        const p = Math.min(1, Math.max(0, (fireT - i * .06) / .75));
        s.material.opacity = p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0;
        c.getPointAt(p * p * (3 - 2 * p), s.position);
      });
      if (fireT > .8 && (flash.soma ?? 0) < .05 && fireT < .9) { flash.soma = .8; flash.nucleus = .6; }
      if (fireT > .92 && fireT < 1) flash.hillock = 1;
      if (fireT >= AX0 && fireT < AX1) {
        const k = (fireT - AX0) / HOP, i = Math.floor(k), f = k - i, e = f * f * (3 - 2 * f);
        const u = stops[i] + (stops[i + 1] - stops[i]) * e;
        headPos = N.axonCurve.getPointAt(Math.min(1, u), tmp);
        while (nodeHit < N.nodeU.length && N.nodeU[nodeHit] <= u) { flash.nodes = 1; nodeHit++; }
        flash.axon = Math.max(flash.axon ?? 0, .12);
      } else if (fireT >= AX1 + .4 && !termHit) {
        termHit = true; flash.terminals = 1;
        nts.forEach((p, j) => {
          const b = N.boutons[j % N.boutons.length];
          p.s.position.copy(b.pos); p.life = 1;
          p.v.copy(b.dir).multiplyScalar(.4 + Math.random() * .5).add(new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5));
        });
      }
      outs.forEach(({ s, c }) => {
        const p = Math.min(1, Math.max(0, (fireT - AX1) / .4));
        s.material.opacity = p > 0 && p < 1 ? 1 : 0; c.getPointAt(p, s.position);
      });
      if (fireT > AX1 + 2.2) fireT = -1;
    }
    {
      const ss = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
      const want = !state.dimOnFire || fireT < 0 ? 0 : .7 * (fireT < AX1 + .4 ? ss(fireT / 1.2) : 1 - ss((fireT - AX1 - .4) / 1.6));
      night.value += (want - night.value) * (1 - Math.exp(-dt * 3));
      const nv = night.value;
      bgMat.uniforms.uNight.value = nv;
      bloom.enabled = nv > .02; bloom.strength = .7 * nv;
      fin.uniforms.uTone.value = nv;
      N.body.traverse(o => { const m = (o as THREE.Sprite).material as THREE.SpriteMaterial; if ((o as THREE.Sprite).isSprite) m.blending = nv > .5 ? THREE.AdditiveBlending : THREE.NormalBlending; });
    }
    head.material.opacity += ((headPos ? 1 : 0) - head.material.opacity) * (headPos ? 1 : 1 - Math.exp(-dt * 8));
    if (headPos) { head.position.copy(headPos); hist.unshift(headPos.clone()); if (hist.length > TRAIL) hist.pop(); }
    else if (hist.length) hist.pop();
    trail.forEach((s, i) => {
      if (i < hist.length) {
        s.position.copy(hist[i]); s.material.opacity = (1 - i / TRAIL) * .9;
        if (style.trail === 'iri') s.material.color.copy(col.setHSL((i / TRAIL * .8 + clock * .25) % 1, 1, L ? .5 : .62));
        else if (GRAD) { const f = i / TRAIL * (GRAD.length - 1), k = Math.min(GRAD.length - 2, Math.floor(f)); s.material.color.set(GRAD[k]).lerp(col.set(GRAD[k + 1]), f - k); }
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
      toPx(N.body.localToWorld(new V3(0, 0, 0)), bgMat.uniforms.uA.value);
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
// a page can ask for a subset, in its own order: <main id="grid" data-only="Name, Name">
const only = grid.dataset.only?.split(',').map(x => x.trim());
const SHOWN = only ? only.map((n, i) => ({ ...STYLES.find(s => s.name === n)!, tag: String(i + 1).padStart(2, '0') })) : STYLES;
for (const st of SHOWN) {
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
    <div class="meta"><div class="k">${st.tag} · ${st.mood}</div><h3>${st.name}</h3><p>${st.notes}</p></div>`;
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
const autoAt = views.map((_, i) => 1.5 + (i % 4) * 1.6);
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, .1); last = now; clock += dt;
  views.forEach((v, i) => { if (clock > autoAt[i]) { v.fire(); autoAt[i] = Infinity; } v.tick(dt, clock); });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

(document.getElementById('grain') as HTMLInputElement).oninput = e => state.grain = +(e.target as HTMLInputElement).value;
(document.getElementById('speed') as HTMLInputElement).oninput = e => state.speed = +(e.target as HTMLInputElement).value;
(document.getElementById('glass') as HTMLInputElement).oninput = e => state.glass = +(e.target as HTMLInputElement).value;
(document.getElementById('dim') as HTMLInputElement).onchange = e => state.dimOnFire = (e.target as HTMLInputElement).checked;
(document.getElementById('calm') as HTMLInputElement).oninput = e => state.calm = +(e.target as HTMLInputElement).value;
document.getElementById('fireAll')!.onclick = () => views.forEach(v => v.fire());
document.getElementById('clearSel')!.onclick = () => { state.sel = state.sel === null ? 7 : null; renderSheets(); };
document.querySelectorAll<HTMLElement>('#fonts button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#fonts button').forEach(x => x.classList.toggle('on', x === b));
  document.documentElement.style.setProperty('--title', `'${b.dataset.f}'`);
});
