/**
 * Nexula, Module 1 prototype port.
 * A faithful TypeScript port of prototype/nexula.html (three r128 → current three).
 * Content lives in ./content/parts.ts; this file builds the scene and runs the UI.
 */
import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  PARTS, L1, L2, L3, SCOPES, ACCEPT, FIRE_STAGES, SYN_STAGES,
  type PartContent, type PartId, type Level, type ScopeId,
} from './content/parts';
import { rng, shuffle, EASE, taperTube, subCurve, roundedProfile, capsule } from './lib/util';
import { recordAnswer, saveRoundState, finishRound, getTopic, getResumable, onProgressChange, uuid, sync, type RoundState } from './progress';
import { initAccount, saveCardHtml, accountLineHtml, handleAccountClick, handleAccountInput, handleAccountSubmit, accountFormActive, account } from './account';

// The prototype was tuned on r128, which had no colour management and "legacy" light units.
// Keep colours and lighting looking the same: no sRGB conversion, light intensities × π.
THREE.ColorManagement.enabled = false;
const LIGHT = Math.PI;

const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
type StdMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/* ---------- runtime part records ---------- */
interface Part extends PartContent {
  level: Level;
  meshes: StdMesh[];
  flash: number;
  baseOpacity: number;
  glow: number;
  _c: THREE.Color;
  focus?: V3;
  focusObj?: THREE.Object3D;
}
const BASE_OPACITY: Partial<Record<PartId, number>> = { soma: .42, myelin: .6, pre: .3, post: .35, cleft: .13 };
const GLOW: Partial<Record<PartId, number>> = { spines: .45, nissl: .5, golgi: .6, myelin: .8, vesicles: .75, cleft: .6, pre: .7, post: .7 };
const PART_LIST: Part[] = PARTS.map(c => ({
  ...c, level: c.level ?? 1, meshes: [], flash: 0,
  baseOpacity: BASE_OPACITY[c.id] ?? 1, glow: GLOW[c.id] ?? 1, _c: new THREE.Color(c.color),
}));
const P = Object.fromEntries(PART_LIST.map(p => [p.id, p])) as Record<PartId, Part>;
const rand = rng(11);

/* ---------- renderer / scene ---------- */
const canvas = $<HTMLCanvasElement>('c');
let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  $('loading').textContent = 'Your browser couldn’t start 3D graphics. Try another browser or device.';
  throw new Error('WebGL unavailable');
}
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setClearColor(0x05060d, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05060d, .011);
const camera = new THREE.PerspectiveCamera(40, 1, .02, 500);
camera.position.set(0, 3, 22);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
controls.minDistance = 1.2; controls.maxDistance = 70; controls.rotateSpeed = .7; controls.zoomSpeed = .9;

scene.add(new THREE.AmbientLight(0x8090ff, .55 * LIGHT));
const key = new THREE.DirectionalLight(0xffffff, .9 * LIGHT); key.position.set(5, 8, 10); scene.add(key);
const rim = new THREE.DirectionalLight(0x7c5cff, .7 * LIGHT); rim.position.set(-8, -4, -6); scene.add(rim);

const world = new THREE.Group(); scene.add(world);      // rotated in portrait
const neuron = new THREE.Group(); world.add(neuron);    // idle spin around long axis
const body = new THREE.Group(); neuron.add(body); body.position.x = -4.1;

const pickables: THREE.Object3D[] = [];
function mkMat(p: Part) {
  return new THREE.MeshStandardMaterial({
    color: p.color, emissive: p.color, emissiveIntensity: .28, roughness: .45, metalness: .05,
    transparent: true, opacity: p.baseOpacity, depthWrite: p.baseOpacity >= 1 && p.id !== 'nucleus',
  });
}
function regMesh(pid: PartId, m: StdMesh, parent: THREE.Object3D = body): StdMesh {
  m.userData.part = pid; m.userData.flash = 0;
  m.userData.op = (P[pid].level > 1 || P[pid].decor) ? 0 : P[pid].baseOpacity;
  m.userData.ei = .28;
  parent.add(m); P[pid].meshes.push(m); pickables.push(m);
  return m;
}
function addMesh(pid: PartId, geo: THREE.BufferGeometry, parent?: THREE.Object3D): StdMesh {
  return regMesh(pid, new THREE.Mesh(geo, mkMat(P[pid])), parent);
}
const proxyMat = new THREE.MeshBasicMaterial();
/** Invisible, larger mesh that makes a small part easier to tap. */
function addProxy(pid: PartId, geo: THREE.BufferGeometry, parent: THREE.Object3D = body): THREE.Mesh {
  const m = new THREE.Mesh(geo, proxyMat);
  m.visible = false; m.userData.part = pid; m.userData.proxy = true;
  parent.add(m); pickables.push(m);
  return m;
}

/* soma + nucleus */
const somaGeo = new THREE.SphereGeometry(1, 64, 48);
{
  const pos = somaGeo.attributes.position as THREE.BufferAttribute, v = new V3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); const n = v.clone().normalize();
    const d = 1 + .06 * Math.sin(3 * n.x + 1.3) * Math.sin(4 * n.y + .4) * Math.sin(3 * n.z + 2.1);
    v.multiplyScalar(d); v.x *= 1.08; pos.setXYZ(i, v.x, v.y, v.z);
  }
}
addMesh('soma', somaGeo);
const nuc = addMesh('nucleus', new THREE.SphereGeometry(.42, 40, 32)); nuc.position.set(-.12, .06, 0);

/* hillock */
{
  const hp: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) { const y = i / 24 * .95; hp.push(new THREE.Vector2(.07 + .42 * Math.pow(1 - y / .95, 1.8), y)); }
  const h = addMesh('hillock', new THREE.LatheGeometry(hp, 32)); h.rotation.z = -Math.PI / 2; h.position.x = .72;
}

/* dendrites */
const primaries: THREE.CatmullRomCurve3[] = [];
const allDend: { curve: THREE.CatmullRomCurve3; r0: number; r1: number; depth: number }[] = [];
function grow(start: V3, dir: V3, len: number, r0: number, depth: number) {
  const n = 7, pts = [start.clone()]; let p = start.clone(); const d = dir.clone().normalize();
  for (let i = 1; i <= n; i++) {
    d.add(new V3((rand() - .5) * .55, (rand() - .5) * .55, (rand() - .5) * .55)).normalize();
    p = p.clone().addScaledVector(d, len / n); pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts); const r1 = Math.max(.02, r0 * .32);
  allDend.push({ curve, r0, r1, depth });
  addMesh('dendrites', taperTube(curve, 28, 8, r0, r1));
  addProxy('dendrites', new THREE.TubeGeometry(curve, 12, depth ? .17 : .24, 6, false));
  if (depth === 0) primaries.push(curve);
  if (depth < 2) {
    const nb = depth === 0 ? 2 : 1;
    for (let k = 0; k < nb; k++) {
      const tt = .3 + .45 * rand() + k * .1; const bp = curve.getPointAt(tt), tan = curve.getTangentAt(tt);
      const side = new V3(rand() - .5, rand() - .5, rand() - .5).normalize();
      grow(bp, tan.clone().add(side.multiplyScalar(1.15)).normalize(), len * .55, (r0 + (r1 - r0) * tt) * .8, depth + 1);
    }
  }
}
([[-1, .25, .1], [-.55, .9, .25], [-.5, -.9, -.1], [-.6, .1, .95], [-.6, -.25, -.9], [.05, .85, -.55], [.15, -.8, .55]] as const).forEach(d => {
  const dir = new V3(...d).normalize(); grow(dir.clone().multiplyScalar(.93), dir, 3 + rand() * .9, .17, 0);
});

/* axon, myelin, nodes */
const axonCurve = new THREE.CatmullRomCurve3([new V3(1.6, 0, 0), new V3(3, .18, .1), new V3(5, -.12, -.12), new V3(7, .2, .06), new V3(9, -.06, .12), new V3(11, 0, 0)]);
addMesh('axon', new THREE.TubeGeometry(axonCurve, 220, .075, 10, false));
addProxy('axon', new THREE.TubeGeometry(subCurve(axonCurve, 0, .1), 12, .24, 6, false));
addProxy('axon', new THREE.TubeGeometry(subCurve(axonCurve, .88, 1), 12, .24, 6, false));
const MS = .1, ME = .88, NSEG = 7, GAP = .016, SL = (ME - MS + GAP) / NSEG;
const myelinSegs: StdMesh[] = [], nodes: StdMesh[] = [], nodeU: number[] = [];
for (let i = 0; i < NSEG; i++) {
  const a = MS + i * SL, b = a + SL - GAP, A = axonCurve.getPointAt(a), B = axonCurve.getPointAt(b), L = A.distanceTo(B);
  const m = addMesh('myelin', new THREE.LatheGeometry(roundedProfile(L, .21, .13, 30), 28));
  m.position.copy(A); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); m.userData.u = [a, b]; myelinSegs.push(m);
  const px = addProxy('myelin', new THREE.CylinderGeometry(.34, .34, Math.max(.1, L - .1), 8));
  px.position.copy(A.clone().lerp(B, .5)); px.quaternion.copy(m.quaternion);
  if (i < NSEG - 1) {
    const u = b + GAP / 2; nodeU.push(u); const pos = axonCurve.getPointAt(u), tan = axonCurve.getTangentAt(u);
    const t = addMesh('nodes', new THREE.TorusGeometry(.1, .04, 10, 24)); t.position.copy(pos); t.quaternion.setFromUnitVectors(new V3(0, 0, 1), tan); nodes.push(t);
    addProxy('nodes', new THREE.SphereGeometry(.32, 10, 8)).position.copy(pos);
  }
}

/* terminals */
const E = axonCurve.getPointAt(1), T = axonCurve.getTangentAt(1);
const termCurves: THREE.CatmullRomCurve3[] = [], boutons: StdMesh[] = [];
([[0, 0, 0], [0, .9, .25], [0, -.85, .3], [0, .3, -.9], [0, -.4, -.85]] as const).forEach(s => {
  const dir = T.clone().add(new V3(...s).multiplyScalar(.95)).normalize(); const pts = [E.clone()];
  for (let k = 1; k <= 3; k++) pts.push(E.clone().addScaledVector(dir, k * .5).add(new V3((rand() - .5) * .15, (rand() - .5) * .15, (rand() - .5) * .15)));
  const c = new THREE.CatmullRomCurve3(pts); termCurves.push(c);
  addMesh('terminals', taperTube(c, 20, 8, .065, .042)); addProxy('terminals', new THREE.TubeGeometry(c, 8, .2, 6, false));
  const end = c.getPointAt(1); const bt = addMesh('terminals', new THREE.SphereGeometry(.15, 20, 16)); bt.position.copy(end); bt.userData.dir = dir; boutons.push(bt);
  addProxy('terminals', new THREE.SphereGeometry(.3, 10, 8)).position.copy(end);
});

/* dendritic spines (instanced: two draw calls for thousands of spines) */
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
    const im = new THREE.InstancedMesh(g, mkMat(P.spines), arr.length);
    arr.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
    regMesh('spines', im as unknown as StdMesh);
  });
}

/* ---------- level 2: organelles inside the soma ---------- */
const NUCP = nuc.position.clone(), orgR = rng(21);
const nucleolus = addMesh('nucleolus', new THREE.SphereGeometry(.14, 24, 18)); nucleolus.position.copy(NUCP).add(new V3(.1, .08, .12));
const GOLGI = new V3(.32, .5, .3);
{
  const g = new THREE.Group(); g.position.copy(GOLGI); g.quaternion.setFromUnitVectors(new V3(0, 0, 1), NUCP.clone().sub(GOLGI).normalize()); body.add(g);
  for (let k = 0; k < 5; k++) { const m = addMesh('golgi', new THREE.TorusGeometry(.2 - .016 * k, .024, 8, 28, Math.PI * .95), g); m.position.z = .05 * k; m.scale.set(1, .75, 1); }
  for (let k = 0; k < 7; k++) {
    const a = (k % 2 ? -.12 : Math.PI * 1.07) + (orgR() - .5) * .3, R = .15 + orgR() * .08;
    const v = addMesh('golgi', new THREE.SphereGeometry(.024, 10, 8), g); v.position.set(Math.cos(a) * R, Math.sin(a) * R * .75, .05 * Math.floor(orgR() * 5));
  }
  addProxy('golgi', new THREE.SphereGeometry(.3, 12, 10)).position.copy(GOLGI);
}
const occupied: { p: V3; r: number }[] = [{ p: NUCP, r: .5 }, { p: GOLGI, r: .3 }];
/** Random free spot inside the soma. `xmax` keeps Nissl bodies off the hillock side. */
function freeSpot(rmin: number, rmax: number, clear: number, xmax?: number): V3 | null {
  for (let tr = 0; tr < 500; tr++) {
    const p = new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize().multiplyScalar(rmin + orgR() * (rmax - rmin)); p.x *= 1.05;
    if (xmax !== undefined && p.x > xmax) continue;
    if (occupied.every(o => o.p.distanceTo(p) > o.r + clear)) { occupied.push({ p, r: clear }); return p; }
  }
  return null;
}
const nisslPos: V3[] = [], mitoPos: V3[] = [];
for (let i = 0; i < 11; i++) {
  const c = freeSpot(.5, .84, .17, .3); if (!c) continue; nisslPos.push(c);
  const g = new THREE.Group(); g.position.copy(c); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize()); body.add(g);
  const nd = 3 + Math.floor(orgR() * 2);
  for (let k = 0; k < nd; k++) { const r = .1 + orgR() * .03; const m = addMesh('nissl', new THREE.CylinderGeometry(r, r * .92, .016, 18), g); m.position.y = (k - (nd - 1) / 2) * .034; m.scale.set(1, 1, .7 + orgR() * .3); }
  addProxy('nissl', new THREE.SphereGeometry(.15, 10, 8)).position.copy(c);
}
for (let i = 0; i < 10; i++) {
  const c = freeSpot(.45, .86, .13); if (!c) continue; mitoPos.push(c);
  const m = addMesh('mitochondria', capsule(.22, .045)); m.position.copy(c);
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize());
  [-.05, 0, .05].forEach(y => { const b = addMesh('mitochondria', new THREE.TorusGeometry(.044, .007, 6, 16), m); b.rotation.x = Math.PI / 2; b.position.y = y; });
  addProxy('mitochondria', new THREE.SphereGeometry(.13, 10, 8)).position.copy(c);
}

/* ---------- level 3: synapse ---------- */
const SB = boutons[0], SDIR = (SB.userData.dir as V3).clone();
const syn = new THREE.Group(); syn.position.copy(SB.position).addScaledVector(SDIR, .1335);
syn.quaternion.setFromUnitVectors(new V3(0, 1, 0), SDIR); syn.scale.setScalar(.15); body.add(syn);
const sr3 = rng(33);
function sProxy(pid: PartId, geo: THREE.BufferGeometry, pos: V3) { const m = addProxy(pid, geo, syn); m.position.copy(pos); return m; }
function orient(m: THREE.Object3D, n: V3) { m.quaternion.setFromUnitVectors(new V3(0, 1, 0), n); }
const PRE_C = new V3(0, -.89, 0);
function prePt(th: number, ph: number, off: number) {
  const a = Math.sin(th), c = Math.cos(th);
  const p = new V3(a * Math.cos(ph), .8 * c, a * Math.sin(ph)).add(PRE_C);
  const n = new V3(a * Math.cos(ph), c / .8, a * Math.sin(ph)).normalize();
  if (off) p.addScaledVector(n, off);
  return { p, n };
}
{ const m = addMesh('pre', new THREE.SphereGeometry(1, 48, 36), syn); m.position.copy(PRE_C); m.scale.set(1, .8, 1); }
const preAxon = new THREE.CatmullRomCurve3([new V3(.3, -3.8, .2), new V3(.15, -2.8, .05), new V3(0, -1.9, 0), new V3(0, -1.3, 0)]);
addMesh('pre', taperTube(preAxon, 30, 12, .3, .42), syn);
// vesicles
const vesicles: StdMesh[] = [], docked: StdMesh[] = [];
for (let i = 0; i < 7; i++) {
  const th = .08 + sr3() * .38, ph = i / 7 * Math.PI * 2 + sr3() * .4; const h = prePt(th, ph, -.11), f = prePt(th, ph, -.02);
  const v = addMesh('vesicles', new THREE.SphereGeometry(.085, 16, 12), syn); v.position.copy(h.p);
  v.userData.home = h.p.clone(); v.userData.fuse = f.p.clone(); vesicles.push(v); docked.push(v);
}
for (let tr = 0; tr < 900 && vesicles.length < 40; tr++) {
  const p = new V3((sr3() - .5) * 1.6, -.25 - sr3() * .55, (sr3() - .5) * 1.6);
  const e = p.x * p.x + Math.pow((p.y - PRE_C.y) / .8, 2) + p.z * p.z; if (e > .72) continue;
  if (vesicles.some(v => v.position.distanceTo(p) < .19)) continue;
  const v = addMesh('vesicles', new THREE.SphereGeometry(.085, 16, 12), syn); v.position.copy(p); v.userData.home = p.clone(); vesicles.push(v);
}
// calcium channels
const caPos: V3[] = [], caN: V3[] = [];
for (let i = 0; i < 7; i++) {
  const h = prePt(.3 + sr3() * .25, i / 7 * Math.PI * 2 + .3, 0); caPos.push(h.p); caN.push(h.n);
  const m = addMesh('cachan', new THREE.CylinderGeometry(.05, .05, .17, 12), syn); m.position.copy(h.p); orient(m, h.n);
  const r = addMesh('cachan', new THREE.TorusGeometry(.05, .016, 8, 16), syn); r.position.copy(h.p).addScaledVector(h.n, .085); orient(r, h.n); r.rotateX(Math.PI / 2);
  sProxy('cachan', new THREE.SphereGeometry(.1, 8, 6), h.p);
}
// reuptake transporters
const reuPos: V3[] = [], reuN: V3[] = [];
for (let i = 0; i < 5; i++) {
  const h = prePt(.68 + sr3() * .15, i / 5 * Math.PI * 2 + 1.1, 0); reuPos.push(h.p.clone().addScaledVector(h.n, .08)); reuN.push(h.n);
  const m = addMesh('reuptake', capsule(.2, .06), syn); m.position.copy(h.p); orient(m, h.n); sProxy('reuptake', new THREE.SphereGeometry(.12, 8, 6), h.p);
}
// cleft
addMesh('cleft', new THREE.CylinderGeometry(.8, .8, .17, 48), syn);
// postsynaptic spine + dendrite shaft
const POST_C = new V3(0, .7275, 0);
{
  const m = addMesh('post', new THREE.SphereGeometry(.85, 48, 36), syn); m.position.copy(POST_C); m.scale.set(1, .75, 1);
  const n = addMesh('post', new THREE.CylinderGeometry(.24, .3, 1.1, 24), syn); n.position.set(0, 1.75, 0);
  addMesh('post', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-2.4, 2.9, .3), new V3(-.8, 2.75, .1), new V3(.8, 2.7, -.1), new V3(2.4, 2.55, -.3)]), 40, .55, 20, false), syn);
  const psd = addMesh('post', new THREE.CylinderGeometry(.5, .5, .03, 32), syn); psd.position.set(0, .105, 0);
}
// receptors
const recPos: V3[] = [];
for (let i = 0; i < 11; i++) {
  const th = Math.sqrt(sr3()) * .62, ph = sr3() * Math.PI * 2; const a = Math.sin(th), c = Math.cos(th);
  const p = new V3(.85 * a * Math.cos(ph), -.6375 * c, .85 * a * Math.sin(ph)).add(POST_C);
  const n = new V3(a * Math.cos(ph), -c / .75, a * Math.sin(ph)).normalize();
  const m = addMesh('receptors', new THREE.CylinderGeometry(.045, .055, .15, 10), syn); m.position.copy(p).addScaledVector(n, .02); orient(m, n);
  const cup = addMesh('receptors', new THREE.SphereGeometry(.04, 10, 8), syn); cup.position.copy(p).addScaledVector(n, .1);
  recPos.push(p.clone().addScaledVector(n, .13)); sProxy('receptors', new THREE.SphereGeometry(.1, 8, 6), p);
}
// idle neurotransmitter molecules in the cleft
const ntIdle: StdMesh[] = [];
for (let i = 0; i < 16; i++) {
  const a = sr3() * Math.PI * 2, r = Math.sqrt(sr3()) * .6; const p = new V3(Math.cos(a) * r, (sr3() - .5) * .1, Math.sin(a) * r);
  const m = addMesh('nt', new THREE.SphereGeometry(.03, 10, 8), syn); m.position.copy(p); m.userData.base = p.clone(); m.userData.ph = sr3() * 10; ntIdle.push(m);
  sProxy('nt', new THREE.SphereGeometry(.07, 6, 5), p);
}
// animation pools
function glowMat(col: number) { return new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); }
function pool(n: number, r: number, col: number, parent: THREE.Object3D): GlowMesh[] {
  const g = new THREE.SphereGeometry(r, 10, 8), a: GlowMesh[] = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, glowMat(col)); m.visible = false; parent.add(m); a.push(m); }
  return a;
}
const caIons = pool(16, .035, 0xffe27a, syn), ntP = pool(48, .03, 0xfff07a, syn), synPulse = pool(1, .28, 0xfff1c2, syn)[0];
// partner dendrite (spawned at level 1)
const contact = SB.position.clone().addScaledVector(SDIR, .17);
let perp = new V3(0, 1, 0).cross(SDIR); if (perp.lengthSq() < .01) perp = new V3(0, 0, 1); perp.normalize();
const pCurve = new THREE.CatmullRomCurve3([
  contact.clone().addScaledVector(SDIR, 2.6).addScaledVector(perp, 2.3).add(new V3(0, 0, -.8)),
  contact.clone().addScaledVector(SDIR, 1.5).addScaledVector(perp, 1.15),
  contact.clone().addScaledVector(SDIR, .7).addScaledVector(perp, .3),
  contact.clone().addScaledVector(SDIR, .2),
]);
const partnerTube = addMesh('partner', taperTube(pCurve, 40, 10, .13, .05));
const partnerHead = addMesh('partner', new THREE.SphereGeometry(.075, 16, 12)); partnerHead.position.copy(contact).addScaledVector(SDIR, .09);
let synGrowT = 0; partnerTube.geometry.setDrawRange(0, 0); partnerHead.scale.setScalar(.001);

/* focus points (body-local, or syn-local for level 3) */
P.dendrites.focus = new V3(-2.2, 0, 0); P.soma.focus = new V3(0, 0, 0); P.nucleus.focus = nuc.position.clone(); P.hillock.focus = new V3(1.25, 0, 0);
P.axon.focus = axonCurve.getPointAt(.5);
P.myelin.focus = axonCurve.getPointAt((myelinSegs[3].userData.u[0] + myelinSegs[3].userData.u[1]) / 2);
P.nodes.focus = nodes[2].position.clone(); P.spines.focus = primaries[1].getPointAt(.6);
P.nucleolus.focus = nucleolus.position.clone();
([['pre', new V3(0, -.9, 0)], ['vesicles', new V3(0, -.42, 0)], ['cachan', caPos[0]], ['cleft', new V3(0, 0, 0)], ['nt', new V3(0, 0, 0)],
  ['receptors', recPos[0]], ['post', new V3(0, 1.2, 0)], ['reuptake', reuPos[0]]] as [PartId, V3][]).forEach(([id, v]) => { P[id].focus = v.clone(); P[id].focusObj = syn; });
P.nissl.focus = nisslPos[0].clone(); P.golgi.focus = GOLGI.clone(); P.mitochondria.focus = mitoPos[0].clone();
P.terminals.focus = E.clone().addScaledVector(T, .8);

/* ---------- background ---------- */
function points(n: number, rmin: number, rmax: number, size: number, color: number, op: number) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(rmin + Math.random() * (rmax - rmin));
    a.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
}
const stars = points(1800, 35, 140, .22, 0x8fa0ff, .75); scene.add(stars);
const dust = points(500, 3, 18, .05, 0xb8c4ff, .45); scene.add(dust);
{
  // Faint distant neurons, merged into one LineSegments per neuron.
  const lm = new THREE.LineBasicMaterial({ color: 0x5b6bd6, transparent: true, opacity: .22 }); const r2 = rng(99);
  for (let n = 0; n < 22; n++) {
    const c = new V3(r2() - .5, r2() - .5, r2() - .5).normalize().multiplyScalar(22 + r2() * 30); const seg: V3[] = [];
    const branch = (p: V3, d: V3, len: number, depth: number) => {
      let q = p.clone();
      for (let i = 0; i < 5; i++) {
        d.add(new V3(r2() - .5, r2() - .5, r2() - .5).multiplyScalar(.6)).normalize();
        const nq = q.clone().addScaledVector(d, len / 5); seg.push(q, nq); q = nq;
        if (depth < 2 && r2() < .25) branch(q, d.clone(), len * .5, depth + 1);
      }
    };
    for (let b = 0; b < 6; b++) branch(c, new V3(r2() - .5, r2() - .5, r2() - .5).normalize(), b === 0 ? 9 : 2.5, 0);
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), lm));
  }
}

/* pulses + neurotransmitter particles */
const pulses = pool(8, .12, 0xfff1c2, body);
const nts = pool(70, .045, 0xffd1f0, body);
nts.forEach(m => { m.userData = { v: new V3(), life: 0 }; });

/* ---------- bloom ---------- */
let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null;
try {
  // r128's composer used 8-bit buffers, which clamp colour at 1 before bloom. Current three
  // defaults to half-float (HDR), which makes the bloom far stronger. Keep 8-bit to match.
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType }));
  composer.addPass(new RenderPass(scene, camera));
  // Prototype strength was 0.62 on r128. Since r15x the composite multiplies by 3 and blends
  // premultiplied, so divide by 3 to get the same result (with the 8-bit clamp below).
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .62 / 3, .5, .32);
  // Same for the bloom's own blur buffers: 8-bit caps the glow like r128 did.
  [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]
    .forEach(rt => { rt.texture.type = THREE.UnsignedByteType; });
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
} catch { composer = null; }

/* ---------- layout / camera ---------- */
const layout = { rx: 0, ry: 0, top: 0, F: 1, Fw: 1, portrait: null as boolean | null };
const ov = { target: new V3(), dist: 20, dir: new V3(0, .2, 1).normalize() };
function tanHalf() { return Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); }
/** Camera distance that fits a box of half-size hw×hh into the visible (non-panel) area. */
function distFor(hw: number, hh: number) {
  const w = window.innerWidth, h = window.innerHeight, t = tanHalf();
  const tv = t * (h - layout.ry - layout.top) / layout.F, th = t * (w - layout.rx) / layout.F;
  return Math.max(hh / tv, hw / th);
}
function computeOverview() {
  const rx = neuron.rotation.x; neuron.rotation.x = 0; world.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body), size = new V3(), c = new V3(); box.getSize(size); box.getCenter(c);
  ov.target.copy(c); ov.dist = distFor(size.x / 2, size.y / 2) * 1.04 + size.z * .25;
  neuron.rotation.x = rx; world.updateMatrixWorld(true);
}
function snapOverview() { camera.position.copy(ov.target).addScaledVector(ov.dir, ov.dist); controls.target.copy(ov.target); controls.update(); }
function resize() {
  const w = window.innerWidth, h = window.innerHeight, wide = w >= 820 && w > h;
  if (!w || !h) return;
  layout.rx = wide ? 392 : 0; layout.ry = wide ? 0 : Math.round(h * .42); layout.top = wide ? 40 : 72;
  const portrait = h > w;
  if (portrait !== layout.portrait) { layout.portrait = portrait; world.rotation.z = portrait ? -Math.PI / 2 : 0; }
  renderer.setSize(w, h, false); if (composer) composer.setSize(w, h);
  // Shift the projection so the model centres in the area not covered by the panel.
  const c = (layout.top + h - layout.ry) / 2; let y0: number, F: number;
  if (c <= h / 2) { y0 = h - 2 * c; F = h + y0; } else { y0 = 0; F = 2 * c; }
  layout.F = F; layout.Fw = w + layout.rx; camera.aspect = layout.Fw / F; camera.setViewOffset(layout.Fw, F, layout.rx, y0, w, h);
  camera.updateProjectionMatrix(); computeOverview();
  if (state.mode === 'explore' && !state.selected) { if (state.level > 1) goLevel(.01); else snapOverview(); }
  else if (state.mode === 'explore' && state.selected) focusPart(state.selected, .01);
}
let tween: { p0: V3; t0: V3; p1: V3; t1: V3; s: number; d: number } | null = null;
function flyTo(target: V3, dist: number, dir: V3, dur?: number) {
  dir = dir.clone().normalize();
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: target.clone().addScaledVector(dir, dist), t1: target.clone(), s: performance.now(), d: (dur || 2.4) * 1000 };
}
function goOverview(dur?: number) { flyTo(ov.target, ov.dist, ov.dir, dur); }
function focusPart(id: PartId, dur?: number) {
  const p = P[id]; world.updateMatrixWorld(true);
  const tgt = (p.focusObj || body).localToWorld(p.focus!.clone());
  const dir = camera.position.clone().sub(controls.target).normalize().add(ov.dir).normalize();
  flyTo(tgt, distFor(p.size, p.size) * 1.8, dir, dur);
}

/* ---------- state ---------- */
type QType = 'name' | 'find';
interface QuizQ { target: PartId; lv: Level; type: QType }
interface Quiz {
  scope: ScopeId; qs: QuizQ[]; i: number; score: number; missed: PartId[];
  roundId: string; best: number | null;
  target: PartId; type: QType; answered: boolean; picked: PartId | null; correct: boolean | null; opts: PartId[];
}
const state = {
  mode: 'explore' as 'explore' | 'quiz',
  selected: null as PartId | null,
  hover: null as PartId | null,
  quiz: null as Quiz | null,
  lastInput: 0,
  level: 1 as Level,
  synAdded: false,
};
function canPick(pid: PartId) {
  const lv = state.level;
  return lv === 1 ? (P[pid].level === 1 && !P[pid].decor) : lv === 2 ? L2.includes(pid) : L3.includes(pid);
}

/* ---------- picking ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
/** Lower number wins when several parts are under the finger at similar depth. */
const PRI: Partial<Record<PartId, number>> = { nt: 0, vesicles: 1, cachan: 1, receptors: 1, reuptake: 1, cleft: 2, pre: 3, post: 3, nucleolus: 0, nucleus: 1, nodes: 1, spines: 1, nissl: 1, golgi: 1, mitochondria: 1, hillock: 2, terminals: 2 };
function pick(cx: number, cy: number): PartId | null {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(pickables, false).filter(h => canPick(h.object.userData.part)); if (!hits.length) return null;
  const d0 = hits[0].distance, win = state.level === 3 ? .12 : state.level === 2 ? .6 : 2.2; let best: PartId | null = null, bp = 9;
  for (const h of hits) {
    if (h.distance > d0 + win) break;
    const pid = h.object.userData.part as PartId, pr = PRI[pid] ?? 3;
    if (pr < bp) { bp = pr; best = pid; }
  }
  return best;
}
let down: { x: number; y: number; t: number } | null = null; const tip = $('tip');
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; state.lastInput = performance.now(); });
canvas.addEventListener('pointerup', e => {
  if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (dx * dx + dy * dy < 64 && performance.now() - down.t < 600) onTap(pick(e.clientX, e.clientY));
  down = null;
});
let hoverReq: { x: number; y: number } | null = null;
canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || down) return; hoverReq = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerleave', () => { state.hover = null; tip.style.opacity = '0'; });
controls.addEventListener('start', () => { state.lastInput = performance.now(); tween = null; });
function doHover() {
  if (!hoverReq) return; const { x, y } = hoverReq; hoverReq = null; const pid = pick(x, y);
  const q = state.quiz, tappable = state.mode === 'explore' || (q && q.type === 'find' && !q.answered);
  canvas.style.cursor = pid && tappable ? 'pointer' : 'grab';
  state.hover = state.mode === 'explore' ? pid : null;
  if (state.mode === 'explore' && pid) { tip.textContent = P[pid].name; tip.style.left = (x + 14) + 'px'; tip.style.top = (y + 12) + 'px'; tip.style.opacity = '1'; }
  else tip.style.opacity = '0';
}
function onTap(pid: PartId | null) {
  if (state.mode === 'explore') { if (pid) select(pid); }
  else { const q = state.quiz; if (q && q.type === 'find' && !q.answered && pid) answer(pid); }
}

/* ---------- explore ---------- */
const panel = $('panel');
function listFor(): PartId[] { return state.level === 3 ? L3 : state.level === 2 ? L2 : L1; }
function camDir() { return camera.position.clone().sub(controls.target).normalize().add(ov.dir).normalize(); }
function goInside(dur?: number) { world.updateMatrixWorld(true); flyTo(body.localToWorld(new V3(0, 0, 0)), distFor(1.15, 1.15) * 1.35, camDir(), dur); }
function goSynapse(dur?: number) { world.updateMatrixWorld(true); flyTo(syn.localToWorld(new V3(0, 0, 0)), distFor(.36, .36) * 1.1, camDir(), dur); }
function goLevel(dur?: number) { if (state.level === 3) goSynapse(dur); else if (state.level === 2) goInside(dur); else goOverview(dur); }
function levelOf(id: PartId): Level { if (L3.includes(id)) return 3; if (state.level === 2 && L2.includes(id)) return 2; return L1.includes(id) ? 1 : 2; }
function select(id: PartId) { const lv = levelOf(id); if (lv !== state.level) stopAllFire(); state.level = lv; state.selected = id; focusPart(id); render(); }
function deselect() { state.selected = null; goLevel(); render(); }
function setLevel(lv: Level) { stopAllFire(); state.level = lv; state.selected = null; goLevel(); render(); }
function enterInside() { setLevel(2); }
function exitInside() { setLevel(1); }
function addSynapse() {
  if (!state.synAdded) { state.synAdded = true; synGrowT = performance.now(); }
  state.selected = null; state.level = 1;
  world.updateMatrixWorld(true); flyTo(body.localToWorld(contact.clone().addScaledVector(SDIR, .5)), distFor(1.4, 1.4) * 1.6, camDir()); render();
}
function enterSynapse() { if (!state.synAdded) { state.synAdded = true; synGrowT = performance.now() - 5000; } setLevel(3); }
const chip = (id: PartId) => `<button class="chip" data-p="${id}"><i style="background:${P[id].color};box-shadow:0 0 8px ${P[id].color}"></i>${P[id].name}</button>`;
function synCard() {
  return state.synAdded
    ? `<button class="card" data-syn><span class="kicker">Level 3</span><b>Zoom into the synapse →</b><span>Vesicles, calcium channels, receptors, reuptake and more</span></button>`
    : `<button class="card" data-addsyn><span class="kicker">Level 3</span><b>+ Add a synapse</b><span>Grow a connection from an axon terminal onto the next neuron</span></button>`;
}
function renderExplore() {
  const sel = state.selected, firing = !!fire, sfiring = !!sfire, lv = state.level, list = listFor();
  const fireBtn = `<button class="btn primary" data-fire ${firing ? 'disabled' : ''}>⚡ Fire a signal</button>`;
  const sfireBtn = `<button class="btn primary" data-sfire ${sfiring ? 'disabled' : ''}>⚡ Fire across the synapse</button>`;
  const back = `<button class="btn ghost wide" data-outside>← Back to the whole neuron</button>`;
  if (!sel && lv === 1) {
    panel.innerHTML = `<h2>Anatomy of a neuron</h2>
    <p class="lead">Neurons are the cells that carry signals through your brain and body. Tap any part to see what it does, or fire a signal to watch one travel through.</p>
    ${fireBtn}<div class="label">Parts</div><div class="chips">${L1.map(chip).join('')}</div>
    <button class="card" data-inside><span class="kicker">Level 2</span><b>Look inside the cell body →</b><span>Nucleolus, Nissl bodies, Golgi apparatus, mitochondria</span></button>
    ${synCard()}
    <p class="hint">Drag to rotate · pinch or scroll to zoom</p>`;
    panel.scrollTop = 0; return;
  }
  if (!sel && lv === 2) {
    panel.innerHTML = `<div class="kicker">Level 2</div><h2>Inside the cell body</h2>
    <p class="lead">This is where the neuron makes and packages everything it needs to survive and signal. Tap an organelle to see what it does.</p>
    <div class="label">Organelles</div><div class="chips">${L2.map(chip).join('')}</div>${back}`;
    panel.scrollTop = 0; return;
  }
  if (!sel && lv === 3) {
    panel.innerHTML = `<div class="kicker">Level 3</div><h2>The synapse</h2>
    <p class="lead">This is where one neuron passes its message to the next. The electrical signal becomes a chemical one, crosses the gap, then becomes electrical again. Tap any part, or fire a signal across to watch it step by step.</p>
    ${sfireBtn}<div class="label">Parts of the synapse</div><div class="chips">${L3.map(chip).join('')}</div>${back}`;
    panel.scrollTop = 0; return;
  }
  const p = P[sel!], i = list.indexOf(sel!);
  const extra = sel === 'soma' ? `<button class="btn primary" data-inside>🔬 Look inside the cell body</button>`
    : sel === 'terminals' ? (state.synAdded ? `<button class="btn primary" data-syn>🔬 Zoom into the synapse</button>` : `<button class="btn primary" data-addsyn>+ Add a synapse</button>`)
    : lv === 3 ? sfireBtn + back : lv === 2 ? back : fireBtn;
  const kick = lv === 3 ? 'The synapse · ' : lv === 2 ? 'Inside the cell body · ' : '';
  panel.innerHTML = `<div class="head"><i class="dot" style="background:${p.color};box-shadow:0 0 12px ${p.color}"></i><span class="kicker">${kick}${i + 1} of ${list.length}</span></div>
    <h2>${p.name}</h2><p>${p.desc}</p><div class="fact"><b>Did you know?</b> ${p.fact}</div>
    <div class="row"><button class="btn ghost" data-nav="-1">← Prev</button><button class="btn ghost" data-nav="all">${lv === 2 ? 'All organelles' : 'All parts'}</button><button class="btn ghost" data-nav="1">Next →</button></div>
    ${extra}`;
  panel.scrollTop = 0;
}

/* ---------- quiz ---------- */
function scopeQs(sc: ScopeId): { target: PartId; lv: Level }[] {
  const L2b = L2.filter(x => x !== 'nucleus'), tag = (ids: PartId[], lv: Level) => ids.map(id => ({ target: id, lv }));
  if (sc === 'neuron') return tag(shuffle(L1), 1);
  if (sc === 'cell') return tag(shuffle(L2), 2);
  if (sc === 'synapse') return tag(shuffle(L3), 3);
  return tag(shuffle(L1), 1).concat(tag(shuffle(L2b), 2), tag(shuffle(L3), 3));
}
function scopeCount(sc: ScopeId) { return scopeQs(sc).length; }
function startQuiz(sc: ScopeId) {
  let f = 0;
  const qs: QuizQ[] = scopeQs(sc).map(q => { let type: QType = (f++ % 2) ? 'find' : 'name'; if (P[q.target].nofind) type = 'name'; return { ...q, type }; });
  state.quiz = { scope: sc, qs, i: 0, score: 0, missed: [], roundId: uuid(), best: null, target: qs[0].target, type: qs[0].type, answered: false, picked: null, correct: null, opts: [] };
  loadQ();
}
/** Pick up an unfinished round saved in progress (this device or synced from another). */
function resumeQuiz(sc: ScopeId) {
  const st = getTopic(sc)?.state;
  const valid = st && st.i > 0 && st.i < st.qs.length && st.qs.every(x => x.target in P && (x.type === 'name' || x.type === 'find'));
  if (!st || !valid) return startQuiz(sc);
  const qs = st.qs as QuizQ[], cur = qs[st.i];
  state.quiz = { scope: sc, qs, i: st.i, score: st.score, missed: st.missed.filter(x => x in P) as PartId[], roundId: st.round_id, best: null,
    target: cur.target, type: cur.type, answered: false, picked: null, correct: null, opts: [] };
  loadQ();
}
function roundSnapshot(q: Quiz, nextI: number): RoundState {
  return { round_id: q.roundId, scope: q.scope, qs: q.qs, i: nextI, score: q.score, missed: q.missed.slice() };
}
function loadQ() {
  const q = state.quiz!, cur = q.qs[q.i];
  Object.assign(q, { target: cur.target, type: cur.type, answered: false, picked: null, correct: null });
  state.level = cur.lv;
  if (q.type === 'name') { const others = listFor().filter(x => x !== cur.target); q.opts = shuffle([cur.target, ...shuffle(others).slice(0, 3)]); focusPart(cur.target); }
  else goLevel();
  render();
}
function answer(pid: PartId) {
  const q = state.quiz; if (!q || q.answered) return;
  if ((ACCEPT[q.target] || []).includes(pid)) pid = q.target;
  q.answered = true; q.picked = pid; q.correct = pid === q.target;
  if (q.correct) q.score++; else q.missed.push(q.target);
  recordAnswer({ round_id: q.roundId, topic: q.scope, part_id: q.target, question_type: q.type, picked: pid, correct: q.correct });
  // Save the round as soon as the last answer is in, so leaving before "See results" still counts.
  if (q.i === q.qs.length - 1) q.best = finishRound(q.scope, q.score, q.qs.length, q.missed);
  else saveRoundState(q.scope, roundSnapshot(q, q.i + 1));
  if (q.type === 'find') focusPart(q.target);
  render();
}
function nameLower(id: PartId) { return P[id].name.replace(/^./, c => c.toLowerCase()).replace('ranvier', 'Ranvier').replace('golgi', 'Golgi').replace('nissl', 'Nissl'); }
function renderQuiz() {
  const q = state.quiz;
  if (!q) {
    const resume = getResumable().filter(r => r.scope in SCOPES).map(r =>
      `<button class="card resume" data-resume="${r.scope}"><span class="kicker">Continue where you left off</span><b>${SCOPES[r.scope as ScopeId].name}</b><span>Question ${r.i + 1} of ${r.qs.length} · Score ${r.score}</span></button>`).join('');
    panel.innerHTML = `<h2>Quiz yourself</h2><p class="lead">Pick a topic. You’ll get a mix of “what’s this?” and “find it” questions.</p>
    ${resume}
    <div class="scopes">${(Object.entries(SCOPES) as [ScopeId, { name: string; sub: string }][]).map(([k, v]) => `<button class="card" data-scope="${k}"><span class="kicker">${scopeCount(k)} questions${topicStats(k)}</span><b>${v.name}</b><span>${v.sub}</span>${lastMissedLine(k)}</button>`).join('')}</div>
    ${accountLineHtml()}`;
    panel.scrollTop = 0; return;
  }
  const n = q.qs.length;
  if (q.i >= n) {
    const s = q.score, b = q.best ?? getTopic(q.scope)?.best_score ?? s;
    const msg = s === n ? 'Perfect score. You know this inside out.' : s >= n - 2 ? 'Solid. Just a couple to brush up on.' : s >= n / 2 ? 'Getting there. Review the ones you missed and go again.' : 'Good start. Have a look around Explore mode, then try again.';
    panel.innerHTML = `<div class="kicker">${SCOPES[q.scope].name} · round complete</div><div class="big">${s} / ${n}</div><p>${msg}</p>
     ${saveCardHtml()}
     ${q.missed.length ? `<div class="label">Review</div><div class="chips">${q.missed.map(id => `<button class="chip" data-review="${id}"><i style="background:${P[id].color}"></i>${P[id].name}</button>`).join('')}</div>` : ''}
     <div class="row" style="margin-top:18px"><button class="btn ghost" data-topics>Change topic</button><button class="btn ghost" data-mode="explore">Explore</button></div>
     <button class="btn primary" data-again>Play again</button><p class="hint">Best score: ${b} / ${n}</p>`;
    panel.scrollTop = 0; return;
  }
  const t = P[q.target], lvl = q.qs[q.i].lv, where = lvl === 3 ? ' · The synapse' : lvl === 2 ? ' · Inside the cell body' : '';
  let h = `<div class="qmeta"><span>Question ${q.i + 1} of ${n}${where}</span><span>Score ${q.score}</span></div><div class="bar"><div style="width:${q.i / n * 100}%"></div></div>`;
  if (q.type === 'name') {
    h += `<h2>What’s this structure?</h2>${q.answered ? '' : '<p class="hint" style="margin-top:0!important">It’s the glowing part. Rotate or zoom for a better look.</p>'}
    <div class="opts">${q.opts.map(id => `<button class="opt ${q.answered ? (id === q.target ? 'right' : (id === q.picked ? 'wrong' : '')) : ''}" data-a="${id}" ${q.answered ? 'disabled' : ''}>${P[id].name}</button>`).join('')}</div>`;
  } else {
    h += `<h2>${t.find}</h2>`;
    if (!q.answered) h += `<p class="hint" style="margin-top:0!important">Tap it on the model. Drag to rotate and pinch or scroll to zoom in.</p>`;
  }
  if (q.answered) {
    h += `<div class="fb ${q.correct ? 'ok' : 'no'}"><b>${q.correct ? 'Correct!' : 'Not quite.'}</b>${!q.correct && q.type === 'find' ? `You tapped the ${nameLower(q.picked!)}. ` : ''}${q.correct ? '' : `That’s the <b>${t.name}</b>. `}${t.short}</div>
    <button class="btn primary" data-next>${q.i === n - 1 ? 'See results' : 'Next question →'}</button>`;
  }
  panel.innerHTML = h; panel.scrollTop = 0;
}
function topicStats(sc: ScopeId): string {
  const t = getTopic(sc); if (!t) return '';
  if (t.last_score != null && t.question_count) return ` · Last ${t.last_score}/${t.question_count} · Best ${t.best_score}/${t.question_count}`;
  return t.best_score ? ` · Best ${t.best_score}` : '';
}
function lastMissedLine(sc: ScopeId): string {
  const t = getTopic(sc); if (!t || t.last_score == null) return '';
  const missed = t.last_missed.filter(x => x in P) as PartId[];
  if (!missed.length) return `<span class="prog ok">All correct last time</span>`;
  const names = missed.slice(0, 3).map(id => P[id].name).join(', ') + (missed.length > 3 ? ` +${missed.length - 3} more` : '');
  return `<span class="prog">Missed last time: ${names}</span>`;
}
function render() { if (state.mode === 'explore') renderExplore(); else renderQuiz(); }
/** Re-render for account/progress changes, but only on screens that show them and never under someone typing. */
function refreshQuizPanel() {
  const q = state.quiz;
  if (state.mode !== 'quiz' || (q && q.i < q.qs.length) || accountFormActive()) return;
  const top = panel.scrollTop; renderQuiz(); panel.scrollTop = top;
}
initAccount(refreshQuizPanel);
onProgressChange(refreshQuizPanel);
window.addEventListener('online', () => { void sync(); });

/* ---------- panel / mode events ---------- */
panel.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return; const d = b.dataset;
  if (d.acct) { handleAccountClick(d.acct); return; }
  if (d.p) select(d.p as PartId);
  else if (d.nav) {
    if (d.nav === 'all') deselect();
    else { const list = listFor(), i = (list.indexOf(state.selected!) + (+d.nav) + list.length) % list.length; select(list[i]); }
  }
  else if ('fire' in d) triggerFire();
  else if ('sfire' in d) triggerSynFire();
  else if ('inside' in d) enterInside();
  else if ('outside' in d) exitInside();
  else if ('addsyn' in d) addSynapse();
  else if ('syn' in d) enterSynapse();
  else if (d.scope) startQuiz(d.scope as ScopeId);
  else if (d.resume) resumeQuiz(d.resume as ScopeId);
  else if ('topics' in d) { state.quiz = null; state.level = 1; goOverview(); render(); }
  else if (d.a) answer(d.a as PartId);
  else if ('next' in d) { const q = state.quiz!; q.i++; if (q.i < q.qs.length) loadQ(); else { state.level = 1; goOverview(); render(); } }
  else if ('again' in d) startQuiz(state.quiz!.scope);
  else if (d.mode) setMode(d.mode as 'explore' | 'quiz');
  else if (d.review) { setMode('explore'); select(d.review as PartId); }
});
panel.addEventListener('input', e => { if (e.target instanceof HTMLInputElement) handleAccountInput(e.target); });
panel.addEventListener('change', e => { if (e.target instanceof HTMLInputElement) handleAccountInput(e.target); });
panel.addEventListener('submit', e => { if (e.target instanceof HTMLFormElement && handleAccountSubmit(e.target)) e.preventDefault(); });
const mE = $('mExplore'), mQ = $('mQuiz');
mE.onclick = () => setMode('explore'); mQ.onclick = () => setMode('quiz');
function stopAllFire() { stopFire(); stopSynFire(); }
function setMode(m: 'explore' | 'quiz') {
  if (state.mode === m && m === 'explore') return;
  stopAllFire(); state.mode = m; state.selected = null; state.hover = null; tip.style.opacity = '0';
  mE.classList.toggle('on', m === 'explore'); mQ.classList.toggle('on', m === 'quiz');
  state.quiz = null; state.level = 1; if (m === 'quiz') neuron.rotation.x = 0;
  goOverview(); render();
}

/* ---------- fire animation (action potential) ---------- */
const caption = $('caption');
let fire: { s: number; stage: number; nf: Record<number, boolean>; nt: boolean } | null = null;
function showCaption(t: string) { caption.textContent = t; caption.classList.add('on'); }
function hideCaption() { caption.classList.remove('on'); }
function triggerFire() {
  if (fire) return;
  if (state.selected || state.level !== 1) { stopSynFire(); state.selected = null; state.level = 1; goOverview(); }
  fire = { s: performance.now() + (tween ? 650 : 0), stage: -1, nf: {}, nt: false }; render();
}
function stopFire() { fire = null; pulses.forEach(p => p.visible = false); nts.forEach(p => p.visible = false); hideCaption(); }
const SEQ = [MS, ...nodeU, ME], JUMP = .14, FIRE_END = 4.7;
function updateFire(now: number) {
  if (!fire) return; const t = (now - fire.s) / 1000; if (t < 0) return;
  let st = 0; for (let i = 0; i < FIRE_STAGES.length; i++) if (t >= FIRE_STAGES[i][0]) st = i;
  if (st !== fire.stage) { fire.stage = st; showCaption(FIRE_STAGES[st][1]); }
  pulses.forEach(p => p.visible = false);
  if (t < 1.05) primaries.forEach((c, i) => { if (i >= pulses.length) return; const kk = (t - i * .05) / .85; if (kk > 0 && kk < 1) { pulses[i].visible = true; c.getPointAt(1 - kk, pulses[i].position); } });
  if (t >= .85 && t < 1.45) P.soma.flash = Math.max(P.soma.flash, 1.5 * Math.sin(Math.PI * (t - .85) / .6));
  if (t >= 1.3 && t < 1.75) {
    P.hillock.flash = Math.max(P.hillock.flash, 1.3); const p = pulses[0]; p.visible = true;
    if (t < 1.5) p.position.set(.72 + .95 * (t - 1.3) / .2, 0, 0); else axonCurve.getPointAt(MS * (t - 1.5) / .25, p.position);
  }
  if (t >= 1.75 && t < 2.95) {
    const p = pulses[0]; p.visible = true;
    if (t < 1.75 + JUMP * 7) {
      const i = Math.min(6, Math.floor((t - 1.75) / JUMP)), loc = (t - 1.75 - i * JUMP) / JUMP, k = Math.min(1, loc / .35), a = SEQ[i], b = SEQ[i + 1];
      axonCurve.getPointAt(a + (b - a) * k, p.position);
      myelinSegs[i].userData.flash = Math.max(myelinSegs[i].userData.flash, .3 * (1 - k) + .05);
      if (k >= 1 && i < 6 && !fire.nf[i]) { fire.nf[i] = true; nodes[i].userData.flash = 2.4; }
    } else axonCurve.getPointAt(Math.min(1, ME + (1 - ME) * (t - 1.75 - JUMP * 7) / .2), p.position);
  }
  if (t >= 2.95 && t < 3.35) { const k = (t - 2.95) / .4; termCurves.forEach((c, i) => { pulses[i].visible = true; c.getPointAt(k, pulses[i].position); }); }
  if (t >= 3.35 && !fire.nt) {
    fire.nt = true; P.terminals.flash = 1.6; let j = 0;
    boutons.forEach(b => {
      for (let k = 0; k < 14 && j < nts.length; k++, j++) {
        const m = nts[j]; m.visible = true; m.position.copy(b.position);
        (m.userData.v as V3).copy(b.userData.dir).multiplyScalar(.7 + Math.random() * .6).add(new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.9));
        m.userData.life = 1;
      }
    });
  }
  if (t > FIRE_END) { stopFire(); if (state.mode === 'explore') render(); }
}

/* ---------- synapse transmission ---------- */
let sfire: { s: number; stage: number; ca: boolean; nt: boolean } | null = null;
function triggerSynFire() {
  if (sfire) return;
  if (state.selected) { state.selected = null; goSynapse(); }
  sfire = { s: performance.now() + (tween ? 800 : 0), stage: -1, ca: false, nt: false }; render();
}
function stopSynFire() {
  if (!sfire) return; sfire = null;
  caIons.forEach(m => m.visible = false); ntP.forEach(m => m.visible = false); synPulse.visible = false;
  vesicles.forEach(v => { v.position.copy(v.userData.home); v.scale.setScalar(1); }); hideCaption();
}
function updateSynFire(now: number) {
  if (!sfire) return; const t = (now - sfire.s) / 1000; if (t < 0) return;
  let st = 0; for (let i = 0; i < SYN_STAGES.length; i++) if (t >= SYN_STAGES[i][0]) st = i;
  if (st !== sfire.stage) { sfire.stage = st; showCaption(SYN_STAGES[st][1]); }
  synPulse.visible = t < .72; if (synPulse.visible) preAxon.getPointAt(Math.min(1, t / .7), synPulse.position);
  if (t >= .55 && t < .95) P.pre.flash = Math.max(P.pre.flash, .6);
  if (t >= .7 && !sfire.ca) {
    sfire.ca = true; P.cachan.flash = 1.5;
    caIons.forEach((m, i) => {
      const k = i % caPos.length, u = m.userData;
      u.a = caPos[k].clone().addScaledVector(caN[k], .45 + Math.random() * .25).add(new V3((Math.random() - .5) * .15, 0, (Math.random() - .5) * .15));
      u.b = caPos[k].clone().addScaledVector(caN[k], -.3 - Math.random() * .2); u.d = Math.random() * .25;
    });
  }
  if (sfire.ca) caIons.forEach(m => {
    const u = m.userData, k = (t - .7 - u.d) / .55; m.visible = k > 0 && k < 1.25;
    if (m.visible) { m.position.lerpVectors(u.a, u.b, Math.min(1, k)); m.material.opacity = k < 1 ? 1 : Math.max(0, 1 - (k - 1) * 4); }
  });
  if (t < 4.6) docked.forEach((v, i) => {
    const k = Math.min(1, (t - 1.35 - i * .05) / .5); if (k <= 0) return;
    v.position.lerpVectors(v.userData.home, v.userData.fuse, Math.min(1, k * 1.6)); v.scale.setScalar(Math.max(.001, 1 - Math.max(0, k - .55) / .45));
  });
  else { const k = Math.min(1, (t - 4.6) / .6); docked.forEach(v => { v.position.copy(v.userData.home); v.scale.setScalar(Math.max(.001, k)); }); }
  if (t >= 1.75 && !sfire.nt) {
    sfire.nt = true;
    ntP.forEach((m, i) => {
      const u = m.userData, v = docked[i % docked.length], j = i % reuPos.length;
      u.a = (v.userData.fuse as V3).clone();
      u.b = recPos[Math.floor(Math.random() * recPos.length)].clone().add(new V3((Math.random() - .5) * .06, 0, (Math.random() - .5) * .06));
      u.d = Math.random() * .4; u.re = i % 2 === 0; u.c = reuPos[j].clone().addScaledVector(reuN[j], .06); u.c2 = reuPos[j].clone().addScaledVector(reuN[j], -.3);
    });
  }
  if (sfire.nt) ntP.forEach(m => {
    const u = m.userData, k = (t - 1.75 - u.d) / .75; if (k <= 0) { m.visible = false; return; }
    m.visible = true; m.material.opacity = 1;
    if (k < 1) { m.position.lerpVectors(u.a, u.b, EASE(k)); m.position.x += Math.sin(k * 9 + u.d * 20) * .03 * (1 - k); }
    else if (t < 3.6) m.position.copy(u.b);
    else if (u.re) {
      const kk = (t - 3.6 - u.d * .5) / .7;
      if (kk < 1) m.position.lerpVectors(u.b, u.c, Math.max(0, kk)); else if (kk < 1.5) m.position.lerpVectors(u.c, u.c2, (kk - 1) / .5); else m.visible = false;
    } else { const kk = (t - 3.6) / .8; m.material.opacity = Math.max(0, 1 - kk); if (kk >= 1) m.visible = false; }
  });
  if (t >= 2.3 && t < 3.4) P.receptors.flash = Math.max(P.receptors.flash, 1.2);
  if (t >= 2.9 && t < 3.6) P.post.flash = Math.max(P.post.flash, .9 * Math.sin(Math.PI * (t - 2.9) / .7));
  if (t >= 4.2 && t < 4.9) P.reuptake.flash = Math.max(P.reuptake.flash, 1.3);
  if (t > 5.4) { stopSynFire(); if (state.mode === 'explore') render(); }
}

/* ---------- appearance: highlights and opacity ease towards their targets ---------- */
const NEUTRAL = new THREE.Color('#5a6690'), WHITE = new THREE.Color('#eafcff');
function applyLooks(dt: number, time: number) {
  const a = 1 - Math.exp(-dt * 3.2), q = state.quiz, lv = state.level, ex = state.mode === 'explore', sel = ex ? state.selected : null;
  for (const p of PART_LIST) {
    let col = p._c, inten = .28, op = p.baseOpacity, pulse = 0;
    if (p.decor) op = (lv === 1 && state.synAdded) ? 1 : 0;
    else if (p.level !== 1) { if (p.level !== lv) op = 0; }
    else if (lv === 2) { if (p.id === 'soma') op = .06; else if (p.id !== 'nucleus') { op *= .22; inten = .1; } }
    else if (lv === 3) { if (p.id === 'terminals') op = 0; else { op *= .07; inten = .06; } }
    if (ex) {
      if (sel) { if (p.id === sel) inten = .9; else if (op > 0) { inten = Math.min(inten, .14); if (!(lv === 2 && p.id === 'soma')) op *= .4; } }
      if (state.hover === p.id && p.id !== sel) inten += .4;
      if (sel === 'nucleus' && lv === 1 && p.id === 'soma') op = .12;
      if (sel === 'axon' && p.id === 'myelin') op = .1;
      if (sel === 'nucleolus' && p.id === 'nucleus') op = .2;
    } else if (q) {
      const tgt = q.target, rev = q.answered, show = q.type === 'name' || rev;
      col = NEUTRAL; inten = Math.min(inten, .16); if (p.id === 'soma' && lv === 1) op = .3;
      if (p.id === tgt) { if (rev) { col = p._c; inten = .9; } else if (q.type === 'name') { col = WHITE; inten = .45; pulse = .3 * Math.sin(time * 5); } }
      else if (rev && q.picked === p.id && !q.correct) { col = p._c; inten = .45; }
      if (show && tgt === 'nucleus' && lv === 1 && p.id === 'soma') op = .12;
      if (show && tgt === 'axon' && p.id === 'myelin') op = .1;
      if (show && tgt === 'nucleolus' && p.id === 'nucleus') op = .2;
    }
    if (lv === 2 && p.id === 'nucleus' && sel !== 'nucleus') op = Math.min(op, .5);
    if (lv === 3 && p.id === 'nucleus') op = Math.min(op, .05);
    if (col !== WHITE) inten *= p.glow;
    for (const m of p.meshes) {
      const u = m.userData; u.op += (op - u.op) * a; u.ei += (inten - u.ei) * a;
      m.material.color.lerp(col, a); m.material.emissive.lerp(col, a);
      m.material.opacity = u.op; m.visible = u.op > .01;
      m.material.emissiveIntensity = Math.max(0, u.ei + pulse + p.flash + u.flash);
    }
  }
}

/* ---------- loop ---------- */
let last = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), time = now / 1000; last = now;
  if (tween) {
    const k = EASE(Math.min(1, (now - tween.s) / tween.d));
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (k >= 1) tween = null;
  }
  if (state.mode === 'explore' && state.level === 1 && !state.selected && now - state.lastInput > 2500) neuron.rotation.x += dt * .12;
  controls.update(); doHover();
  updateFire(now); updateSynFire(now);
  controls.minDistance = state.level === 3 ? .08 : state.level === 2 ? .4 : 1.2;
  if (synGrowT) {
    const k = Math.min(1, (now - synGrowT) / 1800);
    partnerTube.geometry.setDrawRange(0, Math.floor(EASE(k) * 40) * 10 * 6);
    partnerHead.scale.setScalar(Math.max(.001, (k - .85) / .15));
    if (k >= 1) synGrowT = 0;
  }
  if (state.level === 3) for (const m of ntIdle) {
    const u = m.userData, b = u.base as V3;
    m.position.set(b.x + Math.sin(time * 1.3 + u.ph) * .05, b.y + Math.sin(time * 2.1 + u.ph * 2) * .03, b.z + Math.cos(time * 1.1 + u.ph) * .05);
  }
  for (const m of nts) {
    if (!m.visible) continue; const u = m.userData;
    u.life -= dt * .9; m.position.addScaledVector(u.v, dt); u.v.multiplyScalar(.97);
    m.material.opacity = Math.max(0, u.life); if (u.life <= 0) m.visible = false;
  }
  const dec = Math.exp(-dt * 3.5);
  for (const p of PART_LIST) { p.flash *= dec; for (const m of p.meshes) m.userData.flash *= dec; }
  applyLooks(dt, time);
  dust.rotation.y += dt * .01; stars.rotation.y += dt * .002;
  if (!window.innerWidth || !window.innerHeight) return; // hidden / zero-size viewport
  if (composer) composer.render(); else renderer.render(scene, camera);
}
window.addEventListener('resize', resize);
resize(); snapOverview(); render(); loop();
const ld = $('loading'); setTimeout(() => { ld.style.opacity = '0'; setTimeout(() => ld.remove(), 700); }, 150);

// Debug / test hook (same as the prototype's window.__nexula).
(window as unknown as { __nexula: unknown }).__nexula = { state, P, select, setMode, triggerFire, triggerSynFire, answer, enterInside, exitInside, addSynapse, enterSynapse, startQuiz, resumeQuiz, account, camera, bloom, renderer, lights: { key, rim } };
