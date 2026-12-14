/**
 * A patch of axon membrane for the action potential lesson.
 *
 * What moves on screen comes from the Hodgkin–Huxley model (src/sim/hh.ts), not from keyframes:
 *  - Na⁺ channel activation gates open with m³ and the inactivation lid closes as h falls,
 *  - K⁺ channel gates open with n⁴,
 *  - ions stream through at a rate proportional to the model's Na⁺ and K⁺ currents,
 *  - the + and − charges either side flip when the inside goes positive.
 * Channel and pump shapes are simplified sketches of their published structures
 * (Shen et al. 2019; Doyle et al. 1998; Morth et al. 2007), not structural models.
 * Every channel shows the model's average state: real channels flicker open and shut one at a
 * time (Neher & Sakmann 1976) and the model describes their average.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NEURON_VERT, NEURON_FRAG } from '../scene/look';

const V3 = THREE.Vector3;
type V3 = THREE.Vector3;

export const NA_COL = '#ff7a45', K_COL = '#4f7cff', PUMP_COL = '#9a7bd8', LEAK_COL = '#6fa8c9';
export type PatchPart = 'membrane' | 'na' | 'k' | 'leak' | 'pump';

export interface PatchModel { m: number; h: number; n: number; naIn: number; kOut: number; mv: number }

function mat(color: string, glass = 0, alpha = 1) {
  return new THREE.ShaderMaterial({
    vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG, transparent: true, depthWrite: glass < .5,
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uTint: { value: new THREE.Color(color) },
      uRim: { value: new THREE.Color('#ffffff') }, uRimK: { value: .5 }, uFlashCol: { value: new THREE.Color('#ffffff') },
      uCore: { value: .12 }, uAlpha: { value: alpha },
      uOp: { value: 0 }, uGlass: { value: glass }, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 },
    },
  });
}

/** Membrane is a slab in the XZ plane, 0.44 thick: outside is +y, inside is −y. Units are patch-local. */
const W = 2.6, D = 1.5, T = .44, HALF = T / 2;
const OUT_Y: [number, number] = [HALF + .12, 1.05], IN_Y: [number, number] = [-1.05, -HALF - .12];

interface Channel {
  kind: 'na' | 'k' | 'leak';
  g: THREE.Group;
  subs: THREE.Mesh[];
  lid?: THREE.Mesh;
  pos: V3;
  flux: number;  // accumulated particles waiting to be released
}

export function buildPatch() {
  const group = new THREE.Group();
  const mats: Record<PatchPart, THREE.ShaderMaterial> = {
    membrane: mat('#e9d9b8', .55, .9), na: mat(NA_COL), k: mat(K_COL), leak: mat(LEAK_COL), pump: mat(PUMP_COL),
  };
  const looks: Record<PatchPart, { lit: number; dim: number }> = {
    membrane: { lit: 0, dim: 0 }, na: { lit: 0, dim: 0 }, k: { lit: 0, dim: 0 }, leak: { lit: 0, dim: 0 }, pump: { lit: 0, dim: 0 },
  };
  const target: Record<PatchPart, { lit: number; dim: number }> = JSON.parse(JSON.stringify(looks));

  // the lipid bilayer: two leaflets with a thin gap, see-through so the channels show
  const leaf = new RoundedBoxGeometry(W, T * .44, D, 3, .06);
  const top = new THREE.Mesh(leaf, mats.membrane); top.position.y = T * .28;
  const bot = new THREE.Mesh(leaf, mats.membrane); bot.position.y = -T * .28;
  top.renderOrder = bot.renderOrder = 3;
  group.add(top, bot);

  // channels and the pump, spread along the patch in two rows
  const layout: (['na' | 'k' | 'leak' | 'pump', number, number])[] = [
    ['na', -1.02, .3], ['k', -.72, -.28], ['leak', -.42, .32], ['na', -.12, -.26],
    ['pump', .22, .26], ['k', .5, -.3], ['na', .78, .3], ['k', 1.06, -.22],
  ];
  const channels: Channel[] = [];
  const subGeo = new THREE.CapsuleGeometry(.055, .34, 6, 12);
  const lidGeo = new THREE.SphereGeometry(.07, 16, 12);
  let pump: THREE.Group | null = null;
  for (const [kind, x, z] of layout) {
    if (kind === 'pump') {
      pump = new THREE.Group(); pump.position.set(x, 0, z);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.15, .38, 8, 16), mats.pump); pump.add(body);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.16, 18, 14), mats.pump); cap.position.set(.05, -HALF - .18, 0); cap.scale.set(1.2, .8, 1); pump.add(cap);
      group.add(pump); continue;
    }
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    const subs: THREE.Mesh[] = [];
    const n = kind === 'leak' ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(subGeo, mats[kind]); s.userData.a = (i / n) * Math.PI * 2 + Math.PI / 4;
      g.add(s); subs.push(s);
    }
    const ch: Channel = { kind, g, subs, pos: new V3(x, 0, z), flux: 0 };
    if (kind === 'na') { ch.lid = new THREE.Mesh(lidGeo, mats.na); g.add(ch.lid); }
    channels.push(ch);
  }

  // ions: Na⁺ mostly outside, K⁺ mostly inside (Hodgkin & Katz 1949)
  const ionGeo = new THREE.SphereGeometry(.027, 10, 8);
  const naMat = new THREE.MeshBasicMaterial({ color: NA_COL, transparent: true, opacity: 0 });
  const kMat = new THREE.MeshBasicMaterial({ color: K_COL, transparent: true, opacity: 0 });
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  function pool(m: THREE.MeshBasicMaterial, nOut: number, nIn: number) {
    const N = nOut + nIn, im = new THREE.InstancedMesh(ionGeo, m, N);
    const base: V3[] = [], ph: number[] = [];
    for (let i = 0; i < N; i++) {
      const y = i < nOut ? rnd(...OUT_Y) : rnd(...IN_Y);
      base.push(new V3(rnd(-W / 2 + .05, W / 2 - .05), y, rnd(-D / 2, D / 2))); ph.push(Math.random() * 100);
    }
    group.add(im); return { im, base, ph };
  }
  const na = pool(naMat, 60, 6), k = pool(kMat, 5, 60);

  // ions in transit through channels or the pump
  interface Mover { from: V3; to: V3; via: V3; t: number; dur: number; kind: 'na' | 'k' }
  const movers: Mover[] = [];
  const MOVERS = 80;
  const mvMesh = { na: new THREE.InstancedMesh(ionGeo, naMat, MOVERS), k: new THREE.InstancedMesh(ionGeo, kMat, MOVERS) };
  group.add(mvMesh.na, mvMesh.k);

  // charge signs either side of the membrane
  function signTex(ch: string, color: string) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; g.fillStyle = color; g.font = '600 52px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, 32, 34); return new THREE.CanvasTexture(c);
  }
  const plusT = signTex('+', '#c8322a'), minusT = signTex('−', '#2a4fc8');
  const signs: { s: THREE.Sprite; outside: boolean }[] = [];
  for (let i = 0; i < 9; i++) for (const outside of [true, false]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: plusT, transparent: true, opacity: 0, depthTest: false }));
    s.scale.setScalar(.14); s.position.set(-W / 2 + .15 + i * (W - .3) / 8, outside ? HALF + .07 : -HALF - .07, D / 2 + .02);
    s.renderOrder = 12; group.add(s); signs.push({ s, outside });
  }

  let op = 0, pumpT = 0, pumpOn = false;
  const tmpM = new THREE.Matrix4(), tmpV = new V3(), tmpS = new V3(), axis = new V3(), q = new THREE.Quaternion(), one = new V3(1, 1, 1);

  function spawn(kind: 'na' | 'k', ch: V3, outward: boolean, dur = .9) {
    if (movers.length >= MOVERS) return;
    const from = new V3(ch.x + rnd(-.25, .25), outward ? rnd(-.7, -.35) : rnd(.35, .7), ch.z + rnd(-.2, .2));
    const to = new V3(ch.x + rnd(-.35, .35), outward ? rnd(.35, .8) : rnd(-.8, -.35), ch.z + rnd(-.25, .25));
    movers.push({ from, to, via: ch.clone(), t: 0, dur, kind });
  }

  /**
   * Advance the visuals. `simDt` is model time elapsed this frame (ms), `dt` real time (s).
   * Flux: one particle per channel per (current / FLUX) µA·ms/cm². A display scale, not a molecule count:
   * in reality only a tiny fraction of ions cross per spike (Hille 2001).
   */
  const FLUX = 160;
  function update(md: PatchModel, simDt: number, dt: number, time: number, visible: boolean) {
    op += ((visible ? 1 : 0) - op) * (1 - Math.exp(-dt * 3));
    group.visible = op > .01;
    if (!group.visible) return;
    const a = 1 - Math.exp(-dt * 4);
    for (const key of Object.keys(mats) as PatchPart[]) {
      const L = looks[key], tg = target[key];
      L.lit += (tg.lit - L.lit) * a; L.dim += (tg.dim - L.dim) * a;
      const u = mats[key].uniforms;
      u.uOp.value = op; u.uLit.value = L.lit * (.85 + .15 * Math.sin(time * 2.4)); u.uDim.value = L.dim;
    }
    // gates
    const naOpen = md.m ** 3, lidShut = 1 - md.h, kOpen = md.n ** 4;
    for (const ch of channels) {
      const open = ch.kind === 'na' ? Math.min(1, naOpen * 1.6) : ch.kind === 'k' ? Math.min(1, kOpen * 2.2) : .35;
      const r = .065 + .07 * open, tilt = .05 + .28 * open;
      for (const s of ch.subs) {
        const ang = s.userData.a as number;
        s.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
        s.quaternion.setFromAxisAngle(axis.set(-Math.sin(ang), 0, Math.cos(ang)), tilt);
      }
      if (ch.lid) {
        // the inactivation lid swings under the pore as h falls
        const k2 = Math.min(1, lidShut * 1.4);
        ch.lid.position.set(.2 * (1 - k2), -HALF - .06, .05 * (1 - k2));
      }
      // ion flow: Na⁺ in through Na⁺ channels; K⁺ out through K⁺ channels; a slow K⁺ trickle through leak channels
      if (simDt > 0) {
        if (ch.kind === 'na') ch.flux += Math.max(0, md.naIn) * simDt / FLUX;
        else if (ch.kind === 'k') ch.flux += Math.max(0, md.kOut) * simDt / FLUX;
        else ch.flux += simDt * .02;
      }
      while (ch.flux >= 1) { ch.flux -= 1; spawn(ch.kind === 'na' ? 'na' : 'k', ch.pos, ch.kind !== 'na'); }
    }
    // the pump: 3 Na⁺ out, then 2 K⁺ in (Post & Jolly 1957). Its pace here is for show.
    if (pump) {
      if (pumpOn) {
        pumpT += dt;
        if (pumpT > 1.6) { pumpT = 0; for (let i = 0; i < 3; i++) spawn('na', pump.position, true, 1.1); setTimeout(() => { for (let i = 0; i < 2; i++) spawn('k', pump!.position, false, 1.1); }, 650); }
      }
      pump.rotation.y = Math.sin(time * 1.3) * .15 * (pumpOn ? 1 : .2);
    }
    // resting ions drift
    for (const P of [na, k]) {
      P.im.count = P.base.length;
      for (let i = 0; i < P.base.length; i++) {
        const b = P.base[i], p = P.ph[i];
        tmpV.set(b.x + Math.sin(time * .5 + p) * .06, b.y + Math.sin(time * .7 + p * 2) * .04, b.z + Math.cos(time * .4 + p) * .06);
        P.im.setMatrixAt(i, tmpM.compose(tmpV, q, one));
      }
      P.im.instanceMatrix.needsUpdate = true;
    }
    naMat.opacity = kMat.opacity = op;
    // ions in transit: through the pore (via), then out the other side
    let nn = 0, nk = 0;
    for (let i = movers.length - 1; i >= 0; i--) {
      const mv = movers[i]; mv.t += dt / mv.dur;
      if (mv.t >= 1) { movers.splice(i, 1); continue; }
      const t = mv.t;
      if (t < .5) tmpV.lerpVectors(mv.from, mv.via, t * 2); else tmpV.lerpVectors(mv.via, mv.to, (t - .5) * 2);
      const s = Math.min(1, t * 6, (1 - t) * 6);
      tmpM.compose(tmpV, q, tmpS.setScalar(s));
      if (mv.kind === 'na') mvMesh.na.setMatrixAt(nn++, tmpM); else mvMesh.k.setMatrixAt(nk++, tmpM);
    }
    mvMesh.na.count = nn; mvMesh.k.count = nk;
    mvMesh.na.instanceMatrix.needsUpdate = mvMesh.k.instanceMatrix.needsUpdate = true;
    // charges: outside +, inside − at rest; they swap while the inside is positive
    const flip = Math.max(0, Math.min(1, (md.mv + 10) / 30));
    for (const { s, outside } of signs) {
      const plus = outside ? flip < .5 : flip >= .5;
      s.material.map = plus ? plusT : minusT;
      s.material.opacity = op * (.25 + .6 * Math.abs(flip - .5) * 2);
    }
  }

  function highlight(parts: PatchPart[]) {
    for (const key of Object.keys(target) as PatchPart[]) {
      const on = parts.includes(key);
      target[key].lit = on ? 1 : 0;
      target[key].dim = parts.length && !on && key !== 'membrane' ? .45 : 0;
    }
  }
  function setPump(on: boolean) { pumpOn = on; if (on) pumpT = 1.2; }
  function setRim(rim: [number, number, number], flash: string) {
    for (const m of Object.values(mats)) { (m.uniforms.uRim.value as THREE.Color).setRGB(...rim); (m.uniforms.uFlashCol.value as THREE.Color).set(flash); }
  }
  function clearFlux() { movers.length = 0; for (const c of channels) c.flux = 0; }

  return { group, update, highlight, setPump, setRim, clearFlux, size: { w: W, h: 2.1 } };
}
export type Patch = ReturnType<typeof buildPatch>;
