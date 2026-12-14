/**
 * Level 3, the synapse, in the Lesson 2 ink language (ported from prototype/synapse-ink.ts, "the cut heals").
 *
 * The synapse is sliced through at the front, so you see the membranes in section like the Lesson 2
 * close-up: painted lipid heads and tails on every cut face, heads on the surfaces going back. You can
 * turn it all the way round; as you turn away from the cut, the front half fades back in, so from the
 * side and behind you see the whole synapse closed, in ink like the neuron.
 *
 * Built in its own units: the presynaptic terminal (top, +y) is about 1.4 across, the postsynaptic
 * spine (bottom, -y) sits under it across the cleft, and the cut is the plane z = 0, open towards +z.
 * The caller places and scales `root`.
 * Detail is painted into canvas textures instead of modelled, to stay cheap on phones.
 * Not to scale: membranes and vesicles are drawn thicker and bigger than life.
 */
import * as THREE from 'three';
import type { PartId } from '../content/parts';
import { fusionShape, SEC } from './fusion-shape';

type V3 = THREE.Vector3;
const V3 = THREE.Vector3;
type Kind = 'ca' | 'rec' | 'reu';
const KIND_PART: Record<Kind, PartId> = { ca: 'cachan', rec: 'receptors', reu: 'reuptake' };

/* ---------- the two looks (same as the Lesson 2 membrane: Ink / Soft) ---------- */
interface Tone { cut: string; back: string }
interface Look { id: string; tone: Record<Kind, Tone>; rim: string; rimK: number }
const INK: Tone = { cut: '#4a4a5a', back: '#22222c' };
const LOOKS: Look[] = [
  { id: 'ink', tone: { ca: INK, rec: INK, reu: INK }, rim: '#9e9ecc', rimK: .5 },
  { id: 'inksoft', rim: '#ffffff', rimK: .55,
    tone: { ca: { cut: '#e0d8f0', back: '#a99bcb' }, rec: { cut: '#d2e7ea', back: '#8ebcc2' }, reu: { cut: '#f2d3c8', back: '#cf9886' } } },
];
const HEAD = '#2c2c38', TAIL = '#7d7990', PALE = '#ecebf1', NT = '#ff3d8b', CA = '#8a6bff', RING = '#3a3a48', LUMEN = '#e7e3ee';

/* ---------- sizes ---------- */
const T = .11;                 // membrane thickness (drawn ~3× thicker than life)
const SP = .4 * T;             // spacing between lipids
const VR = .13;                // vesicle radius
const Y = new V3(0, 1, 0);
export const CLEFT_TOP = -.18, CLEFT = .3;
const PB = CLEFT_TOP - CLEFT;  // top of the spine
const CLEFT_Y = (CLEFT_TOP + PB) / 2;

/** Linear colour from an sRGB hex: the lighting works in linear light, and the shader converts back. */
const lin = (c: string) => new THREE.Color(c).convertSRGBToLinear();

/* ---------- painted textures ---------- */
function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function litDot(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, hi = '#6a6a7c') {
  const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  gr.addColorStop(0, hi); gr.addColorStop(.6, col); gr.addColorStop(1, '#1b1b24');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
/** The cut face of a membrane: one column of lipids, heads at both faces, two tails each. u runs along the membrane, v across it. */
const bilayerTex = () => canvasTex(64, 160, g => {
  const W = 64, H = 160, r = 22;
  const core = g.createLinearGradient(0, 0, 0, H);
  core.addColorStop(0, PALE); core.addColorStop(.5, '#d9d6e0'); core.addColorStop(1, PALE);
  g.fillStyle = core; g.fillRect(0, 0, W, H);
  g.strokeStyle = TAIL; g.lineWidth = 3.2; g.lineJoin = 'round';
  for (const [hy, dir] of [[r + 2, 1], [H - r - 2, -1]] as const) {
    for (const off of [-8, 8]) {
      g.beginPath(); g.moveTo(W / 2 + off, hy);
      const y1 = H / 2 - dir * 4;
      for (let i = 1; i <= 4; i++) g.lineTo(W / 2 + off + (i % 2 ? 4 : -4) * (i < 4 ? 1 : 0), hy + (y1 - hy) * i / 4);
      g.stroke();
    }
    litDot(g, W / 2, hy, r, HEAD);
  }
});
/** A membrane seen face-on: the heads, packed in offset rows. `ink`: the outside, ink heads on ink, barely there. */
const surfaceTex = (ink = false) => canvasTex(64, 110, g => {
  g.fillStyle = ink ? '#34343f' : '#d8d5df'; g.fillRect(0, 0, 64, 110);
  for (const [x, y] of [[32, 27.5], [0, 82.5], [64, 82.5]]) litDot(g, x, y, 21, ink ? '#2a2a33' : HEAD, ink ? '#4a4a58' : '#6a6a7c');
});

/* ---------- materials: lit, a pale rim instead of outlines, hazier with depth, and the app's highlights ---------- */
interface Shared {
  rim: { value: THREE.Color }; rimK: { value: number }; haze: { value: THREE.Color }; hazeR: { value: THREE.Vector2 }; acc: { value: THREE.Color };
  /** Where a vesicle is fusing, the presynaptic membrane gives way to the fusing patch: (x, z, radius, on). */
  hole: { value: THREE.Vector4[] };
}
/** Per-material state the app drives every frame (part highlights and the level fade). */
interface MatState { pid: PartId | null; base: number; front: boolean; u: { lit: { value: number }; dim: { value: number }; flash: { value: number } } }
type InkMat = THREE.MeshStandardMaterial & { userData: { st: MatState } };

function inkMat(S: Shared, all: InkMat[], pid: PartId | null, o: THREE.MeshStandardMaterialParameters, fadeTo?: string, front = false, hole = false): InkMat {
  const m = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, side: THREE.DoubleSide, ...o }) as InkMat;
  const u = { lit: { value: 0 }, dim: { value: 0 }, flash: { value: 0 } };
  m.userData.st = { pid, base: o.opacity ?? 1, front, u };
  const fade = { value: fadeTo ? lin(fadeTo) : new THREE.Color() };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRim: S.rim, uRimK: S.rimK, uHaze: S.haze, uHazeR: S.hazeR, uAcc: S.acc, uFadeTo: fade, uLit: u.lit, uDim: u.dim, uFlash: u.flash, uHole: S.hole });
    if (fadeTo || hole) {
      // membranes sit untransformed in root, so their own coordinates are synapse coordinates
      sh.vertexShader = 'varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = transformed;');
      sh.fragmentShader = 'varying vec3 vLP; uniform vec3 uFadeTo; uniform vec4 uHole[2];\n' + sh.fragmentShader;
    }
    // the painted heads fade with distance from the cut, as the receding rows do in 2D
    if (fadeTo) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uFadeTo, smoothstep(.06, .5, abs(vLP.z)));`);
    if (hole) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for (int i = 0; i < 2; i++) { vec4 hh = uHole[i];
          if (hh.w > .5 && distance(vLP.xz, hh.xy) < hh.z && vLP.y > ${(CLEFT_TOP - .1).toFixed(3)} && vLP.y < ${(CLEFT_TOP + T + .1).toFixed(3)}) discard; }`);
    sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimK; uniform vec3 uHaze; uniform vec2 uHazeR; uniform vec3 uAcc; uniform float uLit; uniform float uDim; uniform float uFlash;\n'
      + sh.fragmentShader.replace('#include <dithering_fragment>', `
      { gl_FragColor.rgb = sRGBTransferOETF(vec4(max(gl_FragColor.rgb, 0.0), 1.0)).rgb;   // the app outputs without conversion
        vec3 vd = normalize(vViewPosition);
        float fr = pow(1.0 - abs(dot(normal, vd)), 2.6); gl_FragColor.rgb = mix(gl_FragColor.rgb, uRim, fr * uRimK);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(uHazeR.x, uHazeR.y, vViewPosition.z) * .6);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, uDim * .6);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uAcc, clamp(uLit * .5 + uFlash * .6, 0.0, .8)); }
      #include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => `syn-ink${fadeTo ? 'f' : ''}${hole ? 'h' : ''}`;
  all.push(m);
  return m;
}

/* ---------- profiles: the terminal and the spine, as (r, y) curves turned about the y axis ---------- */
interface PS { r: number; y: number; nr: number; ny: number; s: number }
function profile(pts: [number, number][], n: number, outSign: 1 | -1): PS[] {
  const c = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  const sp = c.getSpacedPoints(n), out: PS[] = []; let s = 0;
  for (let i = 0; i < sp.length; i++) {
    const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)], dr = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dr, dy) || 1;
    if (i) s += sp[i].distanceTo(sp[i - 1]);
    out.push({ r: Math.max(0, sp[i].x), y: sp[i].y, nr: outSign * -dy / L, ny: outSign * dr / L, s });
  }
  out[out.length - 1].r = 0; out[out.length - 1].nr = 0; out[out.length - 1].ny = Math.sign(out[out.length - 1].ny) || -1;
  return out;
}
const PRE = profile([[.34, 3.2], [.36, 2.4], [.55, 1.8], [1.05, 1.38], [1.38, .88], [1.43, .38], [1.27, .04], [.92, -.12], [.46, -.172], [0, CLEFT_TOP]], 120, 1);
const POST = profile([[.3, -3.4], [.3, -2.6], [.42, -2.0], [.95, -1.55], [1.26, -1.12], [1.32, -.8], [1.17, -.6], [.82, PB - .02], [.4, PB], [0, PB]], 110, -1);

const inner = (p: PS) => ({ r: Math.max(0, p.r - p.nr * T), y: p.y - p.ny * T });
/** Half a surface of revolution, from angle f0 for π (f0 = π/2: the back half, z ≤ 0), with texture coordinates in lipid spacings. */
function halfLathe(prof: { r: number; y: number; s: number }[], f0 = Math.PI / 2, segs = 72) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const p of prof) for (let j = 0; j <= segs; j++) {
    const f = f0 + Math.PI * j / segs;
    pos.push(p.r * Math.sin(f), p.y, p.r * Math.cos(f)); uv.push((f - Math.PI) * p.r / SP, p.s / (SP * 110 / 64));
  }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The two cut faces of a membrane shell, in the plane z = 0. */
function cutRibbons(prof: PS[]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let k = 0;
  for (const side of [1, -1]) {
    for (const p of prof) { const q = inner(p); pos.push(side * p.r, p.y, 0, side * q.r, q.y, 0); uv.push(p.s / SP, 0, p.s / SP, 1); }
    for (let i = 0; i < prof.length - 1; i++) { const a = k + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    k += prof.length * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- proteins: turned profiles; on the cut they're halved and show a flat cut face ---------- */
const PROT: Record<Kind, [number, number][]> = {
  // (r, y) outline of one wall, y along the protein's axis (+ = outside the cell); a channel has a pore down the middle
  ca: [[.022, -.1], [.06, -.1], [.075, -.075], [.078, 0], [.072, .07], [.055, .095], [.022, .095]],
  rec: [[.02, -.085], [.055, -.085], [.07, -.05], [.07, .05], [.09, .11], [.085, .2], [.05, .225], [.02, .2]],
  reu: [[.012, -.1], [.07, -.1], [.088, -.06], [.09, .04], [.08, .09], [.05, .105], [.012, .1]],
};

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface PartLook { op: number; lit: number; dim: number; flash: number }
export interface SynTag { pid: PartId; at: () => V3; inside: boolean }

export function buildSynapse(lookId = 'ink') {
  const root = new THREE.Group();
  const mats: InkMat[] = [];
  const S: Shared = { rim: { value: new THREE.Color() }, rimK: { value: .5 }, haze: { value: new THREE.Color('#f1edf1') }, hazeR: { value: new THREE.Vector2(6, 9.5) }, acc: { value: new THREE.Color('#ff3d8b') }, hole: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
  const tag = <O extends THREE.Object3D>(o: O, pid: PartId, extra: Record<string, unknown> = {}) => { o.traverse(c => { c.userData.part = pid; Object.assign(c.userData, extra); }); return o; };
  /** Everything that can be tapped (meshes and invisible proxies), each tagged with userData.part. */
  const pickables: THREE.Object3D[] = [];
  const proxyMat = new THREE.MeshBasicMaterial();
  const proxy = (pid: PartId, g: THREE.BufferGeometry, p: V3, inside = true) => {
    const m = new THREE.Mesh(g, proxyMat); m.visible = false; m.position.copy(p); tag(m, pid, { proxy: true, inside }); root.add(m); pickables.push(m); return m;
  };

  // light: soft sky, a key from the top left that casts the shadows (they live in root, so they only exist with the synapse)
  const hemi = new THREE.HemisphereLight(0xffffff, lin('#b9b2c8'), 1.6); root.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-2.5, 4, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006;
  root.add(key, key.target);

  /* membranes: the back half of each shell is always there; the front half fades in as you turn away from the cut */
  const cutTex = bilayerTex(), surfTex = surfaceTex(), inkTex = surfaceTex(true);
  const fronts: { m: InkMat; meshes: THREE.Mesh[] }[] = [];
  for (const [pid, prof] of [['pre', PRE], ['post', POST]] as const) {
    const hole = pid === 'pre';   // the terminal's membrane opens where a vesicle fuses
    const innerM = inkMat(S, mats, pid, { map: surfTex }, '#dbd9e6', false, hole), cutMat = inkMat(S, mats, pid, { map: cutTex, roughness: .8 }, undefined, false, hole);
    const outerM = inkMat(S, mats, pid, { map: inkTex }, '#2f2f3a', false, hole);
    const inP = prof.map(p => ({ ...inner(p), s: p.s }));
    const parts: THREE.Mesh[] = [new THREE.Mesh(halfLathe(prof), outerM), new THREE.Mesh(halfLathe(inP), innerM), new THREE.Mesh(cutRibbons(prof), cutMat)];
    const fo = inkMat(S, mats, pid, { map: inkTex, transparent: true, opacity: 0 }, '#2f2f3a', true, hole), fi = inkMat(S, mats, pid, { map: surfTex, transparent: true, opacity: 0 }, '#dbd9e6', true, hole);
    const a = new THREE.Mesh(halfLathe(prof, -Math.PI / 2), fo), b = new THREE.Mesh(halfLathe(inP, -Math.PI / 2), fi);
    a.renderOrder = 3; b.renderOrder = 2; tag(a, pid, { healOnly: true }); tag(b, pid, { healOnly: true });
    // close off the cut ends of the axon and the spine neck, so from above or below there's no hole
    const end = (t0: number, m: THREE.Material) => { const d = new THREE.Mesh(new THREE.CircleGeometry(prof[0].r, 32, t0, Math.PI), m); d.rotation.x = -Math.PI / 2; d.position.y = prof[0].y; return d; };
    const endF = end(Math.PI, fo); endF.renderOrder = 3; tag(endF, pid, { healOnly: true });
    fronts.push({ m: fo, meshes: [a, endF] }, { m: fi, meshes: [b] });
    parts.push(end(0, outerM), a, b, endF);
    for (const m of parts) { m.castShadow = true; m.receiveShadow = true; tag(m, pid, { healOnly: m.userData.healOnly ?? false }); root.add(m); pickables.push(m); }
  }

  /* proteins: on the cut (angles π/2 and 3π/2) they're halved; the rest sit whole on the back half */
  const onMem = (prof: PS[], i: number, f: number) => {
    const p = prof[i], c = Math.cos(f), s = Math.sin(f), mid = p.r - p.nr * T / 2;
    const n = new V3(p.nr * s, p.ny, p.nr * c).normalize();
    return { pos: new V3(mid * s, p.y - p.ny * T / 2, mid * c), n };
  };
  const nearest = (prof: PS[], r: number, y: number) => { let b = 0, d = 1e9; prof.forEach((p, i) => { const e = (p.r - r) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; b = i; } }); return b; };
  const protMats = {} as Record<Kind, { back: InkMat; cut: InkMat; front: InkMat }>;
  for (const k of ['ca', 'rec', 'reu'] as Kind[]) protMats[k] = { back: inkMat(S, mats, KIND_PART[k], {}), cut: inkMat(S, mats, KIND_PART[k], {}),
    front: inkMat(S, mats, KIND_PART[k], { transparent: true, opacity: 0 }, undefined, true) };
  /** What fills the front half: shown only as the cut heals, with the front of the membrane. */
  const frontStuff: THREE.Object3D[] = [];
  const addFront = (o: THREE.Object3D, pid: PartId) => {
    o.traverse(c => { c.castShadow = true; c.receiveShadow = true; }); tag(o, pid, { healOnly: true }); root.add(o); frontStuff.push(o);
    o.traverse(c => { if ((c as THREE.Mesh).isMesh) pickables.push(c); });
  };
  const proteins: { kind: Kind; pos: V3; n: V3 }[] = [];
  const place = (kind: Kind, prof: PS[], r: number, y: number, f: number) => {
    const cut = Math.abs(Math.cos(f)) < 1e-6, at = onMem(prof, nearest(prof, r, y), f);
    const g = new THREE.Group(), pts = PROT[kind].map(([r, y]) => new THREE.Vector2(r, y)), M = protMats[kind];
    g.add(new THREE.Mesh(new THREE.LatheGeometry([...pts, pts[0]], 28, cut ? Math.PI / 2 : 0, cut ? Math.PI : Math.PI * 2), M.back));
    if (cut) {
      const sg = new THREE.ShapeGeometry(new THREE.Shape(pts));
      const rr = new THREE.Mesh(sg, M.cut), l = new THREE.Mesh(sg, M.cut); l.scale.x = -1;
      rr.position.z = l.position.z = .004; g.add(rr, l);
    }
    g.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
    g.position.copy(at.pos); g.quaternion.setFromUnitVectors(Y, at.n); tag(g, KIND_PART[kind], { inside: true }); root.add(g);
    g.traverse(o => { if ((o as THREE.Mesh).isMesh) pickables.push(o); });
    proxy(KIND_PART[kind], new THREE.SphereGeometry(.13, 8, 6), at.pos.clone().addScaledVector(at.n, .05));
    proteins.push({ kind, pos: at.pos, n: at.n });
    // its partner in the front half: the other half of a protein on the cut, or a mirror image of one further back
    const fg = new THREE.Group();
    if (cut) { fg.add(new THREE.Mesh(new THREE.LatheGeometry([...pts, pts[0]], 28, -Math.PI / 2, Math.PI), M.front)); fg.position.copy(at.pos); fg.quaternion.copy(g.quaternion); }
    else {
      const mt = onMem(prof, nearest(prof, r, y), Math.PI - f);
      fg.add(new THREE.Mesh(new THREE.LatheGeometry([...pts, pts[0]], 28), M.front)); fg.position.copy(mt.pos); fg.quaternion.setFromUnitVectors(Y, mt.n);
    }
    addFront(fg, KIND_PART[kind]);
  };
  const R = Math.PI / 2, L = 3 * Math.PI / 2;
  // Ca²⁺ channels at the active zone, receptors across the spine's face, transporters at the edge of the terminal
  for (const [r, f] of [[.95, R], [.95, L], [.7, 2.4], [.8, 3.6], [.5, 3.0]] as const) place('ca', PRE, r, -.12, f);
  for (const [r, f] of [[.32, R], [.68, R], [.32, L], [.68, L], [.5, 2.5], [.55, 3.14], [.45, 3.8], [.85, 2.9], [.85, 3.5]] as const) place('rec', POST, r, PB, f);
  for (const f of [R, L, 2.2, 3.1, 4.0]) place('reu', PRE, 1.3, .05, f);

  /* vesicles: on the cut they're halved (showing their own little bilayer and the transmitter inside) */
  const vesM = inkMat(S, mats, 'vesicles', { color: lin(HEAD), roughness: .45 });
  const lumM = inkMat(S, mats, 'vesicles', { color: lin(LUMEN) }), ringM = inkMat(S, mats, 'vesicles', { color: lin(RING), roughness: .5 });
  const ntGeo = new THREE.SphereGeometry(.024, 10, 8), ntM = inkMat(S, mats, 'nt', { color: lin(NT), emissive: lin(NT).multiplyScalar(.25) });
  const ntFrontM = inkMat(S, mats, 'nt', { color: lin(NT), emissive: lin(NT).multiplyScalar(.25), transparent: true, opacity: 0 }, undefined, true);
  const preIn = (y: number) => { let r = 0; for (const p of PRE) if (Math.abs(p.y - y) < .06 && p.r > r) r = p.r; return r - T; };
  interface Ves { g: THREE.Group; home: V3; docked: boolean }
  const ves: Ves[] = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const addVes = (p: V3, cut: boolean, docked: boolean) => {
    const g = new THREE.Group(); g.position.copy(p);
    const half = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 14, Math.PI, Math.PI), m);
    if (cut) {
      g.add(half(VR, vesM), half(VR - .035, lumM));
      const ring = new THREE.Mesh(new THREE.RingGeometry(VR - .035, VR, 32), ringM); ring.position.z = .004; g.add(ring);
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(ntGeo, ntM); m.position.set((rnd() - .5) * .1, (rnd() - .5) * .1, -.02 - rnd() * .04); m.userData.nt = true; g.add(m); }
    } else g.add(new THREE.Mesh(new THREE.SphereGeometry(VR, 24, 16), vesM));
    g.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
    tag(g, 'vesicles', { inside: true }); root.add(g); g.traverse(o => { if ((o as THREE.Mesh).isMesh) pickables.push(o); });
    ves.push({ g, home: p.clone(), docked });
  };
  const dockY = CLEFT_TOP + T + VR + .02;
  const fits = (p: V3) => !ves.some(v => v.home.distanceTo(p) < VR * 2.15);
  for (const x of [-.58, -.16, .3, .66]) addVes(new V3(x, dockY, 0), true, true);
  for (const [x, y] of [[-.4, .3], [.08, .22], [.5, .36], [-.85, .55], [.9, .7], [-.2, .62], [.3, .85]]) addVes(new V3(x, y, 0), true, false);
  for (let tries = 0; tries < 600 && ves.length < 22; tries++) {
    const y = dockY + rnd() * .95, z = -VR - .25 - rnd() * .9, x = (rnd() - .5) * 2.6;
    if (Math.hypot(x, z) > preIn(y) - VR - .02) continue;
    const p = new V3(x, y, z); if (fits(p)) addVes(p, false, false);
  }

  /* neurotransmitter drifting in the cleft, behind the cut */
  const idle: { m: THREE.Mesh; b: V3; ph: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = R + rnd() * Math.PI, r = .05 + Math.sqrt(rnd()) * .95;
    const m = new THREE.Mesh(ntGeo, ntM), b = new V3(r * Math.sin(a), CLEFT_Y + (rnd() - .5) * .14, Math.min(-.05, r * Math.cos(a)));
    m.position.copy(b); m.castShadow = true; tag(m, 'nt', { inside: true }); root.add(m); idle.push({ m, b, ph: rnd() * 9 });
    proxy('nt', new THREE.SphereGeometry(.09, 6, 5), b);
    // and its mirror image in the front half
    const fm = new THREE.Mesh(ntGeo, ntFrontM), fb = b.clone().setZ(-b.z);
    fm.position.copy(fb); addFront(fm, 'nt'); idle.push({ m: fm, b: fb, ph: rnd() * 9 });
  }

  /* the cleft: a faint tint when it's picked out, and a tap target */
  const cleftGeo = new THREE.CylinderGeometry(1.15, 1.15, CLEFT - .04, 48, 1, false, Math.PI / 2, Math.PI).translate(0, CLEFT_Y, 0);
  const cleftM = new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0, depthWrite: false });
  const cleftMesh = new THREE.Mesh(cleftGeo, cleftM); cleftMesh.renderOrder = 4; root.add(cleftMesh);
  proxy('cleft', cleftGeo, new V3());

  /* the action potential arriving down the axon */
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff3d8b', transparent: true, depthWrite: false }));
  pulse.visible = false; pulse.renderOrder = 5; root.add(pulse);

  /* vesicle fusion: where a docked vesicle fires, a patch of membrane takes over from the terminal's own and
     runs the fusion shapes (fusion-shape.ts): a narrow pore opens and widens, then the vesicle flattens into the
     membrane until the patch is flat again (Breckenridge & Almers 1987; Chernomordik & Kozlov 2008; Heuser et al. 1979). */
  const RF = .22, TV = .035, RL0 = VR - TV, NP = SEC[0] + SEC[1] + SEC[2], PSEG = 40;
  /** The terminal's outside face (the cleft side) at distance r from the axis. */
  const ZONE = PRE.filter(p => p.y < -.05 && p.r < 1.2).sort((a, b) => a.r - b.r);
  const preY = (r: number) => {
    for (let i = 1; i < ZONE.length; i++) if (ZONE[i].r >= r) { const a = ZONE[i - 1], b = ZONE[i], k = (r - a.r) / ((b.r - a.r) || 1); return a.y + (b.y - a.y) * k; }
    return ZONE[ZONE.length - 1].y;
  };
  /** Where the vesicle's centre is when it first touches the membrane (the shape at f = 0). */
  const touchY = (y0: number) => { const b = .004, h = RL0 + Math.sqrt(RL0 * RL0 - b * b), rL = (b * b + h * h) / (2 * h); return y0 + .05 + .095 + h - rL; };
  /** The fusion's progress s seconds after the vesicle touches: the pore opens (to f = .25), then the vesicle collapses. */
  const fusionF = (s: number) => s < .3 ? .25 * smooth(0, .3, s) : .25 + .75 * smooth(.3, 1.4, s);
  const FUSE_END = 1.5;
  const geo = (n: number, idx: number[], uv: boolean, col: boolean) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setIndex(idx); return g;
  };
  const latheIdx: number[] = [];
  for (let i = 0; i < NP - 1; i++) for (let j = 0; j < PSEG; j++) { const a = i * (PSEG + 1) + j, b = a + PSEG + 1; latheIdx.push(a, b, a + 1, b, b + 1, a + 1); }
  const ribIdx: number[] = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < NP - 1; i++) { const a = k * NP * 2 + i * 2; ribIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const CLEFT_FACE = lin('#34343f'), LUM = lin(LUMEN), VES_OUT = new THREE.Color(.05, .05, .065);
  const patchM = {
    out: inkMat(S, mats, 'vesicles', { vertexColors: true }),                       // the cleft face, running on into the vesicle's lumen
    in: inkMat(S, mats, 'vesicles', { map: surfTex, vertexColors: true }),         // the cytoplasmic face, running on over the vesicle
    cut: inkMat(S, mats, 'vesicles', { map: cutTex, roughness: .8 }),               // the cut through both, painted as bilayer
    // the front halves, shown as the cut heals (the fusing vesicles sit on the cut, so they open all the way round)
    outF: inkMat(S, mats, 'vesicles', { vertexColors: true, transparent: true, opacity: 0 }, undefined, true),
    inF: inkMat(S, mats, 'vesicles', { map: surfTex, vertexColors: true, transparent: true, opacity: 0 }, undefined, true),
  };
  interface Patch { g: THREE.Group; out: THREE.Mesh; in: THREE.Mesh; cut: THREE.Mesh; outF: THREE.Mesh; inF: THREE.Mesh }
  const patches: Patch[] = [0, 1].map(() => {
    const g = new THREE.Group(); g.visible = false; root.add(g);
    const out = new THREE.Mesh(geo(NP * (PSEG + 1), latheIdx, false, true), patchM.out);
    const inn = new THREE.Mesh(geo(NP * (PSEG + 1), latheIdx, true, true), patchM.in);
    const cut = new THREE.Mesh(geo(NP * 4, ribIdx, true, false), patchM.cut);
    const outF = new THREE.Mesh(geo(NP * (PSEG + 1), latheIdx, false, true), patchM.outF);
    const inF = new THREE.Mesh(geo(NP * (PSEG + 1), latheIdx, true, true), patchM.inF);
    outF.renderOrder = 3; inF.renderOrder = 2;
    for (const m of [out, inn, cut, outF, inF]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
    return { g, out, in: inn, cut, outF, inF };
  });
  function shapePatch(P: Patch, f: number, x0: number, y0: number) {
    const sh = fusionShape(f, y0, RF, T, TV, RL0);
    for (const [mesh, C, isIn, ph0] of [[P.out, sh.O, false, Math.PI / 2], [P.in, sh.I, true, Math.PI / 2], [P.outF, sh.O, false, -Math.PI / 2], [P.inF, sh.I, true, -Math.PI / 2]] as const) {
      if (ph0 < 0 && !(P.outF.visible = P.inF.visible = heal > .01)) continue;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute, col = mesh.geometry.attributes.color as THREE.BufferAttribute;
      const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute | undefined;
      let sArc = 0;
      for (let i = 0; i < NP; i++) {
        const [r, y] = C[i]; if (i) sArc += Math.hypot(r - C[i - 1][0], y - C[i - 1][1]);
        const k = sh.arc[i], c = isIn ? new THREE.Color(1, 1, 1).lerp(VES_OUT, k) : CLEFT_FACE.clone().lerp(LUM, k);
        for (let j = 0; j <= PSEG; j++) {
          const ph = ph0 + Math.PI * j / PSEG, n = i * (PSEG + 1) + j;
          pos.setXYZ(n, x0 + r * Math.sin(ph), y, r * Math.cos(ph)); col.setXYZ(n, c.r, c.g, c.b);
          if (uv) uv.setXY(n, (ph - Math.PI) * r / SP, sArc / (SP * 110 / 64));
        }
      }
      pos.needsUpdate = col.needsUpdate = true; if (uv) uv.needsUpdate = true; mesh.geometry.computeVertexNormals();
    }
    const pos = P.cut.geometry.attributes.position as THREE.BufferAttribute, uv = P.cut.geometry.attributes.uv as THREE.BufferAttribute;
    let sArc = 0;
    for (let i = 0; i < NP; i++) {
      if (i) sArc += Math.hypot(sh.O[i][0] - sh.O[i - 1][0], sh.O[i][1] - sh.O[i - 1][1]);
      for (let k = 0; k < 2; k++) {
        const side = k ? -1 : 1, n = k * NP * 2 + i * 2;
        pos.setXYZ(n, x0 + side * sh.O[i][0], sh.O[i][1], .001); pos.setXYZ(n + 1, x0 + side * sh.I[i][0], sh.I[i][1], .001);
        uv.setXY(n, sArc / SP, 0); uv.setXY(n + 1, sArc / SP, 1);
      }
    }
    pos.needsUpdate = uv.needsUpdate = true; P.cut.geometry.computeVertexNormals();
  }

  /* firing, timed in seconds from the signal reaching the terminal (the app's captions run on the same clock):
     .7 Ca²⁺ in through the channels · 1.35 two docked vesicles touch the membrane and fuse; the transmitter
     spills out through the widening pore and crosses to the receptors · 3.6 some is taken back up through the
     transporters, the rest drifts off · 3.9 the vesicles re-form */
  const caGeo = new THREE.SphereGeometry(.03, 10, 8), caM = inkMat(S, mats, null, { color: lin(CA), emissive: lin(CA).multiplyScalar(.2) });
  const caFrontM = inkMat(S, mats, null, { color: lin(CA), emissive: lin(CA).multiplyScalar(.2), transparent: true, opacity: 0 }, undefined, true);
  interface Fly { m: THREE.Mesh; keys: [number, V3][]; fade: number; pop: boolean; front?: boolean }
  /** Add a flight, and its mirror image in the front half (the front half's proteins mirror the back's), seen once the cut heals. */
  const addFly = (f: Fly) => {
    flies.push(f);
    const m = new THREE.Mesh(f.m.geometry, f.m.material === caM ? caFrontM : ntFrontM); m.visible = false; root.add(m);
    flies.push({ ...f, m, front: true, keys: f.keys.map(([t, p]) => [t, p.clone().setZ(-p.z)] as [number, V3]) });
  };
  const flies: Fly[] = [];
  const caps = proteins.filter(p => p.kind === 'ca'), recs = proteins.filter(p => p.kind === 'rec'), reus = proteins.filter(p => p.kind === 'reu');
  const pick = <A,>(a: A[]) => a[Math.floor(Math.random() * a.length)];
  let fireT = -99;
  interface Fuse { v: Ves; P: Patch; x0: number; y0: number; tf: number; slot: number }
  const fusing: Fuse[] = [];
  const clearFlies = () => { for (const f of flies) root.remove(f.m); flies.length = 0; };
  const TOUCH = 1.35, REFORM = 3.9;
  function fire(t: number) {
    stopFire(); fireT = t;
    for (const p of caps) for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(caGeo, caM); root.add(m);
      const jit = () => new V3((Math.random() - .5) * .2, 0, (Math.random() - .5) * .2);
      const out = p.pos.clone().addScaledVector(p.n, .25).add(jit()), inn = p.pos.clone().addScaledVector(p.n, -.3).add(jit()).add(new V3(0, .05 + Math.random() * .15, 0));
      const t0 = t + .7 + i * .08;
      addFly({ m, keys: [[t0, out], [t0 + .3, p.pos.clone().addScaledVector(p.n, .06)], [t0 + .6, p.pos.clone().addScaledVector(p.n, -.06)], [t0 + .9, inn]], fade: 0, pop: true });
    }
    // the two docked vesicles nearest the middle of the cut fuse
    const ready = ves.filter(v => v.docked).sort((a, b) => Math.abs(a.home.x) - Math.abs(b.home.x)).slice(0, 2);
    ready.forEach((v, slot) => {
      const x0 = v.home.x, y0 = preY(Math.abs(x0)), tf = t + TOUCH + slot * .12, drop = touchY(y0) - v.home.y;
      fusing.push({ v, P: patches[slot], x0, y0, tf, slot });
      // the transmitter inside: where the halved vesicle shows it, and a few more, all in the lumen
      const inside = v.g.children.filter(c => c.userData.nt).map(c => c.position.clone());
      while (inside.length < 9) { const a = Math.random() * Math.PI * 2, r = Math.random() * .055; inside.push(new V3(r * Math.cos(a), r * Math.sin(a), -.02 - Math.random() * .04)); }
      inside.forEach((q, i) => {
        const m = new THREE.Mesh(ntGeo, ntM); root.add(m); m.visible = false;
        const p0 = v.home.clone().add(q).setY(v.home.y + drop + q.y);
        const neck = new V3(x0 + q.x * .4, y0 + .07, q.z);                              // gathering at the pore
        const out = new V3(x0 + q.x * .8, y0 - .07, q.z - .02);                         // through it, into the cleft
        const rec = pick(recs), at = rec.pos.clone().addScaledVector(rec.n, .23);
        const mid = out.clone().lerp(at, .5).add(new V3((Math.random() - .5) * .3, 0, -.05 - Math.random() * .15)); mid.y = CLEFT_Y;
        const tn = tf + .28 + i * .025, to = tn + .25, t1 = to + .7 + Math.random() * .25;
        const keys: [number, V3][] = [[tf, p0], [tn, neck], [to, out], [(to + t1) / 2, mid], [t1, at], [t + 3.6 + Math.random() * .2, at.clone()]];
        if (i % 2 === 0) {
          // back up into the terminal through a transporter
          const reu = pick(reus), mouth = reu.pos.clone().addScaledVector(reu.n, .12), inn = reu.pos.clone().addScaledVector(reu.n, -.3);
          const k5 = keys[5][0]; keys.push([k5 + .6, mouth], [k5 + 1.0, inn]);
          addFly({ m, keys, fade: 0, pop: false });
        } else addFly({ m, keys, fade: .8, pop: false });
      });
    });
  }
  function stopFire() {
    clearFlies(); fireT = -99; pulse.visible = false; fusing.length = 0;
    for (const P of patches) P.g.visible = false;
    for (const h of S.hole.value) h.w = 0;
    for (const v of ves) { v.g.position.copy(v.home); v.g.scale.setScalar(1); v.g.visible = true; }
  }
  function updateFusion(t: number) {
    for (const F of fusing) {
      const s = t - F.tf, v = F.v, hole = S.hole.value[F.slot];
      // before: the vesicle moves the last little way down to touch the membrane
      const drop = touchY(F.y0) - v.home.y;
      v.g.visible = s < 0 || t >= fireT + REFORM;
      if (s < 0) v.g.position.copy(v.home).y += drop * smooth(-.25, 0, s);
      else if (t >= fireT + REFORM) { const k = smooth(REFORM, REFORM + .8, t - fireT); v.g.position.copy(v.home); v.g.scale.setScalar(Math.max(.001, k)); }
      // during: the patch takes over from the membrane and runs the fusion
      const on = s >= 0 && s <= FUSE_END;
      F.P.g.visible = on; hole.set(F.x0, 0, RF, on ? 1 : 0);
      if (on) shapePatch(F.P, fusionF(s), F.x0, F.y0);
    }
  }

  /* looks */
  function setLook(id: string) {
    const L = LOOKS.find(l => l.id === id) ?? LOOKS[0];
    S.rim.value.set(L.rim); S.rimK.value = L.rimK;
    for (const k of ['ca', 'rec', 'reu'] as Kind[]) { protMats[k].back.color.copy(lin(L.tone[k].back)); protMats[k].cut.color.copy(lin(L.tone[k].cut)); protMats[k].front.color.copy(lin(L.tone[k].back)); }
  }
  setLook(lookId);

  /** Place the shadow camera and the depth haze for the size the synapse is drawn at (world units per synapse unit). */
  function setScale(k: number, camDist: number) {
    Object.assign(key.shadow.camera, { left: -3 * k, right: 3 * k, top: 3 * k, bottom: -3 * k, near: k, far: 14 * k });
    key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .02 * k;
    S.hazeR.value.set(camDist - .2 * k, camDist + 2.6 * k);
  }

  let heal = 0;
  /**
   * Every frame. `cam`: the camera position in root's space. `look(pid)`: the app's highlight state for each part,
   * already eased. `t`: seconds. Returns how far the cut has healed (0 open, 1 closed).
   */
  function update(t: number, cam: V3, look: (pid: PartId) => PartLook, opAll: number) {
    root.visible = opAll > .01;
    if (!root.visible) return heal;
    // healing: the front half fades back in as you turn away from the cut
    heal = smooth(.45, 1.35, Math.abs(Math.atan2(cam.x, cam.z)));
    for (const m of mats) {
      const st = m.userData.st, L = st.pid ? look(st.pid) : { op: opAll, lit: 0, dim: 0, flash: 0 };
      st.u.lit.value = L.lit; st.u.dim.value = L.dim; st.u.flash.value = Math.min(1, L.flash);
      const op = st.front ? heal * L.op : st.base * L.op;
      m.opacity = op;
      m.transparent = st.front || op < .99;
      m.depthWrite = st.front ? op > .97 : op > .5;
    }
    for (const f of fronts) for (const o of f.meshes) { o.visible = f.m.opacity > .01; o.userData.active = heal > .5; }
    for (const o of frontStuff) o.visible = heal > .01;
    for (const o of idle) o.m.position.set(o.b.x + Math.sin(t * .6 + o.ph) * .05, o.b.y + Math.sin(t * .9 + o.ph * 2) * .03, o.b.z + Math.cos(t * .5 + o.ph) * .05);
    const cl = look('cleft'); cleftM.opacity = Math.min(.35, Math.max(cl.lit, cl.flash) * .35) * cl.op; cleftMesh.visible = cleftM.opacity > .005;
    // the signal arrives down the axon
    const since = t - fireT;
    pulse.visible = since >= 0 && since < .75;
    if (pulse.visible) { pulse.position.set(0, 3.1 - 2.2 * smooth(0, .7, since), -.05); (pulse.material as THREE.MeshBasicMaterial).opacity = .9 * Math.min(1, (.75 - since) * 6) * opAll; }
    updateFusion(t);
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i], K = f.keys, end = K[K.length - 1][0];
      if (t < K[0][0]) { f.m.visible = false; continue; }
      if (t >= end + f.fade) { root.remove(f.m); flies.splice(i, 1); continue; }
      f.m.visible = !f.front || heal > .01;
      let j = 0; while (j < K.length - 2 && t >= K[j + 1][0]) j++;
      const e = Math.min(1, (t - K[j][0]) / ((K[j + 1][0] - K[j][0]) || 1));
      f.m.position.lerpVectors(K[j][1], K[j + 1][1], e * e * (3 - 2 * e));
      const grow = f.pop ? Math.min(1, (t - K[0][0]) * 10) : 1, shrink = f.fade ? Math.max(0, 1 - Math.max(0, t - end) / f.fade) : Math.min(1, (end - t) * 6);
      f.m.scale.setScalar(Math.max(.001, Math.min(grow, shrink)));
    }
    return heal;
  }

  /* where each part is, for framing the camera (synapse units) */
  const onCut = (kind: Kind) => proteins.filter(p => p.kind === kind).sort((a, b) => Math.abs(a.pos.z) - Math.abs(b.pos.z) || b.pos.x - a.pos.x)[0];
  const focus: Partial<Record<PartId, { pos: V3; size: number }>> = {
    pre: { pos: new V3(0, .9, -.3), size: 1.35 },
    vesicles: { pos: new V3(0, .4, 0), size: .6 },
    cachan: { pos: onCut('ca').pos.clone(), size: .3 },
    cleft: { pos: new V3(0, CLEFT_Y, 0), size: .8 },
    nt: { pos: new V3(0, CLEFT_Y, -.2), size: .5 },
    receptors: { pos: onCut('rec').pos.clone(), size: .32 },
    post: { pos: new V3(0, -1.1, -.3), size: 1.35 },
    reuptake: { pos: onCut('reu').pos.clone(), size: .32 },
  };

  /* labels, anchored in synapse units; the inside ones go when the cut heals */
  const freeVes = ves.filter(v => !v.docked && Math.abs(v.home.z) < .02).sort((a, b) => a.home.y - b.home.y)[0];
  const tags: SynTag[] = [
    { pid: 'pre', at: () => new V3(0, 1.25, -.4), inside: false },
    { pid: 'vesicles', at: () => freeVes.home.clone().add(new V3(0, VR + .07, 0)), inside: true },
    { pid: 'cachan', at: () => onCut('ca').pos.clone().add(new V3(0, -.2, 0)), inside: true },
    { pid: 'cleft', at: () => new V3(-1.12, CLEFT_Y, 0), inside: true },
    { pid: 'receptors', at: () => onCut('rec').pos.clone().add(new V3(0, -.2, 0)), inside: true },
    { pid: 'reuptake', at: () => onCut('reu').pos.clone().add(new V3(0, .2, 0)), inside: true },
    { pid: 'post', at: () => new V3(0, -1.25, -.4), inside: false },
  ];

  /** Whether a raycast hit should count: the front half only once it's back, the inside only while the cut is open. */
  const pickOk = (o: THREE.Object3D) => (!o.userData.healOnly || heal > .5) && (!o.userData.inside || heal < .6);

  return {
    root, pickables, focus, tags, fire, stopFire, setLook, setScale, update, pickOk,
    /** Haze (the page colour) and the highlight colour, from the app's theme. */
    setTheme(paper: string, accent: string) { S.haze.value.set(paper); S.acc.value.set(accent); (pulse.material as THREE.MeshBasicMaterial).color.set(accent); },
    get heal() { return heal; },
  };
}
export type Synapse = ReturnType<typeof buildSynapse>;
