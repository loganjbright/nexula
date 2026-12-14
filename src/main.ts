/**
 * Nexula, Module 1.
 * Content lives in ./content/parts.ts, the neuron's shape in ./scene/neuron.ts and the look
 * (themes, shaders) in ./scene/look.ts. This file builds the scene and runs the UI.
 */
import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  PARTS, L1, L2, L3, SCOPES, ACCEPT, FIRE_STAGES, SYN_STAGES,
  type PartContent, type PartId, type Level, type ScopeId,
} from './content/parts';
import { rng, shuffle, EASE, taperTube, capsule } from './lib/util';
import { recordAnswer, saveRoundState, finishRound, getTopic, getResumable, onProgressChange, uuid, sync, type RoundState } from './progress';
import { initRecall, renderRecall, recallClick, recallKey, recallActive, recallLevelName, recallShowsAccount, stopRecall, rc } from './recall';
import { initAccount, saveCardHtml, accountLineHtml, handleAccountClick, handleAccountInput, handleAccountSubmit, accountFormActive, account } from './account';
import { buildNeuron, SOMA, NUC_POS, NUC_R, HILL, MS, ME, BOUTON_R } from './scene/neuron';
import { THEMES, BG_FRAG, FINAL, NEURON_VERT, NEURON_FRAG, sprite, type Theme } from './scene/look';
import { buildMembrane, MEMBRANE_STYLES, AX_U } from './ap/membrane';
import { initAP, enterAP, exitAP, renderAP, apClick, apChange, updateAP, ap } from './ap/lesson';
import './sources-ui';

// No colour management: colours in the shaders are used exactly as written.
THREE.ColorManagement.enabled = false;

const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
type AnyMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
type GlowMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/* ---------- runtime part records ---------- */
interface Look { op: number; lit: number; dim: number; glass: number }
interface Part extends PartContent {
  level: Level;
  meshes: THREE.Object3D[];
  mat: THREE.ShaderMaterial;
  flash: number;
  baseOpacity: number;
  look: Look;
  focus?: V3;
  focusObj?: THREE.Object3D;
}
/** Parts drawn as see-through glass shells, so what's inside them shows. */
const GLASS: Partial<Record<PartId, number>> = { pre: .85, post: .85, cleft: 1 };
/** How opaque a glass shell is (rim and centre). */
const ALPHA: Partial<Record<PartId, number>> = { soma: .75, myelin: .8, nucleus: .9, pre: .8, post: .8, cleft: .35 };

function mkMat(c: PartContent) {
  return new THREE.ShaderMaterial({
    vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG, transparent: true, depthWrite: true,
    uniforms: {
      uColor: { value: new THREE.Color(c.color) }, uTint: { value: new THREE.Color(c.color) },
      uRim: { value: new THREE.Color() }, uRimK: { value: .5 }, uFlashCol: { value: new THREE.Color() },
      uCore: { value: .1 }, uAlpha: { value: ALPHA[c.id] ?? 1 },
      uOp: { value: 0 }, uGlass: { value: GLASS[c.id] ?? 0 }, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 },
    },
  });
}
const PART_LIST: Part[] = PARTS.map(c => ({
  ...c, level: c.level ?? 1, meshes: [], flash: 0, mat: mkMat(c),
  baseOpacity: 1, look: { op: (c.level ?? 1) === 1 && !c.decor ? 1 : 0, lit: 0, dim: 0, glass: GLASS[c.id] ?? 0 },
}));
const P = Object.fromEntries(PART_LIST.map(p => [p.id, p])) as Record<PartId, Part>;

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
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .005, 300);
camera.position.set(0, 3, 22);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
controls.minDistance = .8; controls.maxDistance = 140; controls.rotateSpeed = .7; controls.zoomSpeed = .9;

/** The neuron is built small (soma radius 0.46); this scales it up to the app's camera units. */
const S = 1.45;
const world = new THREE.Group(); scene.add(world);      // tilted in portrait
const neuron = new THREE.Group(); world.add(neuron);    // idle spin around the long axis
neuron.scale.setScalar(S);

const pickables: THREE.Object3D[] = [];
function regMesh<M extends THREE.Object3D>(pid: PartId, m: M, parent: THREE.Object3D | null, pickable = true): M {
  m.userData.part = pid;
  if (parent) parent.add(m);
  P[pid].meshes.push(m); if (pickable) pickables.push(m);
  return m;
}
function addMesh(pid: PartId, geo: THREE.BufferGeometry, parent: THREE.Object3D): AnyMesh {
  return regMesh(pid, new THREE.Mesh(geo, P[pid].mat), parent);
}
const proxyMat = new THREE.MeshBasicMaterial();
/** Invisible, larger mesh that makes a small part easier to tap. */
function addProxy(pid: PartId, geo: THREE.BufferGeometry, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, proxyMat);
  m.visible = false; m.userData.part = pid; m.userData.proxy = true;
  parent.add(m); pickables.push(m);
  return m;
}

/* ---------- level 1: the neuron ---------- */
const N = buildNeuron(pid => P[pid].mat);
const body = N.body; neuron.add(body);
const { axonCurve, nodeU } = N;
// Thin parts are tapped through their proxies; only the big, simple meshes are raycast directly.
for (const m of body.children.slice()) regMesh(m.userData.part as PartId, m, null, m.userData.part === 'soma' || m.userData.part === 'nucleus');
{
  // centre the neuron on the spin axis
  const box = new THREE.Box3(), c = new V3();
  for (const id of L1) for (const m of P[id].meshes) box.expandByObject(m);
  box.getCenter(c); body.position.set(-c.x, 0, 0);
}
{
  // tap targets: one merged invisible mesh per part
  const tubes = (curves: THREE.Curve<V3>[], r: number) => curves.map(c => new THREE.TubeGeometry(c, 10, r, 5, false));
  const ball = (p: V3, r: number) => new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z);
  const sub = (a: number, b: number) => new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => axonCurve.getPointAt(a + (b - a) * k / 8)));
  const proxy = (pid: PartId, g: THREE.BufferGeometry[]) => addProxy(pid, mergeGeometries(g), body);
  proxy('dendrites', tubes(N.dendSegs.map(s => s.curve), .16));
  proxy('spines', tubes(N.spineSegs.filter(s => s.leaf).map(s => s.curve), .08));
  proxy('hillock', tubes([N.hill], .17));
  proxy('axon', [...tubes([sub(0, MS), sub(ME, 1)], .13), ...tubes(N.colSegs.map(s => s.curve), .1)]);
  proxy('myelin', tubes(N.myelinU.map(([a, b]) => sub(a, b)), .15));
  proxy('nodes', nodeU.map(u => ball(axonCurve.getPointAt(u), .12)));
  proxy('terminals', [...tubes(N.termSegs.map(s => s.curve), .1), ...N.boutons.map(b => ball(b.pos, .12))]);
}

/* ---------- level 2: organelles inside the soma ---------- */
// Built in units of the soma radius, inside a group scaled down to the soma.
const cell = new THREE.Group(); cell.scale.setScalar(SOMA); body.add(cell);
const NUCP = NUC_POS.clone().divideScalar(SOMA), orgR = rng(21);
const nucleolus = addMesh('nucleolus', new THREE.SphereGeometry(.15, 24, 18), cell); nucleolus.position.copy(NUCP).add(new V3(.12, .1, .14));
nucleolus.renderOrder = -2;
const GOLGI = new V3(.38, .55, .32);
{
  const g = new THREE.Group(); g.position.copy(GOLGI); g.quaternion.setFromUnitVectors(new V3(0, 0, 1), NUCP.clone().sub(GOLGI).normalize()); cell.add(g);
  for (let k = 0; k < 5; k++) { const m = addMesh('golgi', new THREE.TorusGeometry(.2 - .016 * k, .024, 8, 28, Math.PI * .95), g); m.position.z = .05 * k; m.scale.set(1, .75, 1); }
  for (let k = 0; k < 7; k++) {
    const a = (k % 2 ? -.12 : Math.PI * 1.07) + (orgR() - .5) * .3, R = .15 + orgR() * .08;
    const v = addMesh('golgi', new THREE.SphereGeometry(.024, 10, 8), g); v.position.set(Math.cos(a) * R, Math.sin(a) * R * .75, .05 * Math.floor(orgR() * 5));
  }
  addProxy('golgi', new THREE.SphereGeometry(.3, 12, 10), cell).position.copy(GOLGI);
}
const occupied: { p: V3; r: number }[] = [{ p: NUCP, r: NUC_R / SOMA + .04 }, { p: GOLGI, r: .3 }];
/** Random free spot inside the soma. `xmax` keeps Nissl bodies off the hillock side. */
function freeSpot(rmin: number, rmax: number, clear: number, xmax?: number): V3 | null {
  for (let tr = 0; tr < 500; tr++) {
    const p = new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize().multiplyScalar(rmin + orgR() * (rmax - rmin));
    if (xmax !== undefined && p.x > xmax) continue;
    if (occupied.every(o => o.p.distanceTo(p) > o.r + clear)) { occupied.push({ p, r: clear }); return p; }
  }
  return null;
}
const nisslPos: V3[] = [], mitoPos: V3[] = [];
for (let i = 0; i < 11; i++) {
  const c = freeSpot(.55, .84, .16, .3); if (!c) continue; nisslPos.push(c);
  const g = new THREE.Group(); g.position.copy(c); g.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize()); cell.add(g);
  const nd = 3 + Math.floor(orgR() * 2);
  for (let k = 0; k < nd; k++) { const r = .1 + orgR() * .03; const m = addMesh('nissl', new THREE.CylinderGeometry(r, r * .92, .016, 18), g); m.position.y = (k - (nd - 1) / 2) * .034; m.scale.set(1, 1, .7 + orgR() * .3); }
  addProxy('nissl', new THREE.SphereGeometry(.15, 10, 8), cell).position.copy(c);
}
for (let i = 0; i < 10; i++) {
  const c = freeSpot(.5, .86, .12); if (!c) continue; mitoPos.push(c);
  const m = addMesh('mitochondria', capsule(.22, .045), cell); m.position.copy(c);
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(orgR() - .5, orgR() - .5, orgR() - .5).normalize());
  [-.05, 0, .05].forEach(y => { const b = addMesh('mitochondria', new THREE.TorusGeometry(.044, .007, 6, 16), m); b.rotation.x = Math.PI / 2; b.position.y = y; });
  addProxy('mitochondria', new THREE.SphereGeometry(.13, 10, 8), cell).position.copy(c);
}

/* ---------- level 3: synapse ---------- */
// Built in units where the presynaptic terminal has radius 1, then scaled down onto a bouton.
const K3 = BOUTON_R / .15;   // the synapse was designed around a bouton of radius 0.15
const SB = N.boutons[0], SDIR = SB.dir.clone().normalize();
const syn = new THREE.Group(); syn.position.copy(SB.pos).addScaledVector(SDIR, .1335 * K3);
syn.quaternion.setFromUnitVectors(new V3(0, 1, 0), SDIR); syn.scale.setScalar(.15 * K3); body.add(syn);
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
{ const m = addMesh('pre', new THREE.SphereGeometry(1, 48, 36), syn); m.position.copy(PRE_C); m.scale.set(1, .8, 1); m.renderOrder = 2; }
const preAxon = new THREE.CatmullRomCurve3([new V3(.3, -3.8, .2), new V3(.15, -2.8, .05), new V3(0, -1.9, 0), new V3(0, -1.3, 0)]);
addMesh('pre', taperTube(preAxon, 30, 12, .3, .42), syn).renderOrder = 2;
// vesicles
const vesicles: AnyMesh[] = [], docked: AnyMesh[] = [];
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
addMesh('cleft', new THREE.CylinderGeometry(.8, .8, .17, 48), syn).renderOrder = 3;
// postsynaptic spine + dendrite shaft
const POST_C = new V3(0, .7275, 0);
{
  const m = addMesh('post', new THREE.SphereGeometry(.85, 48, 36), syn); m.position.copy(POST_C); m.scale.set(1, .75, 1);
  const n = addMesh('post', new THREE.CylinderGeometry(.24, .3, 1.1, 24), syn); n.position.set(0, 1.75, 0);
  addMesh('post', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-2.4, 2.9, .3), new V3(-.8, 2.75, .1), new V3(.8, 2.7, -.1), new V3(2.4, 2.55, -.3)]), 40, .55, 20, false), syn);
  const psd = addMesh('post', new THREE.CylinderGeometry(.5, .5, .03, 32), syn); psd.position.set(0, .105, 0);
  for (const o of P.post.meshes) o.renderOrder = 2;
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
const ntIdle: AnyMesh[] = [];
for (let i = 0; i < 16; i++) {
  const a = sr3() * Math.PI * 2, r = Math.sqrt(sr3()) * .6; const p = new V3(Math.cos(a) * r, (sr3() - .5) * .1, Math.sin(a) * r);
  const m = addMesh('nt', new THREE.SphereGeometry(.03, 10, 8), syn); m.position.copy(p); m.userData.base = p.clone(); m.userData.ph = sr3() * 10; ntIdle.push(m);
  sProxy('nt', new THREE.SphereGeometry(.07, 6, 5), p);
}
// animation pools: small solid beads that fade in and out
function pool(n: number, r: number, parent: THREE.Object3D): GlowMesh[] {
  const g = new THREE.SphereGeometry(r, 10, 8), a: GlowMesh[] = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 4; parent.add(m); a.push(m); }
  return a;
}
const caIons = pool(16, .035, syn), ntP = pool(48, .03, syn), synPulse = pool(1, .28, syn)[0];
caIons.forEach(m => m.material.color.set('#e0a100'));
// partner dendrite (spawned at level 1): a second neuron's thin dendrite reaching the bouton
const contact = SB.pos.clone().addScaledVector(SDIR, .17 * K3);
let side = new V3(0, 1, 0).cross(SDIR); if (side.lengthSq() < .01) side = new V3(0, 0, 1); side.normalize();
const pCurve = new THREE.CatmullRomCurve3([
  contact.clone().addScaledVector(SDIR, 1.1).addScaledVector(side, 1).add(new V3(0, 0, -.35)),
  contact.clone().addScaledVector(SDIR, .65).addScaledVector(side, .5),
  contact.clone().addScaledVector(SDIR, .28).addScaledVector(side, .12),
  contact.clone().addScaledVector(SDIR, .05),
], false, 'centripetal');
const partnerTube = addMesh('partner', taperTube(pCurve, 40, 10, .035, .014), body);
const partnerHead = addMesh('partner', new THREE.SphereGeometry(.022, 16, 12), body); partnerHead.position.copy(contact).addScaledVector(SDIR, .025);
let synGrowT = 0; partnerTube.geometry.setDrawRange(0, 0); partnerHead.scale.setScalar(.001);

/* focus points (body-local, or cell-/syn-local for levels 2 and 3) */
{
  const centreOf = (pid: PartId) => { const b = new THREE.Box3(); for (const m of P[pid].meshes) { const mm = m as AnyMesh; if (mm.geometry) { mm.geometry.computeBoundingBox(); b.union(mm.geometry.boundingBox!); } } return b.getCenter(new V3()); };
  // dendrites: the middle of the arbour (it surrounds the soma, so lean away from the axon)
  P.dendrites.focus = centreOf('dendrites').add(new V3(-.3, 0, 0));
  P.soma.focus = new V3(0, 0, 0); P.nucleus.focus = NUC_POS.clone(); P.hillock.focus = new V3((HILL.x0 + HILL.x1) / 2, 0, 0);
  P.axon.focus = axonCurve.getPointAt(.5);
  const mu = N.myelinU[2]; P.myelin.focus = axonCurve.getPointAt((mu[0] + mu[1]) / 2);
  P.nodes.focus = axonCurve.getPointAt(nodeU[2]);
  const sp = N.spineSegs.find(s => s.leaf && s.order === 2) ?? N.spineSegs[0]; P.spines.focus = sp.curve.getPointAt(.5);
  // frame the main terminal arbour (the merged mesh also holds the collateral's boutons)
  P.terminals.focus = axonCurve.getPointAt(1).addScaledVector(axonCurve.getTangentAt(1), .3);
}
P.nucleolus.focus = nucleolus.position.clone(); P.nucleolus.focusObj = cell;
P.nissl.focus = nisslPos[0].clone(); P.golgi.focus = GOLGI.clone(); P.mitochondria.focus = mitoPos[0].clone();
P.nissl.focusObj = P.golgi.focusObj = P.mitochondria.focusObj = cell;
([['pre', new V3(0, -.9, 0)], ['vesicles', new V3(0, -.42, 0)], ['cachan', caPos[0]], ['cleft', new V3(0, 0, 0)], ['nt', new V3(0, 0, 0)],
  ['receptors', recPos[0]], ['post', new V3(0, 1.2, 0)], ['reuptake', reuPos[0]]] as [PartId, V3][]).forEach(([id, v]) => { P[id].focus = v.clone(); P[id].focusObj = syn; });

/* ---------- signal sprites (the action potential) ---------- */
const head = sprite(true, .9); body.add(head);
const TRAIL = 26, trail = Array.from({ length: TRAIL }, (_, i) => { const s = sprite(false, .3 * (1 - i / TRAIL) + .06); body.add(s); return s; });
const hist: V3[] = [];
const dends = N.inPaths.map(c => { const s = sprite(false, .36); body.add(s); return { s, c }; });
const outs = N.outPaths.map(c => { const s = sprite(false, .26); body.add(s); return { s, c }; });
const nts = Array.from({ length: 30 }, () => { const s = sprite(false, .1); body.add(s); return { s, v: new V3(), life: 0 }; });

/* ---------- lesson 2: the membrane at the axon initial segment, drawn in 2D over the scene ---------- */
const membrane = buildMembrane(document.getElementById('membrane') as HTMLCanvasElement);
// The dive: one continuous move that turns the axon level and zooms onto a point on its top edge.
// The drawing is fed the camera's own numbers each frame, so it lands exactly on the 3D axon and
// carries on zooming from there; the neuron crossfades out as the drawing takes over.
const AP_U = .035;                 // along the axon: the bare stretch between the hillock and the first myelin, the axon initial segment
const AXON_R = .028;               // the axon's radius in body units (scene/neuron.ts)
const apPoint = new V3(), apMem = new V3(), apUp = new V3(), apDir = new V3();
const DIVE_MS = 4600;
const dive = { on: false, s: 0, d: DIVE_MS, t0: new V3(), dir0: new V3(), up0: new V3(), d0: 1, dEnd: 1, r: .04, fade: 0 };
const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- background + post ---------- */
const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bgMat = new THREE.ShaderMaterial({
  vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BG_FRAG, depthTest: false, depthWrite: false,
  uniforms: {
    uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uStyle: { value: 0 }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() },
    uCalm: { value: .45 }, uCalmR: { value: 100 }, uCalmCol: { value: new THREE.Color() }, uRing: { value: 1 },
  },
});
bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));
let composer: EffectComposer | null = null, fin: ShaderPass | null = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(bgScene, bgCam));
  const main = new RenderPass(scene, camera); main.clear = false; composer.addPass(main);
  fin = new ShaderPass(FINAL); composer.addPass(fin);
} catch { composer = null; fin = null; }

/* ---------- themes (on trial: a small switcher picks one of four) ---------- */
const THEME_KEY = 'nexula.theme';
let theme: Theme = THEMES.find(t => t.id === localStorage.getItem(THEME_KEY)) ?? THEMES[0];
let trailGrad: THREE.Color[] | null = null;
const themesEl = $('themes');
themesEl.innerHTML = THEMES.map(t => `<button data-theme="${t.id}" title="${t.name}" aria-label="Theme: ${t.name}" style="--sw-bg:${t.paper};--sw-ink:rgb(${t.ink.map(x => Math.round(x * 255)).join(',')});--sw-hd:${t.head}"></button>`).join('') + '<span id="themeName"></span>';
themesEl.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  const t = THEMES.find(x => x.id === b.dataset.theme); if (t) applyTheme(t);
});
function applyTheme(t: Theme) {
  theme = t; try { localStorage.setItem(THEME_KEY, t.id); } catch { /* private mode */ }
  const ink = new THREE.Color(...t.ink);
  for (const p of PART_LIST) {
    const u = p.mat.uniforms;
    // whole-neuron parts are drawn in the theme's ink; organelles and synapse parts keep more of their own colour
    (u.uColor.value as THREE.Color).set(p.color).lerp(ink, p.level === 1 ? .85 : .4);
    (u.uRim.value as THREE.Color).setRGB(...t.rim); (u.uFlashCol.value as THREE.Color).set(t.head);
  }
  bgMat.uniforms.uStyle.value = t.bg; (bgMat.uniforms.uCalmCol.value as THREE.Color).setRGB(...t.calm);
  if (fin) fin.uniforms.uVig.value = t.vig;
  renderer.setClearColor(t.paper, 1);
  trailGrad = Array.isArray(t.trail) ? t.trail.map(c => new THREE.Color(c)) : null;
  head.material.color.set(t.head);
  for (const s of trail) s.material.color.set(Array.isArray(t.trail) ? t.trail[0] : t.trail);
  for (const d of [...dends, ...outs]) d.s.material.color.set(t.head);
  nts.forEach((p, j) => p.s.material.color.set(Array.isArray(t.trail) ? t.trail[j % t.trail.length] : t.trail));
  ntP.forEach((m, j) => m.material.color.set(Array.isArray(t.trail) ? t.trail[j % t.trail.length] : t.head));
  synPulse.material.color.set(t.head);
  const css = (c: number[]) => `rgb(${c.map(x => Math.round(x * 255)).join(',')})`;
  membrane.setTube('#' + (P.axon.mat.uniforms.uColor.value as THREE.Color).getHexString(), css(t.rim));   // the 3D axon's own colour
  const root = document.documentElement.style;
  root.setProperty('--paper', t.paper); root.setProperty('--accent', t.head);
  root.setProperty('--ink-3d', `rgb(${t.ink.map(x => Math.round(x * 255)).join(',')})`);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.paper);
  themesEl.querySelectorAll<HTMLElement>('button').forEach(b => b.classList.toggle('on', b.dataset.theme === t.id));
  $('themeName').textContent = t.name;
}
applyTheme(theme);

/* ---------- lesson 2's membrane look: Ink or Soft, shown only in the lesson ---------- */
const memSw = document.createElement('span'); memSw.className = 'memstyles'; memSw.hidden = true;
memSw.innerHTML = MEMBRANE_STYLES.map(s => `<button data-mem="${s.id}" class="mem-${s.id}" title="Membrane: ${s.name}" aria-label="Membrane look: ${s.name}"></button>`).join('') + '<span id="memName"></span>';
themesEl.appendChild(memSw);
function showMemStyle() {
  memSw.querySelectorAll<HTMLElement>('button').forEach(b => b.classList.toggle('on', b.dataset.mem === membrane.style));
  $('memName').textContent = MEMBRANE_STYLES.find(s => s.id === membrane.style)!.name;
}
memSw.addEventListener('click', e => {
  e.stopPropagation();
  const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-mem]'); if (!b) return;
  membrane.setStyle(b.dataset.mem!); showMemStyle();
});
showMemStyle();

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
  const box = new THREE.Box3(), size = new V3(), c = new V3();
  for (const id of L1) for (const m of P[id].meshes) box.expandByObject(m);
  box.getSize(size); box.getCenter(c);
  ov.target.copy(c); ov.dist = distFor(size.x / 2, size.y / 2) * .92 + size.z * .25;
  neuron.rotation.x = rx; world.updateMatrixWorld(true);
}
function snapOverview() { camera.position.copy(ov.target).addScaledVector(ov.dir, ov.dist); controls.target.copy(ov.target); controls.update(); }
function resize() {
  const w = window.innerWidth, h = window.innerHeight, wide = w >= 820 && w > h;
  if (!w || !h) return;
  layout.rx = wide ? 392 : 0; layout.ry = wide ? 0 : Math.round(h * .42); layout.top = wide ? 40 : 96;
  const portrait = h > w;
  // portrait: the neuron runs diagonally down the screen; landscape: left to right
  if (portrait !== layout.portrait) { layout.portrait = portrait; world.rotation.z = portrait ? -Math.PI / 2 + .42 : 0; }
  renderer.setSize(w, h, false); if (composer) composer.setSize(w, h);
  const pr = renderer.getPixelRatio(); (bgMat.uniforms.uRes.value as THREE.Vector2).set(w * pr, h * pr);
  // Shift the projection so the model centres in the area not covered by the panel.
  const c = (layout.top + h - layout.ry) / 2; let y0: number, F: number;
  if (c <= h / 2) { y0 = h - 2 * c; F = h + y0; } else { y0 = 0; F = 2 * c; }
  layout.F = F; layout.Fw = w + layout.rx; camera.aspect = layout.Fw / F; camera.setViewOffset(layout.Fw, F, layout.rx, y0, w, h);
  camera.updateProjectionMatrix(); computeOverview();
  membrane.resize({ w, h, right: layout.rx, top: layout.top + (wide ? 40 : 14), bottom: h - layout.ry - (wide ? 16 : 8) });
  if (state.mode === 'explore' && ap.active) startDive(0);
  else if (state.mode === 'explore' && !state.selected) { if (state.level > 1) goLevel(.01); else snapOverview(); }
  else if (state.mode === 'explore' && state.selected) focusPart(state.selected, .01);
}
let tween: { p0: V3; t0: V3; p1: V3; t1: V3; s: number; d: number } | null = null;
function flyTo(target: V3, dist: number, dir: V3, dur?: number) {
  dir = dir.clone().normalize();
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: target.clone().addScaledVector(dir, dist), t1: target.clone(), s: performance.now(), d: (dur || 2.4) * 1000 };
}
function goOverview(dur?: number) { flyTo(ov.target, ov.dist, ov.dir, dur); }
/** Fly to a part. `side` looks from straight in front (or behind) instead of easing from the current view. */
function focusPart(id: PartId, dur?: number, side?: 'front' | 'back') {
  const p = P[id]; world.updateMatrixWorld(true);
  const tgt = (p.focusObj || body).localToWorld(p.focus!.clone());
  const dir = side === 'front' ? ov.dir.clone() : side === 'back' ? new V3(-ov.dir.x, ov.dir.y, -ov.dir.z)
    : camera.position.clone().sub(controls.target).normalize().add(ov.dir).normalize();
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
  mode: 'explore' as 'explore' | 'quiz' | 'recall',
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
  const d0 = hits[0].distance, win = state.level === 3 ? .045 : state.level === 2 ? .4 : 2.2; let best: PartId | null = null, bp = 9;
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
  if (ap.active) return;
  if (state.mode === 'explore') { if (pid) select(pid); }
  else { const q = state.quiz; if (q && q.type === 'find' && !q.answered && pid) answer(pid); }
}

/* ---------- explore ---------- */
const panel = $('panel');
function listFor(): PartId[] { return state.level === 3 ? L3 : state.level === 2 ? L2 : L1; }
function camDir() { return camera.position.clone().sub(controls.target).normalize().add(ov.dir).normalize(); }
function goInside(dur?: number) { world.updateMatrixWorld(true); flyTo(body.localToWorld(new V3(0, 0, 0)), distFor(.78, .78) * 1.35, camDir(), dur); }
function goSynapse(dur?: number) { world.updateMatrixWorld(true); flyTo(syn.localToWorld(new V3(0, 0, 0)), distFor(.13, .13) * 1.1, camDir(), dur); }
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
  world.updateMatrixWorld(true); flyTo(body.localToWorld(contact.clone().addScaledVector(SDIR, .3)), distFor(.8, .8) * 1.6, camDir()); render();
}
function enterSynapse() { if (!state.synAdded) { state.synAdded = true; synGrowT = performance.now() - 5000; } setLevel(3); }
const chip = (id: PartId) => `<button class="chip" data-p="${id}"><i style="background:${P[id].color}"></i>${P[id].name}</button>`;
function synCard() {
  return state.synAdded
    ? `<button class="card" data-syn><span class="kicker">Level 3</span><b>Zoom into the synapse →</b><span>Vesicles, calcium channels, receptors, reuptake and more</span></button>`
    : `<button class="card" data-addsyn><span class="kicker">Level 3</span><b>+ Add a synapse</b><span>Grow a connection from an axon terminal onto the next neuron</span></button>`;
}
function renderExplore() {
  const sel = state.selected, firing = !!fire, sfiring = !!sfire, lv = state.level, list = listFor();
  const fireBtn = `<div class="fire-row"><button class="btn primary" data-fire ${firing ? 'disabled' : ''}>Fire a signal</button>
    <label class="speed" title="Playback speed"><select id="fireSpeed" aria-label="Playback speed">${SPEEDS.map((o, i) => `<option value="${i}" ${i === speedIx ? 'selected' : ''}>${o.label}</option>`).join('')}</select></label></div>`;
  const sfireBtn = `<button class="btn primary" data-sfire ${sfiring ? 'disabled' : ''}>Fire across the synapse</button>`;
  const back = `<button class="btn ghost wide" data-outside>← Back to the whole neuron</button>`;
  if (!sel && lv === 1) {
    panel.innerHTML = `<h2>Anatomy of a neuron</h2>
    <p class="lead">Neurons are the cells that carry signals through your brain and body. Tap any part to see what it does, or fire a signal to watch one travel through.</p>
    ${fireBtn}<div class="label">Parts</div><div class="chips">${L1.map(chip).join('')}</div>
    <button class="card" data-aplesson><span class="kicker">Lesson 2</span><b>The action potential →</b><span>Zoom into the membrane and watch one spike happen, channel by channel</span></button>
    <button class="card" data-inside><span class="kicker">Level 2</span><b>Look inside the cell body →</b><span>Nucleolus, Nissl bodies, Golgi apparatus, mitochondria</span></button>
    ${synCard()}
    <p class="hint">Drag to rotate · pinch or scroll to zoom</p>
    <button class="src-foot" data-sources>Sources</button>`;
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
  const extra = sel === 'soma' ? `<button class="btn primary" data-inside>Look inside the cell body →</button>`
    : sel === 'hillock' ? `<button class="btn primary" data-aplesson>Watch a spike start here →</button>`
    : sel === 'terminals' ? (state.synAdded ? `<button class="btn primary" data-syn>Zoom into the synapse →</button>` : `<button class="btn primary" data-addsyn>+ Add a synapse</button>`)
    : lv === 3 ? sfireBtn + back : lv === 2 ? back : fireBtn;
  const kick = lv === 3 ? 'The synapse · ' : lv === 2 ? 'Inside the cell body · ' : '';
  panel.innerHTML = `<div class="head"><i class="dot" style="background:${p.color}"></i><span class="kicker">${kick}${pad2(i + 1)} / ${pad2(list.length)}</span></div>
    <h2>${p.name}</h2><p>${p.desc}</p><div class="fact"><b>Did you know</b> ${p.fact}</div>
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
    h += `<h2>What’s this structure?</h2>${q.answered ? '' : '<p class="hint" style="margin-top:0!important">It’s the highlighted part. Rotate or zoom for a better look.</p>'}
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
const pad2 = (n: number) => String(n).padStart(2, '0');
const LEVEL_NAME: Record<Level, string> = { 1: 'Level 1 · Whole neuron', 2: 'Level 2 · Cell body', 3: 'Level 3 · Synapse' };
function render() {
  if (state.mode === 'recall') { renderRecall(); return; }
  if (state.mode === 'explore') { if (ap.active) renderAP(); else renderExplore(); } else renderQuiz();
  setLevelChip();
}
function setLevelChip() {
  if (state.mode === 'recall') { $('levelChip').textContent = recallLevelName(); return; }
  if (state.mode === 'explore' && ap.active) { $('levelChip').textContent = 'Lesson 2 · Action potential'; return; }
  $('levelChip').textContent = state.mode === 'quiz' ? (state.quiz && state.quiz.i < state.quiz.qs.length ? 'Quiz · ' + LEVEL_NAME[state.quiz.qs[state.quiz.i].lv].replace(/^Level \d · /, '') : 'Quiz') : LEVEL_NAME[state.level];
}
/** Re-render for account/progress changes, but only on screens that show them and never under someone typing. */
function refreshQuizPanel() {
  const q = state.quiz;
  if (accountFormActive()) return;
  if (state.mode === 'recall') { if (recallShowsAccount()) { const top = panel.scrollTop; renderRecall(); panel.scrollTop = top; } return; }
  if (state.mode !== 'quiz' || (q && q.i < q.qs.length)) return;
  const top = panel.scrollTop; renderQuiz(); panel.scrollTop = top;
}
/* ---------- lesson 2 ---------- */
/** Aim the dive from wherever the camera is now; `ms` 0 jumps straight to the end. */
function startDive(ms: number) {
  world.updateMatrixWorld(true);
  apPoint.copy(body.localToWorld(axonCurve.getPointAt(AP_U, new V3())));
  const tan = axonCurve.getTangentAt(AP_U, new V3()).transformDirection(body.matrixWorld);
  dive.r = AXON_R * body.getWorldScale(new V3()).x;
  // look at the axon side-on, as close to the current view as possible
  apDir.copy(camera.position).sub(controls.target).normalize();
  if (Math.abs(apDir.dot(tan)) > .9) apDir.set(0, .2, 1).normalize();
  apDir.addScaledVector(tan, -apDir.dot(tan)).normalize();
  // the camera up that lays the axon level across the screen, with the smaller roll
  apUp.crossVectors(apDir, tan).normalize(); if (apUp.dot(camera.up) < 0) apUp.negate();
  apMem.copy(apPoint).addScaledVector(apUp, dive.r);     // the point on the membrane we zoom into
  dive.t0.copy(controls.target); dive.dir0.copy(camera.position).sub(controls.target);
  dive.d0 = dive.dir0.length(); dive.dir0.normalize(); dive.up0.copy(camera.up);
  // end where the axon is as big on screen as the drawing's own axon at full zoom
  dive.dEnd = 2 * dive.r * layout.F / (2 * tanHalf() * AX_U * membrane.unit);
  dive.s = performance.now() - (ms ? 0 : 1e9); dive.d = ms || 1; dive.on = true; tween = null;
}
function updateDive(now: number) {
  if (!dive.on) return;
  // the turn and the zoom start together; the turn is done before the drawing takes over (around k ≈ .5)
  const k = Math.min(1, (now - dive.s) / dive.d), turn = smoothstep(0, .45, k), e = (1 - Math.cos(Math.PI * k)) / 2;
  const dist = Math.exp(Math.log(dive.d0) + (Math.log(dive.dEnd) - Math.log(dive.d0)) * e);
  controls.target.lerpVectors(dive.t0, apMem, turn);
  camera.position.copy(dive.dir0).lerp(apDir, turn).normalize().multiplyScalar(dist).add(controls.target);
  camera.up.copy(dive.up0).lerp(apUp, turn).normalize();
  // hand the camera's view to the drawing: its scale, and where the membrane point is on screen
  const s = dive.dEnd / dist, W = window.innerWidth - layout.rx;
  camera.updateMatrixWorld(); tmpV.copy(apMem).project(camera);
  const px = (tmpV.x + 1) / 2 * window.innerWidth, py = (1 - tmpV.y) / 2 * window.innerHeight;
  dive.fade = smoothstep(.15 * W, .5 * W, s * AX_U * membrane.unit);
  membrane.setView(s, px, py, smoothstep(.45, 1, k), dive.fade);
  if (k >= 1) { dive.on = false; membrane.setView(1, 0, 0, 1, 1); }
}
function enterLesson() {
  stopAllFire(); state.selected = null; state.level = 1; state.hover = null; tip.style.opacity = '0';
  // the patch sits where the axon leaves the hillock: the axon initial segment, where spikes start (Kole et al. 2008)
  world.updateMatrixWorld(true);
  dive.fade = 0; membrane.setView(.001, 0, 0, 0, 0);
  enterAP(); startDive(DIVE_MS); render();
}
let upBack: V3 | null = null;   // leaving the lesson, the camera un-rolls along with the flight back
function exitLesson() { exitAP(); dive.on = false; goOverview(); upBack = camera.up.clone(); render(); }
initAP({
  panel, membrane,
  caption(t) { if (t) showCaption(t); else hideCaption(); },
  accent: () => theme.head,
  exit: exitLesson,
});

initRecall({
  panel,
  show(pid, lv, otherSide) {
    stopAllFire(); state.level = lv; state.selected = null;
    if (pid) focusPart(pid, undefined, otherSide ? 'back' : 'front'); else goLevel();
  },
  flash(pid) { P[pid].flash = 1; },
  caption(t) { if (t) showCaption(t); else hideCaption(); },
  changed: setLevelChip,
});
// physical keyboard for recall
window.addEventListener('keydown', e => {
  if (state.mode !== 'recall' || e.metaKey || e.ctrlKey || e.altKey || accountFormActive()) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key === 'Backspace' ? 'back' : e.key === 'Enter' ? 'enter' : '';
  if (!k || !(/^[a-z ]$/.test(k) || k === 'back' || k === 'enter')) return;
  if (!recallActive()) return;
  e.preventDefault(); recallKey(k);
});
initAccount(refreshQuizPanel);
onProgressChange(refreshQuizPanel);
window.addEventListener('online', () => { void sync(); });

/* ---------- panel / mode events ---------- */
panel.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return; const d = b.dataset;
  if (d.acct) { handleAccountClick(d.acct); return; }
  if (state.mode === 'recall' && recallClick(b)) return;
  if (ap.active && apClick(b)) return;
  if ('aplesson' in d) { enterLesson(); return; }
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
panel.addEventListener('change', e => {
  if (e.target instanceof HTMLInputElement) handleAccountInput(e.target);
  else if (e.target instanceof HTMLSelectElement && apChange(e.target)) return;
  else if (e.target instanceof HTMLSelectElement && e.target.id === 'fireSpeed') { speedIx = +e.target.value; localStorage.setItem('nexula.speed', String(speedIx)); }
});
panel.addEventListener('submit', e => { if (e.target instanceof HTMLFormElement && handleAccountSubmit(e.target)) e.preventDefault(); });
const mE = $('mExplore'), mQ = $('mQuiz'), mR = $('mRecall');
mE.onclick = () => setMode('explore'); mQ.onclick = () => setMode('quiz'); mR.onclick = () => setMode('recall');
function stopAllFire() { stopFire(); stopSynFire(); }
function setMode(m: 'explore' | 'quiz' | 'recall') {
  if (state.mode === m && m === 'explore' && !ap.active) return;
  stopAllFire(); stopRecall(); exitAP(); panel.classList.remove('typing'); state.mode = m; state.selected = null; state.hover = null; tip.style.opacity = '0';
  mE.classList.toggle('on', m === 'explore'); mQ.classList.toggle('on', m === 'quiz'); mR.classList.toggle('on', m === 'recall');
  state.quiz = null; state.level = 1; if (m !== 'explore') neuron.rotation.x = 0;
  dive.on = false; goOverview(); if (camera.up.y < .9999) upBack = camera.up.clone(); render();
}


/* ---------- fire animation (action potential) ---------- */
const caption = $('caption');
let fire: { s: number; stage: number; nodeHit: number; hill: boolean; nt: boolean; rate: number } | null = null;
/* Playback speed. The animation at rate 1 runs about 300 times slower than a real neuron,
   whose whole sequence (inputs summing, the spike, conduction, release) takes roughly 15 ms. */
const SPEEDS = [
  { label: 'Real speed', rate: 300 },
  { label: '100× slower', rate: 3 },
  { label: '300× slower', rate: 1 },
  { label: '1000× slower', rate: .3 },
];
let speedIx = Math.min(SPEEDS.length - 1, Math.max(0, +(localStorage.getItem('nexula.speed') ?? 2) || 0));
let realCaption = 0;
function showCaption(t: string) { caption.textContent = t; caption.classList.add('on'); }
function hideCaption() { caption.classList.remove('on'); }
function triggerFire() {
  if (fire) return;
  if (state.selected || state.level !== 1) { stopSynFire(); state.selected = null; state.level = 1; goOverview(); }
  clearTimeout(realCaption);
  fire = { s: performance.now() + (tween ? 650 : 0), stage: -1, nodeHit: 0, hill: false, nt: false, rate: SPEEDS[speedIx].rate }; render();
}
function stopFire(finished = false) {
  fire = null; if (!finished) { clearTimeout(realCaption); hideCaption(); }
  for (const d of [...dends, ...outs]) d.s.material.opacity = 0;
  if (!finished) for (const p of nts) { p.life = 0; p.s.material.opacity = 0; }
}
// Timeline (seconds), matched to the captions in FIRE_STAGES.
const STOPS = [0, ...nodeU, 1], T_SOMA = .9, T_HILL = 1.3, T_AX = 1.75, T_TERM = 2.95, T_NT = 3.35, FIRE_END = 4.7;
const HOP = (T_TERM - T_AX) / (STOPS.length - 1);
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const tmpV = new V3(), tmpC = new THREE.Color();
function updateFire(now: number, dt: number) {
  let headPos: V3 | null = null;
  const t = fire ? (now - fire.s) / 1000 * fire.rate : -1;
  if (fire && t >= 0 && fire.rate > 50) {
    // real speed: the whole thing is over within a frame, so show it as one flash along the cell
    for (const id of ['dendrites', 'soma', 'hillock', 'axon', 'nodes', 'terminals'] as PartId[]) P[id].flash = 1;
    releaseNT(); stopFire(true);
    showCaption('That was real speed: about 15 ms, start to finish');
    realCaption = window.setTimeout(hideCaption, 2600);
    if (state.mode === 'explore') render();
  } else if (fire && t >= 0) {
    let st = 0; for (let i = 0; i < FIRE_STAGES.length; i++) if (t >= FIRE_STAGES[i][0]) st = i;
    if (st !== fire.stage) { fire.stage = st; showCaption(FIRE_STAGES[st][1]); }
    // 1 · small signals run in from the dendrite tips to the cell body
    dends.forEach(({ s, c }, i) => {
      const p = Math.min(1, Math.max(0, (t - i * .07) / .85));
      s.material.opacity = p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0;
      c.getPointAt(smooth(p), s.position);
    });
    // 2 · the cell body sums them
    if (t >= T_SOMA && t < T_SOMA + .5) { const k = Math.sin(Math.PI * (t - T_SOMA) / .5); P.soma.flash = Math.max(P.soma.flash, .8 * k); P.nucleus.flash = Math.max(P.nucleus.flash, .5 * k); }
    // 3 · threshold at the hillock: the spike starts
    if (t >= T_HILL && !fire.hill) { fire.hill = true; P.hillock.flash = 1; }
    if (t >= T_HILL && t < T_AX) headPos = N.hill.getPointAt(smooth((t - T_HILL) / (T_AX - T_HILL)), tmpV);
    // 4 · saltatory conduction: hop from node to node
    if (t >= T_AX && t < T_TERM) {
      const k = (t - T_AX) / HOP, i = Math.min(STOPS.length - 2, Math.floor(k)), e = smooth(k - i);
      const u = STOPS[i] + (STOPS[i + 1] - STOPS[i]) * e;
      headPos = axonCurve.getPointAt(Math.min(1, u), tmpV);
      while (fire.nodeHit < nodeU.length && nodeU[fire.nodeHit] <= u) { P.nodes.flash = 1; fire.nodeHit++; }
      P.axon.flash = Math.max(P.axon.flash, .12);
    }
    // 5 · into the terminal branches, then neurotransmitter release
    outs.forEach(({ s, c }) => {
      const p = Math.min(1, Math.max(0, (t - T_TERM) / .4));
      s.material.opacity = p > 0 && p < 1 ? 1 : 0; c.getPointAt(p, s.position);
    });
    if (t >= T_NT && !fire.nt) { fire.nt = true; P.terminals.flash = 1; releaseNT(); }
    if (t > FIRE_END) { stopFire(); if (state.mode === 'explore') render(); }
  }
  // the bright head and its fading trail
  head.material.opacity += ((headPos ? 1 : 0) - head.material.opacity) * (headPos ? 1 : 1 - Math.exp(-dt * 8));
  if (headPos) { head.position.copy(headPos); hist.unshift(headPos.clone()); if (hist.length > TRAIL) hist.pop(); }
  else if (hist.length) hist.pop();
  trail.forEach((s, i) => {
    if (i < hist.length) {
      s.position.copy(hist[i]); s.material.opacity = (1 - i / TRAIL) * .9;
      if (trailGrad) { const f = i / TRAIL * (trailGrad.length - 1), k = Math.min(trailGrad.length - 2, Math.floor(f)); s.material.color.copy(trailGrad[k]).lerp(tmpC.copy(trailGrad[k + 1]), f - k); }
    } else s.material.opacity = 0;
  });
  for (const p of nts) {
    if (p.life <= 0) { p.s.material.opacity = 0; continue; }
    const pdt = fire ? dt * Math.min(3, fire.rate) : dt; // released molecules follow the playback speed
    p.life -= pdt * .7; p.s.position.addScaledVector(p.v, pdt); p.v.multiplyScalar(Math.exp(-pdt * 1.5));
    p.s.material.opacity = Math.max(0, p.life);
  }
}

function releaseNT() {
  nts.forEach((p, j) => {
    const b = N.boutons[j % N.boutons.length];
    p.s.position.copy(b.pos); p.life = 1;
    p.v.copy(b.dir).multiplyScalar(.4 + Math.random() * .5).add(new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5));
  });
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
  synPulse.visible = t < .72; if (synPulse.visible) { preAxon.getPointAt(Math.min(1, t / .7), synPulse.position); synPulse.material.opacity = .9; }
  if (t >= .55 && t < .95) P.pre.flash = Math.max(P.pre.flash, .5);
  if (t >= .7 && !sfire.ca) {
    sfire.ca = true; P.cachan.flash = 1;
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
  if (t >= 2.3 && t < 3.4) P.receptors.flash = Math.max(P.receptors.flash, .9);
  if (t >= 2.9 && t < 3.6) P.post.flash = Math.max(P.post.flash, .6 * Math.sin(Math.PI * (t - 2.9) / .7));
  if (t >= 4.2 && t < 4.9) P.reuptake.flash = Math.max(P.reuptake.flash, 1);
  if (t > 5.4) { stopSynFire(); if (state.mode === 'explore') render(); }
}

/* ---------- appearance: highlights, glass and opacity ease towards their targets ---------- */
function applyLooks(dt: number, time: number) {
  const a = 1 - Math.exp(-dt * 3.2), q = state.quiz, lv = state.level, ex = state.mode === 'explore', sel = ex ? state.selected : null;
  const pulse = .85 + .15 * Math.sin(time * 2.4);
  for (const p of PART_LIST) {
    let op = p.baseOpacity, lit = 0, dim = 0, glass = GLASS[p.id] ?? 0;
    if (p.decor) op = (lv === 1 && state.synAdded) ? 1 : 0;
    else if (p.level !== 1) { if (p.level !== lv) op = 0; }
    else if (lv === 2) { if (p.id === 'soma') glass = 1; else if (p.id !== 'nucleus') { op = .25; dim = .6; } }
    else if (lv === 3) { if (p.id === 'terminals') op = 0; else { op = .06; dim = .6; } }
    if (ex) {
      if (sel) {
        if (p.id === sel || (sel === 'dendrites' && p.id === 'spines')) lit = 1;
        else if (op > 0 && !(lv === 2 && p.id === 'soma')) dim = Math.max(dim, .55);
      }
      if (state.hover === p.id && p.id !== sel) lit = Math.max(lit, .45);
      if (sel === 'nucleus' && lv === 1 && p.id === 'soma') glass = 1;
      if (sel === 'axon' && p.id === 'myelin') glass = 1;
      if (sel === 'nucleolus' && p.id === 'nucleus') glass = 1;
    } else if (state.mode === 'recall') {
      const tgt = rc.target;
      if (tgt && p.id === tgt) lit = 1;
      else if (tgt && op > 0 && !(lv === 2 && p.id === 'soma')) dim = Math.max(dim, .4);
      if (tgt === 'nucleus' && lv === 1 && p.id === 'soma') glass = 1;
      if (tgt === 'axon' && p.id === 'myelin') glass = 1;
      if (tgt === 'nucleolus' && p.id === 'nucleus') glass = 1;
    } else if (q) {
      const tgt = q.target, rev = q.answered, show = q.type === 'name' || rev;
      if (show && p.id === tgt) lit = 1;
      else if (rev && q.picked === p.id && !q.correct) lit = .5;
      else if (show && op > 0 && !(lv === 2 && p.id === 'soma')) dim = Math.max(dim, .4);
      if (show && tgt === 'nucleus' && lv === 1 && p.id === 'soma') glass = 1;
      if (show && tgt === 'axon' && p.id === 'myelin') glass = 1;
      if (show && tgt === 'nucleolus' && p.id === 'nucleus') glass = 1;
    }
    if (lv === 2 && p.id === 'nucleus' && sel !== 'nucleus') glass = Math.max(glass, .6);
    if (lv === 3 && p.id === 'nucleus') op = 0;
    // in the lesson the neuron hands over to the drawn membrane, in step with the dive
    if (ap.active) { op *= 1 - dive.fade; lit = 0; dim = 0; }
    const L = p.look;
    L.op += (op - L.op) * a; L.lit += (lit - L.lit) * a; L.dim += (dim - L.dim) * a; L.glass += (glass - L.glass) * a;
    if (ap.active) { L.op = Math.min(L.op, op); if (L.op < .02) L.op = 0; }
    const u = p.mat.uniforms;
    u.uOp.value = L.op; u.uLit.value = L.lit * pulse; u.uDim.value = L.dim; u.uGlass.value = L.glass;
    u.uFlash.value = Math.min(1, p.flash);
    // a see-through part must not hide what's behind it
    p.mat.depthWrite = L.op > .98 && L.glass < .5;
    const vis = L.op > .01;
    for (const m of p.meshes) if (!m.userData.proxy) m.visible = vis;
  }
}

/* ---------- loop ---------- */
let last = performance.now();
const scr = new THREE.Vector2();
function toPx(v: V3, out: THREE.Vector2) {
  const pr = renderer.getPixelRatio(); v.project(camera);
  out.set((v.x + 1) / 2 * window.innerWidth * pr, (v.y + 1) / 2 * window.innerHeight * pr);
}
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), time = now / 1000; last = now;
  updateDive(now);
  controls.enabled = !ap.active;
  if (tween) {
    const k = EASE(Math.min(1, (now - tween.s) / tween.d));
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (upBack) { camera.up.copy(upBack).lerp(tmpV.set(0, 1, 0), k).normalize(); if (k >= 1) upBack = null; }
    if (k >= 1) tween = null;
  }
  if (state.mode === 'explore' && state.level === 1 && !state.selected && !ap.active && now - state.lastInput > 2500) neuron.rotation.x += dt * .12;
  { const r = updateAP(dt); membrane.update(r.model, r.simDt, dt, time, ap.active); memSw.hidden = !ap.active; }
  controls.update(); doHover();
  updateFire(now, dt); updateSynFire(now);
  controls.minDistance = ap.active ? .0005 : state.level === 3 ? .03 : state.level === 2 ? .25 : .8;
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
  const dec = Math.exp(-dt * 3.5);
  for (const p of PART_LIST) p.flash *= dec;
  applyLooks(dt, time);
  if (!window.innerWidth || !window.innerHeight) return; // hidden / zero-size viewport
  if (composer) {
    // the background stays quiet along the neuron (cell body → axon end), and its rings centre on the cell body
    world.updateMatrixWorld();
    toPx(body.localToWorld(tmpV.set(0, 0, 0)), bgMat.uniforms.uA.value);
    toPx(body.localToWorld(axonCurve.getPointAt(1, tmpV)), scr); (bgMat.uniforms.uB.value as THREE.Vector2).copy(scr);
    bgMat.uniforms.uCalmR.value = window.innerWidth * renderer.getPixelRatio() * .2;
    bgMat.uniforms.uCalm.value = state.level === 1 ? .45 * (ap.active ? 1 - dive.fade : 1) : 0;
    bgMat.uniforms.uTime.value = time;
    fin!.uniforms.uGrain.value = .07 * theme.grain; fin!.uniforms.uTime.value = time;
    composer.render(dt);
  } else renderer.render(scene, camera);
}
window.addEventListener('resize', resize);
resize(); snapOverview(); render(); loop();
const ld = $('loading'); setTimeout(() => { ld.style.opacity = '0'; setTimeout(() => ld.remove(), 700); }, 150);

// Debug / test hook.
(window as unknown as { __nexula: unknown }).__nexula = { state, P, select, setMode, triggerFire, triggerSynFire, answer, enterInside, exitInside, addSynapse, enterSynapse, startQuiz, resumeQuiz, account, camera, renderer, applyTheme, THEMES, rc, enterLesson, ap, dive };
