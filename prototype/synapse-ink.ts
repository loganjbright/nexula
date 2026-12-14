/**
 * Level 3 style test: the synapse in the Lesson 2 ink language, as a real 3D scene, with three
 * ways of handling the cut:
 *  - turn:  the cut always faces you, so you can go all the way round. The terminal and spine are round
 *           about their axis, so their halved shells just turn to face you; everything inside stays put
 *           in 3D and is sliced live by the cut plane, its cut faces filled flat.
 *  - heal:  the cut is fixed at the front; turn away and the front half fades back in, so from the side
 *           and behind you see the whole synapse from outside, in ink like the neuron.
 *  - fixed: the cut is fixed at the front and the swing is limited (the first version).
 * Every cut face of a membrane carries the same painted bilayer as the 2D membrane.
 * Detail is painted into canvas textures instead of modelled, to stay cheap on phones.
 * Not to scale: membranes and vesicles are drawn thicker and bigger than life.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { auraBg } from './membrane-draw';
import { fusionShape, SEC } from '../src/scene/fusion-shape';

/* ---------- the two looks (same as the Lesson 2 membrane) ---------- */
type Kind = 'ca' | 'rec' | 'reu';
type Mode = 'turn' | 'heal' | 'fixed';
interface Tone { cut: string; back: string }
interface Look { id: string; name: string; tone: Record<Kind, Tone>; rim: THREE.Color; rimK: number }
const INK: Tone = { cut: '#4a4a5a', back: '#22222c' };
const LOOKS: Look[] = [
  { id: 'ink', name: 'Ink', tone: { ca: INK, rec: INK, reu: INK }, rim: new THREE.Color(.62, .62, .8), rimK: .5 },
  { id: 'inksoft', name: 'Soft', rim: new THREE.Color(1, 1, 1), rimK: .55,
    tone: { ca: { cut: '#e0d8f0', back: '#a99bcb' }, rec: { cut: '#d2e7ea', back: '#8ebcc2' }, reu: { cut: '#f2d3c8', back: '#cf9886' } } },
];
const MODES: { id: Mode; name: string; desc: string }[] = [
  { id: 'turn', name: 'The cut turns with you', desc: 'Go all the way round. The cut always faces you; the vesicles and proteins stay put in 3D and get sliced as you pass.' },
  { id: 'heal', name: 'The cut heals', desc: 'Open at the front. Turn away and the front half fades back in, so from the side you see the whole synapse in ink, like the neuron.' },
  { id: 'fixed', name: 'Fixed cut (first version)', desc: 'Open at the front, with a small swing so you never see it from behind.' },
];
const HEAD = '#2c2c38', TAIL = '#7d7990', PALE = '#ecebf1', NT = '#ff3d8b', CA = '#8a6bff', RING = '#3a3a48', LUMEN = '#e7e3ee';

/* ---------- sizes (scene units) ---------- */
const T = .11;                 // membrane thickness (drawn ~3× thicker than life)
const SP = .4 * T;             // spacing between lipids
const VR = .13;                // vesicle radius
const Y = new THREE.Vector3(0, 1, 0);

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

/* ---------- materials: lit, a pale rim instead of outlines, hazier with depth ---------- */
interface Shared {
  rim: { value: THREE.Color }; rimK: { value: number }; haze: { value: THREE.Color }; hazeR: { value: THREE.Vector2 };
  cutN: { value: THREE.Vector3 };   // the cut plane's normal (it passes through the origin), pointing at the camera
  clip: THREE.Plane[];              // in 'turn' mode, the live cut through everything inside
  hole: { value: THREE.Vector4[] }; // where a vesicle is fusing, the presynaptic membrane gives way to the fusing patch (x, z, radius, on)
}
interface Extra {
  /** The painted heads fade to this colour with distance from the cut, as the receding rows do in 2D. */
  fadeTo?: string;
  /** Sliced live by the cut plane; the inside (back faces) shows flat in this colour, as a cut face. */
  cap?: string;
  /** Opens where a vesicle is fusing (the presynaptic membrane). */
  hole?: boolean;
}
function inkMat(S: Shared, o: THREE.MeshStandardMaterialParameters, x: Extra = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, side: THREE.DoubleSide, ...o });
  if (x.cap) { m.clippingPlanes = S.clip; m.clipShadows = true; }
  const fade = { value: new THREE.Color(x.fadeTo ?? '#000') }, cap = { value: new THREE.Color(x.cap ?? '#000') };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRim: S.rim, uRimK: S.rimK, uHaze: S.haze, uHazeR: S.hazeR, uCutN: S.cutN, uFadeTo: fade, uCap: cap, uHole: S.hole });
    if (x.fadeTo || x.hole) {
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vWP; uniform vec3 uCutN; uniform vec3 uFadeTo; uniform vec4 uHole[2];\n' + sh.fragmentShader;
    }
    if (x.fadeTo) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uFadeTo, smoothstep(.06, .5, abs(dot(vWP, uCutN))));`);
    if (x.hole) sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for (int i = 0; i < 2; i++) { vec4 hh = uHole[i];
          if (hh.w > .5 && distance(vWP.xz, hh.xy) < hh.z && vWP.y > ${(CLEFT_TOP - .1).toFixed(3)} && vWP.y < ${(CLEFT_TOP + T + .1).toFixed(3)}) discard; }`);
    sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimK; uniform vec3 uHaze; uniform vec2 uHazeR; uniform vec3 uCap;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      { vec3 vd = normalize(vViewPosition);
        ${x.cap ? 'if (!gl_FrontFacing) gl_FragColor.rgb = uCap; else' : ''}
        { float fr = pow(1.0 - abs(dot(normal, vd)), 2.6); gl_FragColor.rgb = mix(gl_FragColor.rgb, uRim, fr * uRimK); }
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(uHazeR.x, uHazeR.y, vViewPosition.z) * .6); }
      #include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => `ink${x.fadeTo ? 'f' : ''}${x.cap ? 'c' : ''}${x.hole ? 'h' : ''}`;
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
const CLEFT_TOP = -.18, CLEFT = .3;
const PRE = profile([[.34, 3.2], [.36, 2.4], [.55, 1.8], [1.05, 1.38], [1.38, .88], [1.43, .38], [1.27, .04], [.92, -.12], [.46, -.172], [0, CLEFT_TOP]], 120, 1);
const PB = CLEFT_TOP - CLEFT;  // top of the spine
const POST = profile([[.3, -3.4], [.3, -2.6], [.42, -2.0], [.95, -1.55], [1.26, -1.12], [1.32, -.8], [1.17, -.6], [.82, PB - .02], [.4, PB], [0, PB]], 110, -1);

/** Along the bottom of the terminal (the active zone), by distance from the axis: the cleft face's height and the profile's arc length. */
const ZONE = PRE.filter(p => p.y < -.05 && p.r < 1.2).sort((a, b) => a.r - b.r);
function zoneAt(r: number, key: 'y' | 's') {
  if (r <= ZONE[0].r) return ZONE[0][key];
  for (let i = 1; i < ZONE.length; i++) if (ZONE[i].r >= r) { const a = ZONE[i - 1], b = ZONE[i], k = (r - a.r) / ((b.r - a.r) || 1); return a[key] + (b[key] - a[key]) * k; }
  return ZONE[ZONE.length - 1][key];
}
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
/** `cut`: pre-halved at z = 0 (fixed cuts). `live`: whole, and sliced by the moving cut. */
function protein(S: Shared, look: Look, kind: Kind, cut: boolean, live: boolean) {
  const g = new THREE.Group(), tone = look.tone[kind], pts = PROT[kind].map(([r, y]) => new THREE.Vector2(r, y));
  const back = inkMat(S, { color: tone.back }, live ? { cap: tone.cut } : {}), cutM = inkMat(S, { color: tone.cut });
  const lathe = new THREE.LatheGeometry([...pts, pts[0]], 28, cut ? Math.PI / 2 : 0, cut ? Math.PI : Math.PI * 2);
  g.add(new THREE.Mesh(lathe, back));
  if (cut) {
    const sg = new THREE.ShapeGeometry(new THREE.Shape(pts));
    const r = new THREE.Mesh(sg, cutM), l = new THREE.Mesh(sg, cutM); l.scale.x = -1;
    r.position.z = l.position.z = .004; g.add(r, l);
  }
  g.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
  g.userData.mats = [back, cutM];
  return g;
}

/* ---------- one phone ---------- */
interface Phone { fire(): void; reset(): void; spin(on: boolean): void; dispose(): void; turnTo(az: number, phi?: number): void }
function makePhone(host: HTMLElement, look: Look, mode: Mode, spin: boolean): Phone {
  const M = MODES.find(m => m.id === mode)!;
  host.innerHTML = `<p class="lbl"><b>${M.name}</b></p><p class="desc">${M.desc}</p>
    <div class="phone"><canvas class="bg"></canvas><canvas class="gl"></canvas><div class="grain"></div><div class="tags"></div>
      <div class="top"><div class="brand">NEXULA</div><div class="chip">Level 3 · The synapse</div></div>
      <div class="sheet"><div class="kk">Level 3</div><h2>The synapse</h2><p>Where the signal crosses to the next cell. Drag to look around; tap Fire to send one across.</p><button class="go">Fire across the synapse</button></div></div>`;
  const ph = host.querySelector<HTMLElement>('.phone')!, bg = ph.querySelector<HTMLCanvasElement>('.bg')!, cv = ph.querySelector<HTMLCanvasElement>('.gl')!;
  const tagsEl = ph.querySelector<HTMLElement>('.tags')!;
  ph.querySelector<HTMLElement>('.grain')!.style.background = `url(${grainURL()})`;
  const live = mode === 'turn', heal = mode === 'heal';

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = live;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .05, 60);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), .004);
  const S: Shared = { rim: { value: look.rim }, rimK: { value: look.rimK }, haze: { value: new THREE.Color('#f1edf1') }, hazeR: { value: new THREE.Vector2(6, 9.5) },
    cutN: { value: new THREE.Vector3(0, 0, 1) }, clip: [plane], hole: { value: [new THREE.Vector4(), new THREE.Vector4()] } };

  // light: soft sky, a key from the top left that casts the shadows
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9b2c8', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(-2.5, 4, 4.5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
  key.shadow.bias = -.0006; key.shadow.normalBias = .02; scene.add(key);

  // membranes: in 'turn' mode the halved shells turn to face the camera (they look the same from every side)
  const memG = new THREE.Group(); scene.add(memG);
  const cutTex = bilayerTex(), surfTex = surfaceTex(), inkTex = surfaceTex(true);
  const innerM = inkMat(S, { map: surfTex }, { fadeTo: '#dbd9e6', hole: !live }), cutMat = inkMat(S, { map: cutTex, roughness: .8 }, { hole: !live });
  // the outside: in 'heal' it's the neuron's ink, so the closed synapse looks like it belongs to Level 1
  const outerM = heal ? inkMat(S, { map: inkTex }, { fadeTo: '#2f2f3a', hole: true }) : innerM;
  const fronts: THREE.MeshStandardMaterial[] = [];
  for (const prof of [PRE, POST]) {
    const inP = prof.map(p => ({ ...inner(p), s: p.s }));
    const parts = [new THREE.Mesh(halfLathe(prof), outerM), new THREE.Mesh(halfLathe(inP), innerM), new THREE.Mesh(cutRibbons(prof), cutMat)];
    if (heal) {
      // the front halves, faded in as you turn away from the cut
      const fo = inkMat(S, { map: inkTex, transparent: true, opacity: 0 }, { fadeTo: '#2f2f3a' }), fi = inkMat(S, { map: surfTex, transparent: true, opacity: 0 }, { fadeTo: '#dbd9e6' });
      fronts.push(fo, fi);
      const a = new THREE.Mesh(halfLathe(prof, -Math.PI / 2), fo), b = new THREE.Mesh(halfLathe(inP, -Math.PI / 2), fi);
      a.renderOrder = 3; b.renderOrder = 2; parts.push(a, b);
    }
    // close off the cut ends of the axon and the spine neck, so from above or below there's no hole
    const end = (t0: number, m: THREE.MeshStandardMaterial) => { const d = new THREE.Mesh(new THREE.CircleGeometry(prof[0].r, 32, t0, Math.PI), m); d.rotation.x = -Math.PI / 2; d.position.y = prof[0].y; return d; };
    parts.push(end(0, outerM));
    if (heal) { const d = end(Math.PI, fronts[fronts.length - 2]); d.renderOrder = 3; parts.push(d); }
    for (const m of parts) { m.castShadow = true; m.receiveShadow = true; memG.add(m); }
  }

  // where things sit on a membrane: profile sample i, turned by angle f (π/2 and 3π/2 are the fixed cut)
  const onMem = (prof: PS[], i: number, f: number, lift = 0) => {
    const p = prof[i], c = Math.cos(f), s = Math.sin(f), mid = p.r - p.nr * T / 2;
    const n = new THREE.Vector3(p.nr * s, p.ny, p.nr * c).normalize();
    return { pos: new THREE.Vector3(mid * s, p.y - p.ny * T / 2, mid * c).addScaledVector(n, lift), n };
  };
  const nearest = (prof: PS[], r: number, y: number) => { let b = 0, d = 1e9; prof.forEach((p, i) => { const e = (p.r - r) ** 2 + (p.y - y) ** 2; if (e < d) { d = e; b = i; } }); return b; };
  const proteins: { kind: Kind; g: THREE.Group; pos: THREE.Vector3; n: THREE.Vector3 }[] = [];
  const place = (kind: Kind, prof: PS[], r: number, y: number, f: number) => {
    const cut = !live && Math.abs(Math.cos(f)) < 1e-6, at = onMem(prof, nearest(prof, r, y), f), g = protein(S, look, kind, cut, live);
    g.position.copy(at.pos); g.quaternion.setFromUnitVectors(Y, at.n); scene.add(g);
    proteins.push({ kind, g, pos: at.pos, n: at.n });
  };
  const R = Math.PI / 2, L = 3 * Math.PI / 2, TAU = Math.PI * 2;
  // Ca²⁺ channels at the active zone, receptors across the spine's face, transporters at the edge of the terminal
  if (live) {
    for (let i = 0; i < 9; i++) place('ca', PRE, .95, -.12, i / 9 * TAU + .2);
    for (let i = 0; i < 4; i++) place('ca', PRE, .55, -.12, i / 4 * TAU + .9);
    for (let i = 0; i < 12; i++) place('rec', POST, .68, PB, i / 12 * TAU);
    for (let i = 0; i < 6; i++) place('rec', POST, .32, PB, i / 6 * TAU + .5);
    for (let i = 0; i < 8; i++) place('reu', PRE, 1.3, .05, i / 8 * TAU + .35);
  } else {
    for (const [r, f] of [[.95, R], [.95, L], [.7, 2.4], [.8, 3.6], [.5, 3.0]] as const) place('ca', PRE, r, -.12, f);
    for (const [r, f] of [[.32, R], [.68, R], [.32, L], [.68, L], [.5, 2.5], [.55, 3.14], [.45, 3.8], [.85, 2.9], [.85, 3.5]] as const) place('rec', POST, r, PB, f);
    for (const f of [R, L, 2.2, 3.1, 4.0]) place('reu', PRE, 1.3, .05, f);
  }

  // vesicles: on a fixed cut some are halved (showing their own little bilayer and the transmitter inside); with the live cut, all are whole and get sliced
  const vesM = inkMat(S, { color: HEAD, roughness: .45 }, live ? { cap: RING } : {});
  const lumM = inkMat(S, { color: live ? RING : LUMEN }, live ? { cap: LUMEN } : {}), ringM = inkMat(S, { color: RING, roughness: .5 });
  const ntGeo = new THREE.SphereGeometry(.024, 10, 8), ntM = inkMat(S, { color: NT, emissive: new THREE.Color(NT).multiplyScalar(.25) }, live ? { cap: NT } : {});
  const preIn = (y: number) => { let r = 0; for (const p of PRE) if (Math.abs(p.y - y) < .06 && p.r > r) r = p.r; return r - T; };
  interface Ves { g: THREE.Group; home: THREE.Vector3; docked: boolean; fireT: number }
  const ves: Ves[] = [];
  const addVes = (p: THREE.Vector3, cut: boolean, docked: boolean) => {
    const g = new THREE.Group(); g.position.copy(p);
    const half = (r: number, m: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 14, Math.PI, Math.PI), m);
    if (cut) {
      g.add(half(VR, vesM), half(VR - .035, lumM));
      const ring = new THREE.Mesh(new THREE.RingGeometry(VR - .035, VR, 32), ringM); ring.position.z = .004; g.add(ring);
    } else if (live) g.add(new THREE.Mesh(new THREE.SphereGeometry(VR, 24, 16), vesM), new THREE.Mesh(new THREE.SphereGeometry(VR - .035, 20, 14), lumM));
    else g.add(new THREE.Mesh(new THREE.SphereGeometry(VR, 24, 16), vesM));
    if (cut || live) for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(ntGeo, ntM); m.position.set((Math.random() - .5) * .1, (Math.random() - .5) * .1, live ? (Math.random() - .5) * .1 : -.02 - Math.random() * .04); g.add(m);
    }
    g.traverse(o => { o.castShadow = true; o.receiveShadow = true; }); scene.add(g);
    ves.push({ g, home: p.clone(), docked, fireT: -99 });
  };
  const dockY = CLEFT_TOP + T + VR + .02;
  const fits = (p: THREE.Vector3) => !ves.some(v => v.home.distanceTo(p) < VR * 2.15);
  if (live) {
    for (let tries = 0; tries < 400 && ves.length < 10; tries++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * .85, p = new THREE.Vector3(r * Math.sin(a), dockY, r * Math.cos(a));
      if (fits(p)) addVes(p, false, true);
    }
    for (let tries = 0; tries < 900 && ves.length < 30; tries++) {
      const y = dockY + .05 + Math.random() * 1.0, a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (preIn(y) - VR - .03);
      const p = new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)); if (fits(p)) addVes(p, false, false);
    }
  } else {
    for (const x of [-.58, -.16, .3, .66]) addVes(new THREE.Vector3(x, dockY, 0), true, true);
    for (const [x, y] of [[-.4, .3], [.08, .22], [.5, .36], [-.85, .55], [.9, .7], [-.2, .62], [.3, .85]]) addVes(new THREE.Vector3(x, y, 0), true, false);
    for (let tries = 0; tries < 600 && ves.length < 22; tries++) {
      const y = dockY + Math.random() * .95, z = -VR - .25 - Math.random() * .9, x = (Math.random() - .5) * 2.6;
      if (Math.hypot(x, z) > preIn(y) - VR - .02) continue;
      const p = new THREE.Vector3(x, y, z); if (fits(p)) addVes(p, false, false);
    }
  }

  // neurotransmitter drifting in the cleft
  const cleftY = (CLEFT_TOP + PB) / 2;
  const idle: { m: THREE.Mesh; b: THREE.Vector3; ph: number }[] = [];
  for (let i = 0; i < (live ? 28 : 14); i++) {
    const a = live ? Math.random() * TAU : R + Math.random() * Math.PI, r = .05 + Math.sqrt(Math.random()) * .95;
    const m = new THREE.Mesh(ntGeo, ntM), b = new THREE.Vector3(r * Math.sin(a), cleftY + (Math.random() - .5) * .14, live ? r * Math.cos(a) : Math.min(-.05, r * Math.cos(a)));
    m.position.copy(b); m.castShadow = true; scene.add(m); idle.push({ m, b, ph: Math.random() * 9 });
  }

  // firing: Ca²⁺ in through the channels, docked vesicles fuse, transmitter crosses to the receptors, some is taken back up
  const caGeo = new THREE.SphereGeometry(.03, 10, 8), caM = inkMat(S, { color: CA, emissive: new THREE.Color(CA).multiplyScalar(.2) }, live ? { cap: CA } : {});
  interface Fly { m: THREE.Mesh; pts: THREE.Vector3[]; t0: number; dur: number }
  const flies: Fly[] = [];
  let fireT = -99;
  const recGlow = proteins.filter(p => p.kind === 'rec').map(p => (p.g.userData.mats as THREE.MeshStandardMaterial[])).flat();
  const cutN = S.cutN.value, behind = (p: THREE.Vector3) => p.dot(cutN) < -.03;
  const clock = new THREE.Clock();
  const fire = () => {
    const t = clock.getElapsedTime(); fireT = t;
    const vis = (p: THREE.Vector3) => !live || behind(p);
    for (const p of proteins.filter(p => p.kind === 'ca' && vis(p.pos))) for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(caGeo, caM); scene.add(m);
      const jit = () => new THREE.Vector3((Math.random() - .5) * .2, 0, (Math.random() - .5) * .2);
      const out = p.pos.clone().addScaledVector(p.n, .25).add(jit()), inn = p.pos.clone().addScaledVector(p.n, -.3).add(jit()).add(new THREE.Vector3(0, .05 + Math.random() * .15, 0));
      flies.push({ m, pts: [out, p.pos.clone().addScaledVector(p.n, .06), p.pos.clone().addScaledVector(p.n, -.06), inn], t0: t + i * .08, dur: .9 });
    }
    const recs = proteins.filter(p => p.kind === 'rec' && vis(p.pos)), reus = proteins.filter(p => p.kind === 'reu' && vis(p.pos));
    // release from the two docked vesicles nearest the cut, on the open side
    const ready = ves.filter(v => v.docked && vis(v.home)).sort((a, b) => Math.abs(a.home.dot(cutN)) - Math.abs(b.home.dot(cutN))).slice(0, 2);
    for (const v of ready) {
      v.fireT = t;
      for (let i = 0; i < 9 && recs.length; i++) {
        const m = new THREE.Mesh(ntGeo, ntM); scene.add(m); m.visible = false;
        const start = new THREE.Vector3(v.home.x, CLEFT_TOP - .02, v.home.z).addScaledVector(cutN, -.02 - Math.random() * .05);
        const toRec = Math.random() < .7 || !reus.length, target = toRec ? recs[Math.floor(Math.random() * recs.length)] : reus[Math.floor(Math.random() * reus.length)];
        const end = target.pos.clone().addScaledVector(target.n, toRec ? .23 : .11);
        const mid = start.clone().lerp(end, .5).add(new THREE.Vector3((Math.random() - .5) * .3, 0, 0)).addScaledVector(cutN, -.05 - Math.random() * .2); mid.y = cleftY;
        flies.push({ m, pts: [start, mid, end, end.clone()], t0: t + .95 + Math.random() * .25, dur: 1.3 + Math.random() * .6 });
      }
    }
  };

  // camera: straight on to the cut, a little from above
  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false;
  // a phone-width swipe turns it most of the way round; the fixed cut keeps the small, slow swing
  controls.rotateSpeed = mode === 'fixed' ? .5 : 1.5;
  controls.autoRotate = spin && mode !== 'fixed'; controls.autoRotateSpeed = 1.6;
  const TGT = new THREE.Vector3(0, -.05, 0), DIR = new THREE.Vector3(0, .3, 1).normalize();
  const sph = new THREE.Spherical().setFromVector3(DIR);
  if (mode === 'fixed') { controls.minAzimuthAngle = -.55; controls.maxAzimuthAngle = .55; }
  if (mode === 'fixed') { controls.minPolarAngle = sph.phi - .3; controls.maxPolarAngle = sph.phi + .25; }
  else { controls.minPolarAngle = .2; controls.maxPolarAngle = Math.PI - .2; }   // over the top and underneath too
  let baseDist = 7;
  const reset = () => { controls.target.copy(TGT); camera.position.copy(TGT).addScaledVector(DIR, baseDist); controls.update(); };

  // labels
  const nearCut = (kind: Kind) => proteins.filter(p => p.kind === kind && p.pos.dot(cutN) < .02).sort((a, b) => Math.abs(a.pos.dot(cutN)) - Math.abs(b.pos.dot(cutN)))[0] ?? proteins.find(p => p.kind === kind)!;
  const side = () => new THREE.Vector3(1, 0, 0).applyAxisAngle(Y, live ? memG.rotation.y : 0);
  const TAGS: [string, () => THREE.Vector3, boolean][] = [   // text, anchor, inside (hidden when closed)
    ['Presynaptic terminal', () => new THREE.Vector3(0, 1.25, 0).addScaledVector(cutN, -.4), false],
    ['Vesicle', () => { const v = ves.filter(v => !v.docked && v.home.dot(cutN) < .02).sort((a, b) => Math.abs(a.home.dot(cutN)) - Math.abs(b.home.dot(cutN)))[0]; return v.home.clone().add(new THREE.Vector3(0, VR + .07, 0)); }, true],
    ['Ca²⁺ channel', () => nearCut('ca').pos.clone().add(new THREE.Vector3(0, -.2, 0)), true],
    ['Synaptic cleft', () => side().multiplyScalar(-1.12).setY(cleftY), true],
    ['Receptor', () => nearCut('rec').pos.clone().add(new THREE.Vector3(0, -.2, 0)), true],
    ['Reuptake transporter', () => nearCut('reu').pos.clone().add(new THREE.Vector3(0, .2, 0)), true],
    ['Postsynaptic spine', () => new THREE.Vector3(0, -1.25, 0).addScaledVector(cutN, -.4), false],
  ];
  tagsEl.innerHTML = TAGS.map(([t]) => `<span>${t}</span>`).join('');
  const tagEls = [...tagsEl.children] as HTMLElement[];

  let W = 0, H = 0;
  const resize = () => {
    const r = ph.getBoundingClientRect(); if (!r.width) return;
    W = r.width; H = r.height;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(W, H, false);
    // the aura background, and a view offset that centres the scene above the sheet (as the app does)
    const b = auraBg(W, H); bg.width = b.width; bg.height = b.height; bg.getContext('2d')!.drawImage(b, 0, 0);
    const top = 70, ry = H * .42, c = (top + H - ry) / 2;
    let y0: number, F: number; if (c <= H / 2) { y0 = H - 2 * c; F = H + y0; } else { y0 = 0; F = 2 * c; }
    camera.aspect = W / F; camera.setViewOffset(W, F, 0, y0, W, H); camera.updateProjectionMatrix();
    const tv = Math.tan(THREE.MathUtils.degToRad(15)) * (H - ry - top) / F, th = Math.tan(THREE.MathUtils.degToRad(15)) * W / F;
    baseDist = Math.max(1.15 / tv, 1.45 / th) * 1.12;
    controls.minDistance = baseDist * .35; controls.maxDistance = baseDist * 1.25;
    S.hazeR.value.set(baseDist - .2, baseDist + 2.6);
  };
  resize(); reset();
  const ro = new ResizeObserver(() => { resize(); }); ro.observe(ph);
  ph.querySelector('.go')!.addEventListener('click', fire);

  const tmp = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime(), since = t - fireT;
    controls.update();
    const az = controls.getAzimuthalAngle();
    // the live cut faces the camera; the shells turn with it
    if (live) { memG.rotation.y = az; cutN.set(Math.sin(az), 0, Math.cos(az)); plane.normal.copy(cutN).negate(); }
    // healing: the front half fades back in as you turn away from the cut
    const h = heal ? smooth(.45, 1.35, Math.abs(az)) : 0;
    for (const m of fronts) { m.opacity = h; m.depthWrite = h > .97; m.visible = h > .01; }
    for (const o of idle) o.m.position.set(o.b.x + Math.sin(t * .6 + o.ph) * .05, o.b.y + Math.sin(t * .9 + o.ph * 2) * .03, o.b.z + Math.cos(t * .5 + o.ph) * .05);
    // fired vesicles fuse and come back
    for (const v of ves) {
      const s = t - v.fireT; if (s > 5) continue;
      const k = s < .7 ? 0 : s < 1.1 ? (s - .7) / .4 : s < 3.6 ? 1 : s < 4.6 ? 1 - (s - 3.6) : 0;
      v.g.position.copy(v.home).y -= (s > .5 && s < 4.6 ? Math.min(1, (s - .5) / .3) : 0) * .03;
      v.g.scale.setScalar(Math.max(.001, 1 - k));
    }
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i], k = (t - f.t0) / f.dur;
      if (k < 0) { f.m.visible = false; continue; }
      if (k >= 1) { scene.remove(f.m); flies.splice(i, 1); continue; }
      f.m.visible = true;
      const seg = Math.min(2, Math.floor(k * 3)), e = k * 3 - seg; f.m.position.lerpVectors(f.pts[seg], f.pts[seg + 1], e * e * (3 - 2 * e));
      f.m.scale.setScalar(Math.min(1, (1 - k) * 6, k * 10));
    }
    // receptors light up while transmitter is bound
    const glow = since > 1.8 && since < 4 ? Math.sin(Math.min(1, (since - 1.8) / .4) * Math.PI / 2) * Math.min(1, (4 - since) / .6) : 0;
    for (const m of recGlow) m.emissive.set(NT).multiplyScalar(glow * .45);
    renderer.render(scene, camera);
    // labels follow their anchors; the inside ones go when the synapse is closed
    TAGS.forEach(([, at, inside], i) => {
      tmp.copy(at()).project(camera);
      const el = tagEls[i]; el.style.left = `${(tmp.x + 1) / 2 * W}px`; el.style.top = `${(1 - tmp.y) / 2 * H}px`;
      el.style.opacity = String(.75 * (inside ? 1 - h : 1));
    });
  });
  return {
    fire, reset,
    spin(on) { controls.autoRotate = on && mode !== 'fixed'; },
    turnTo(az, phi) { const o = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); o.theta = az; if (phi !== undefined) o.phi = phi; camera.position.setFromSpherical(o).add(controls.target); controls.update(); },
    dispose() { renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.forceContextLoss(); host.remove(); },
  };
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let grainU = '';
function grainURL() {
  if (grainU) return grainU;
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d')!, d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return (grainU = c.toDataURL());
}

/* ---------- the page ---------- */
const q = new URLSearchParams(location.search);
const grid = document.getElementById('pair')!;
let lookId = q.get('look') ?? 'ink', spinning = false, phones: Phone[] = [];
const onlyMode = q.get('m') as Mode | null;
if (onlyMode) grid.style.cssText = 'grid-template-columns:minmax(0,1fr);padding:0;max-width:none';
function build() {
  phones.forEach(p => p.dispose());
  const look = LOOKS.find(l => l.id === lookId)!;
  phones = MODES.filter(m => !onlyMode || m.id === onlyMode).map(m => { const d = document.createElement('div'); grid.appendChild(d); return makePhone(d, look, m.id, spinning); });
  document.querySelectorAll<HTMLElement>('#look button').forEach(b => b.classList.toggle('on', b.dataset.look === lookId));
}
document.getElementById('look')!.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-look]'); if (b && b.dataset.look !== lookId) { lookId = b.dataset.look!; build(); } });
document.getElementById('fire')!.addEventListener('click', () => phones.forEach(p => p.fire()));
document.getElementById('reset')!.addEventListener('click', () => phones.forEach(p => p.reset()));
const spinBtn = document.getElementById('spin')!;
spinBtn.addEventListener('click', () => { spinning = !spinning; spinBtn.classList.toggle('on', spinning); spinBtn.textContent = spinning ? 'Stop spinning' : 'Spin'; phones.forEach(p => p.spin(spinning)); });
build();
(window as unknown as { __syn: unknown }).__syn = { get phones() { return phones; } };
