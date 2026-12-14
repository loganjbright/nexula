/**
 * Matching the membrane close-up to the neuron: four options, each a pair of phones
 * (the neuron at Level 1, rendered with the app's own code, and the zoomed-in membrane).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BG_FRAG, FINAL, NEURON_VERT, NEURON_FRAG, THEMES } from '../src/scene/look';
import { buildNeuron } from '../src/scene/neuron';
import { PARTS } from '../src/content/parts';
import { drawGraph } from '../src/ap/graph';
import { STYLES, TR, FREEZE, sample, phaseOf, layoutPhone, drawPhone, type Phone, type Style } from './membrane-draw';

const AURA = THEMES.find(t => t.id === 'aura')!;
const INK = new THREE.Color(...AURA.ink);

/* ---------- the neuron, rendered once per look ---------- */
/** Pencil-and-ink engraving: hatching that thickens into shadow, with an ink edge. */
const HATCH_FRAG = `
uniform vec3 uInk,uFill; uniform float uPx; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n=normalize(vN), v=normalize(vV); if(!gl_FrontFacing) n=-n;
  float f=1.-abs(dot(n,v));
  vec3 L=normalize(vec3(-.35,.65,.65)); float lit=clamp(dot(n,L)*.5+.5,0.,1.);
  vec2 p=gl_FragCoord.xy/uPx;
  float d1=abs(fract((p.x+p.y)/4.5)-.5)*2., d2=abs(fract((p.x-p.y)/4.5)-.5)*2.;
  float dark=1.-lit;
  float h1=1.-smoothstep(dark*.9-.12,dark*.9,d1);
  float h2=1.-smoothstep(dark*.9-.5,dark*.9-.38,d2);
  float edge=smoothstep(.28,.55,f);
  float ink=clamp(max(max(h1*.85,h2*.85),edge),0.,1.);
  gl_FragColor=vec4(mix(uFill,uInk,ink),1.);
}`;

function renderNeuron(kind: 'app' | 'engraved', w: number, h: number): string {
  const pr = Math.min(2, devicePixelRatio || 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, w / h, .01, 300);
  const mats = new Map<string, THREE.Material>();
  const mat = (pid: string) => {
    if (mats.has(pid)) return mats.get(pid)!;
    const part = PARTS.find(p => p.id === pid);
    let m: THREE.Material;
    if (kind === 'app') {
      const c = new THREE.Color(part?.color ?? '#888').lerp(INK, (part?.level ?? 1) === 1 ? .85 : .4);
      m = new THREE.ShaderMaterial({
        vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG, transparent: true,
        uniforms: {
          uColor: { value: c }, uTint: { value: c.clone() }, uRim: { value: new THREE.Color(...AURA.rim) }, uRimK: { value: .5 },
          uFlashCol: { value: new THREE.Color(AURA.head) }, uCore: { value: .1 }, uAlpha: { value: 1 }, uOp: { value: 1 },
          uGlass: { value: 0 }, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 },
        },
      });
    } else {
      m = new THREE.ShaderMaterial({
        vertexShader: NEURON_VERT, fragmentShader: HATCH_FRAG, side: THREE.DoubleSide,
        uniforms: { uInk: { value: new THREE.Color('#3d2417') }, uFill: { value: new THREE.Color('#efe2c8') }, uPx: { value: pr } },
      });
    }
    mats.set(pid, m); return m;
  };
  const N = buildNeuron(pid => mat(pid));
  // only the whole-neuron parts, as in Level 1
  for (const m of N.body.children.slice()) {
    const pid = m.userData.part as string, part = PARTS.find(p => p.id === pid);
    if ((part && (part.level ?? 1) !== 1) || pid === 'nucleus' || !m.visible) N.body.remove(m);
  }
  const world = new THREE.Group(), neuron = new THREE.Group();
  neuron.add(N.body); neuron.scale.setScalar(1.45); world.add(neuron); scene.add(world);
  world.rotation.z = -Math.PI / 2 + .42;
  world.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(world), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const top = 96, ry = h * .42, regionH = h - ry - top, half = THREE.MathUtils.degToRad(16);
  const D = Math.max((sz.y / 2) / Math.tan(half) * (h / regionH), (sz.x / 2) / (Math.tan(half) * w / h)) * 1.02;
  camera.position.set(c.x, c.y, c.z + D); camera.lookAt(c);
  camera.setViewOffset(w, h, 0, h / 2 - (top + h - ry) / 2, w, h);
  // the app's background and grain
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BG_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uRes: { value: new THREE.Vector2(w * pr, h * pr) }, uTime: { value: 0 }, uStyle: { value: AURA.bg }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2(1, 1) },
      uCalm: { value: 0 }, uCalmR: { value: 1 }, uRing: { value: 0 }, uCalmCol: { value: new THREE.Color(...AURA.calm) } },
  });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));
  const composer = new EffectComposer(renderer); composer.setSize(w, h);
  composer.addPass(new RenderPass(bgScene, bgCam));
  const main = new RenderPass(scene, camera); main.clear = false; composer.addPass(main);
  const fin = new ShaderPass(FINAL); fin.uniforms.uVig.value = AURA.vig; fin.uniforms.uGrain.value = .07 * AURA.grain; composer.addPass(fin);
  composer.render();
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose(); renderer.forceContextLoss();
  return url;
}

/* ---------- page ---------- */
interface Opt { title: string; text: string[]; neuron: 'app' | 'engraved'; style: string; card?: boolean }
const OPTS: Opt[] = [
  { title: '1 · All ink', neuron: 'app', style: 'ink',
    text: ['The close-up speaks the neuron’s language: the same charcoal ink, shaped by soft light and a pale rim, no outlines, no hatching, same background and grain.',
      'Colour is saved for what moves, as the signal is on the neuron: Na⁺ orange, K⁺ teal, and the pink Na⁺ plug.'] },
  { title: '1b · Ink lipids, soft proteins', neuron: 'app', style: 'inksoft',
    text: ['The lipids go full ink, like the neuron. The channels and pump stay soft, muted pastels so the scene doesn’t get heavy.',
      'Same soft light and no outlines, so it still belongs to the neuron.'] },
  { title: '2 · Illustrate the neuron too', neuron: 'engraved', style: 'atlas',
    text: ['Keep the illustrated close-up and bring the neuron to it: an engraved neuron with ink hatching and an ink edge, matching the Atlas plate.',
      'A rough shader to show the idea; it would change the neuron you’ve already signed off.'] },
  { title: '3 · A deliberate switch', neuron: 'app', style: 'cobalt', card: true,
    text: ['The neuron stays as it is. The zoom ends by laying a printed plate over the blurred neuron, so the change of style reads as intentional, like a figure in a book.',
      'Clear and honest, but it feels like leaving the 3D world for a diagram.'] },
];

const rowsEl = document.getElementById('rows')!;
interface Mem { P: Phone; el: HTMLElement; plate: boolean }
const mems: Mem[] = [];
const neuronImgs: { img: HTMLImageElement | HTMLElement; kind: 'app' | 'engraved'; bg: boolean }[] = [];

for (const o of OPTS) {
  const s = STYLES.find(x => x.id === o.style)! as Style;
  const row = document.createElement('section'); row.className = 'row';
  const sheet = `<div class="sheet"><canvas class="g"></canvas><div class="read"></div><div class="kk"></div><h2></h2><p></p><button class="go">Next</button></div>`;
  row.innerHTML = `<div class="about"><div class="k">Option</div><h2>${o.title}</h2>${o.text.map(t => `<p>${t}</p>`).join('')}</div>
    <div class="pair">
      <div><div class="lbl">Level 1 · the neuron</div><div class="phone n"><img class="neu" alt="">
        <div class="top"><div><div class="brand">NEXULA</div><div class="chip">Level 1 · Whole neuron</div></div></div>
        <div class="sheet"><div class="kk">Lesson 2</div><h2>The action potential</h2><p>Zoom into the axon, just past the hillock, to watch a signal start.</p><button class="go">Zoom in</button></div></div></div>
      <div><div class="lbl">Zoomed into the membrane</div><div class="phone m">${o.card ? `<div class="blurbg"></div><div class="plate"><div class="ph"><span>Plate 2</span><span>The axon membrane</span></div><canvas></canvas></div>` : '<canvas></canvas>'}
        <div class="top"><div><div class="brand">NEXULA</div><div class="chip">Lesson 2 · Action potential</div></div></div>
        <div class="cap"></div>${sheet}</div></div>
    </div>`;
  rowsEl.appendChild(row);
  neuronImgs.push({ img: row.querySelector<HTMLImageElement>('.phone.n img')!, kind: o.neuron, bg: false });
  if (o.card) neuronImgs.push({ img: row.querySelector<HTMLElement>('.blurbg')!, kind: 'app', bg: true });
  const m = row.querySelector<HTMLElement>('.phone.m')!, cv = m.querySelector<HTMLCanvasElement>('canvas:not(.g)')!;
  const P: Phone = {
    s, cv, g: cv.getContext('2d')!, graph: m.querySelector<HTMLCanvasElement>('canvas.g')!,
    read: m.querySelector('.read')!, kk: m.querySelector('.kk')!, h2: m.querySelector('h2')!, p: m.querySelector('.sheet p')!, cap: m.querySelector('.cap')!,
    w: 0, h: 0, u: 1, yc: 0, T: 0, bgCv: null, card: !!o.card, ions: [], movers: [], flux: { na: 0, k: 0, leak: 0 }, pumpT: Math.random() * 4, zoom0: -100,
  };
  if (o.card) P.cap.style.display = 'none';
  mems.push({ P, el: m, plate: !!o.card });
}

function relayout() {
  for (const M of mems) {
    layoutPhone(M.P);
    if (M.plate) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d')!; g.fillStyle = '#efe8d6'; g.fillRect(0, 0, 4, 4); M.P.bgCv = c; }
  }
  const ph = document.querySelector<HTMLElement>('.phone.n')!.getBoundingClientRect();
  const cache = new Map<string, string>();
  for (const n of neuronImgs) {
    if (!cache.has(n.kind)) cache.set(n.kind, renderNeuron(n.kind, Math.round(ph.width), Math.round(ph.height)));
    const url = cache.get(n.kind)!;
    if (n.bg) n.img.style.backgroundImage = `url(${url})`; else (n.img as HTMLImageElement).src = url;
  }
}
relayout();
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(relayout, 200); });
document.fonts?.ready.then(() => mems.forEach(M => layoutPhone(M.P)));

let now = 0, frozen: number | null = null, hold = 0;
const setFreeze = (k: string | null) => document.querySelectorAll<HTMLElement>('#freeze button').forEach(b => b.classList.toggle('on', b.dataset.f === k));
const fire = () => { frozen = null; now = 0; hold = 0; setFreeze(null); };
document.getElementById('fire')!.onclick = fire;
document.querySelectorAll<HTMLElement>('.phone.m .go').forEach(b => b.onclick = fire);
document.getElementById('freeze')!.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  frozen = FREEZE[b.dataset.f!]; now = frozen; setFreeze(b.dataset.f!);
});

let last = performance.now();
function frame() {
  requestAnimationFrame(frame);
  const t = performance.now(), dt = Math.min(.05, (t - last) / 1000); last = t;
  let simDt = 0;
  if (frozen === null) {
    if (now < 25) { simDt = Math.min(25 - now, dt); now += simDt; }
    else { hold += dt; if (hold > 2) { now = 0; hold = 0; } }
  }
  const [kk, h2, p] = phaseOf(now), ms = sample(now);
  for (const { P } of mems) {
    drawPhone(P, now, frozen !== null ? dt * .5 : simDt, dt, t / 1000);
    if (P.kk.textContent !== kk) { P.kk.textContent = kk; P.h2.textContent = h2; P.p.textContent = p; P.cap.textContent = h2; }
    P.read.innerHTML = `<b>${ms.mv >= 0 ? '+' : ''}${ms.mv.toFixed(0)} mV</b><span>${now.toFixed(1)} ms</span>`;
    drawGraph(P.graph, TR, { tEnd: 25, now, threshold: -53, accent: AURA.head });
  }
}
frame();
