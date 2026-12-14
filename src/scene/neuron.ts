/**
 * The clean multipolar neuron (level 1), in the spirit of real reconstructions:
 * fine, wandering, hair-thin branches and a small cell body.
 *
 * How it avoids the clunky look:
 * - Thin everywhere. Dendrites start at ~0.06 and halve within a couple of forks; tips end in points.
 * - Radius is continuous across every fork (children start exactly where the parent ends), and there
 *   are no joint spheres, so there are no bumps or seams.
 * - The soma is one smooth surface that swells into a mound where each dendrite leaves it, so
 *   branches grow out of the cell instead of being stuck into a ball.
 * - Paths kink a little all the time, like real dendrites, rather than being smooth noodles.
 * - All parts of one kind are merged into one mesh (few draw calls on phones).
 *
 * Units: the soma radius is SOMA (0.46). The body group's origin is the soma centre;
 * the axon leaves along +x.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../lib/util';
import type { PartId } from '../content/parts';

const V3 = THREE.Vector3;
type V3 = THREE.Vector3;

export interface Seg { curve: THREE.CatmullRomCurve3; r0: number; r1: number; parent: Seg | null; leaf: boolean; order: number }

export const SOMA = .46;
export const NUC_POS = new V3(-.04, .02, 0), NUC_R = .24;
export const HILL = { x0: .42, x1: 1.05 };
/** Where the myelin starts and ends along the axon (curve parameter u). */
export const MS = .07, ME = .85;

/** Tube whose radius follows rf(t), t from 0 to 1 along the curve. */
export function radTube(curve: THREE.Curve<V3>, tub: number, rad: number, rf: (t: number) => number) {
  const g = new THREE.TubeGeometry(curve, tub, 1, rad, false);
  const pos = g.attributes.position as THREE.BufferAttribute, C = new V3(), v = new V3();
  for (let i = 0; i <= tub; i++) {
    curve.getPointAt(i / tub, C); const r = rf(i / tub);
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pos, k).sub(C).multiplyScalar(r).add(C); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  return g;
}
function perp(d: V3) { const a = Math.abs(d.x) < .9 ? new V3(1, 0, 0) : new V3(0, 1, 0); return a.cross(d).normalize(); }
function turn(d: V3, ang: number, phi: number) { const ax = perp(d).applyAxisAngle(d, phi); return d.clone().applyAxisAngle(ax, ang).normalize(); }
/** A path that drifts in one direction and kinks a little at every step. */
function wander(R: () => number, start: V3, dir: V3, len: number, kink: number, drift: number) {
  const n = Math.max(5, Math.round(len * 11)), pts = [start.clone()], d = dir.clone().normalize();
  const bend = new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(drift);
  let p = start.clone();
  for (let i = 1; i <= n; i++) {
    d.addScaledVector(bend, 1 / n).add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(kink)).normalize();
    p = p.clone().addScaledVector(d, len / n); pts.push(p);
  }
  return { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), end: p, dir: d.clone() };
}

/**
 * Build the neuron. `mat(pid)` gives the material for each part. Every mesh is tagged with
 * userData.part and added to `body`; the caller registers them for picking and highlighting.
 */
export function buildNeuron(mat: (pid: PartId) => THREE.Material) {
  const R = rng(31);
  const body = new THREE.Group();
  const geos: Partial<Record<PartId, THREE.BufferGeometry[]>> = {};
  const put = (pid: PartId, g: THREE.BufferGeometry, m?: THREE.Matrix4) => {
    if (m) g.applyMatrix4(m);
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    (geos[pid] ??= []).push(g);
  };
  const dendSegs: Seg[] = [], termSegs: Seg[] = [], colSegs: Seg[] = [];

  /* where the dendrites leave the soma: spread all round, but not where the axon leaves (+x) */
  const NPRIM = 8, prim: V3[] = [];
  for (let i = 0; prim.length < NPRIM && i < 400; i++) {
    const d = new V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .05) continue; d.normalize();
    if (d.x > .45 || prim.some(o => o.dot(d) > .55)) continue;
    prim.push(d);
  }
  const AXDIR = new V3(1, 0, 0);

  /* soma: a smooth, slightly irregular body that swells into a mound under each dendrite and the axon */
  {
    const g = new THREE.SphereGeometry(SOMA, 72, 54), pos = g.attributes.position as THREE.BufferAttribute, v = new V3(), n = new V3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); n.copy(v).normalize();
      let s = 1 + .05 * Math.sin(3 * n.x + 1.1) * Math.sin(2.5 * n.y + .3) * Math.sin(3.2 * n.z + 2);
      for (const d of prim) s += .42 * Math.pow(Math.max(0, n.dot(d)), 14);
      s += .55 * Math.pow(Math.max(0, n.dot(AXDIR)), 10);
      v.multiplyScalar(s); pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    put('soma', g);
  }
  put('nucleus', new THREE.SphereGeometry(NUC_R, 32, 24), new THREE.Matrix4().makeTranslation(NUC_POS.x, NUC_POS.y, NUC_POS.z));

  /* dendrites */
  const grow = (pid: PartId, list: Seg[], start: V3, dir: V3, r0: number, len: number, order: number, maxOrder: number, parent: Seg | null, flare: number) => {
    const w = wander(R, start, dir, len, .32, .55);
    const leaf = order >= maxOrder || r0 < .007;
    const r1 = leaf ? .0025 : r0 * .66;
    const seg: Seg = { curve: w.curve, r0, r1, parent, leaf, order };
    list.push(seg);
    const tub = Math.max(12, Math.round(len * 34));
    put(pid, radTube(w.curve, tub, 6, t => r0 * Math.pow(r1 / r0, t) * (1 + flare * Math.exp(-t * 7))));
    if (leaf) return;
    const phi = R() * Math.PI * 2, a = .32 + R() * .28;
    const c0 = r1, nl = len * (.74 + R() * .14);
    grow(pid, list, w.end, turn(w.dir, a * (.6 + R() * .4), phi), c0, nl, order + 1, maxOrder, seg, 0);
    grow(pid, list, w.end, turn(w.dir, -a * (.7 + R() * .5), phi), c0 * (.85 + R() * .15), nl * (.8 + R() * .25), order + 1, maxOrder, seg, 0);
  };
  prim.forEach(d => {
    grow('dendrites', dendSegs, d.clone().multiplyScalar(SOMA * .78), d, .055 + R() * .015, .9 + R() * .5, 0, 3 + (R() < .55 ? 1 : 0), null, 1.4);
  });

  /* hillock + axon (+x) */
  const hill = new THREE.CatmullRomCurve3([new V3(HILL.x0, 0, 0), new V3(.75, .01, 0), new V3(HILL.x1, 0, 0)]);
  put('hillock', radTube(hill, 20, 12, t => .13 * Math.pow(.028 / .13, Math.pow(t, .7))));
  const axonCurve = new THREE.CatmullRomCurve3([new V3(1.02, 0, 0), new V3(2.4, .1, .04), new V3(3.9, -.08, -.06), new V3(5.4, .12, .03), new V3(6.9, -.04, .07), new V3(8.3, .02, 0)], false, 'centripetal');
  put('axon', radTube(axonCurve, 240, 6, () => .028));
  const NSEG = 6, GAP = .02, SL = (ME - MS + GAP) / NSEG;
  const nodeU: number[] = [], myelinU: [number, number][] = [];
  for (let i = 0; i < NSEG; i++) {
    const a = MS + i * SL, b = a + SL - GAP; myelinU.push([a, b]);
    // each myelin segment follows the axon's curve rather than being a straight rod
    put('myelin', radTube(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => axonCurve.getPointAt(a + (b - a) * k / 8))), 40, 14, t => {
      const e = .09, x = Math.min(t, 1 - t) * axonCurve.getLength() * (b - a);
      return .028 + (.066 - .028) * (x >= e ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((e - x) / e, 2))));
    }));
    if (i < NSEG - 1) {
      const u = b + GAP / 2; nodeU.push(u);
      const qn = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), axonCurve.getTangentAt(u));
      put('nodes', new THREE.TorusGeometry(.04, .011, 8, 24), new THREE.Matrix4().compose(axonCurve.getPointAt(u), qn, new V3(1, 1, 1)));
    }
  }
  // axon collateral from the second node
  {
    const u = nodeU[1];
    grow('axon', colSegs, axonCurve.getPointAt(u), turn(axonCurve.getTangentAt(u), 1.1, .9), .016, 1.2, 0, 2, null, 0);
    colSegs.filter(s => s.leaf).forEach(s => { const e = s.curve.getPointAt(1); put('terminals', new THREE.SphereGeometry(.026, 10, 8), new THREE.Matrix4().makeTranslation(e.x, e.y, e.z)); });
  }
  // terminal arbor
  const E = axonCurve.getPointAt(1), T = axonCurve.getTangentAt(1);
  for (let k = 0; k < 3; k++) grow('terminals', termSegs, E, turn(T, .35 + R() * .25, k * 2.1 + R() * .4), .022, .5 + R() * .2, 0, 2, null, 0);
  const boutons: { pos: V3; dir: V3 }[] = [];
  termSegs.filter(s => s.leaf).forEach(s => {
    const e = s.curve.getPointAt(1), d = s.curve.getTangentAt(1);
    put('terminals', new THREE.SphereGeometry(BOUTON_R, 14, 10), new THREE.Matrix4().makeTranslation(e.x, e.y, e.z));
    boutons.push({ pos: e, dir: d });
  });

  /* spines: a fine fuzz on the thinner branches */
  const spineSegs: Seg[] = [];
  {
    const sr = rng(5), neck = new THREE.CylinderGeometry(.0028, .0035, 1, 4); neck.translate(0, .5, 0);
    const head = new THREE.SphereGeometry(.0085, 6, 5);
    const nm: THREE.Matrix4[] = [], hm: THREE.Matrix4[] = [], up = new V3(0, 1, 0), Tn = new V3(), C = new V3(), n = new V3();
    dendSegs.forEach(s => {
      const cnt = Math.floor(s.curve.getLength() * 26); let any = false;
      for (let i = 0; i < cnt; i++) {
        const t = (i + sr() * .8) / cnt, r = s.r0 * Math.pow(s.r1 / s.r0, t);
        if (r > .03 || r < .004) continue;
        any = true;
        s.curve.getPointAt(t, C); s.curve.getTangentAt(t, Tn);
        n.set(sr() - .5, sr() - .5, sr() - .5).normalize(); n.addScaledVector(Tn, -n.dot(Tn)).normalize();
        const len = .012 + sr() * .018, base = C.clone().addScaledVector(n, r * .7), q = new THREE.Quaternion().setFromUnitVectors(up, n), hs = .7 + sr() * .6;
        nm.push(new THREE.Matrix4().compose(base, q, new V3(1, len, 1)));
        hm.push(new THREE.Matrix4().compose(base.clone().addScaledVector(n, len), q, new V3(hs, hs, hs)));
      }
      if (any) spineSegs.push(s);
    });
    ([[neck, nm], [head, hm]] as const).forEach(([g, arr]) => {
      const im = new THREE.InstancedMesh(g, mat('spines'), arr.length);
      arr.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
      im.userData.part = 'spines'; body.add(im);
    });
  }

  for (const [pid, list] of Object.entries(geos) as [PartId, THREE.BufferGeometry[]][]) {
    const m = new THREE.Mesh(mergeGeometries(list), mat(pid)); m.frustumCulled = false; m.userData.part = pid;
    // inner parts draw before the shells around them, so they show through when a shell turns to glass
    if (pid === 'nucleus') m.renderOrder = -1;
    if (pid === 'soma' || pid === 'myelin') m.renderOrder = 2;
    body.add(m);
  }

  // signal paths: dendrite tips → soma centre, and axon end → each bouton
  const pathTo = (leaf: Seg) => {
    const pts: V3[] = []; let s: Seg | null = leaf;
    while (s) {
      for (let i = 10; i >= 0; i--) { const p = s.curve.getPointAt(i / 10); if (!pts.length || pts[pts.length - 1].distanceTo(p) > .02) pts.push(p); }
      s = s.parent;
    }
    return new THREE.CatmullRomCurve3(pts);
  };
  const leaves = dendSegs.filter(s => s.leaf);
  const inPaths = [0, .14, .28, .42, .57, .71, .85].map(f => pathTo(leaves[Math.floor(f * leaves.length)]));
  const outPaths = termSegs.filter(s => s.leaf).map(s => { const c = pathTo(s); c.points.reverse(); return c; });

  return { body, hill, axonCurve, nodeU, myelinU, inPaths, outPaths, boutons, dendSegs, termSegs, colSegs, spineSegs };
}
export const BOUTON_R = .038;
export type Neuron = ReturnType<typeof buildNeuron>;
