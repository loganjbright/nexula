import * as THREE from 'three';

const V3 = THREE.Vector3;

/** Seeded PRNG (mulberry32), so the neuron's shape is the same on every load. */
export function rng(seed: number): () => number {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(a: readonly T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Cubic-bezier easing, same maths as CSS cubic-bezier(x1,y1,x2,y2). */
export function bez(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  return function (x) {
    let t = x;
    for (let i = 0; i < 10; i++) {
      const it = 1 - t, cx = 3 * x1 * t * it * it + 3 * x2 * t * t * it + t * t * t - x,
        d = 3 * x1 * it * it + 6 * (x2 - x1) * t * it + 3 * (1 - x2) * t * t;
      if (Math.abs(d) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - cx / d));
    }
    const it = 1 - t;
    return 3 * y1 * t * it * it + 3 * y2 * t * t * it + t * t * t;
  };
}

/** Long, soft ease-out used for every camera move. */
export const EASE = bez(.3, 0, .06, 1);

/** Tube whose radius tapers linearly from r0 to r1 along the curve. */
export function taperTube(curve: THREE.Curve<THREE.Vector3>, tub: number, rad: number, r0: number, r1: number): THREE.TubeGeometry {
  const g = new THREE.TubeGeometry(curve, tub, 1, rad, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const C = new V3(), v = new V3();
  for (let i = 0; i <= tub; i++) {
    curve.getPointAt(i / tub, C);
    const r = r0 + (r1 - r0) * (i / tub);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(pos, k).sub(C).multiplyScalar(r).add(C);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true; g.computeBoundingSphere();
  return g;
}

export function subCurve(c: THREE.Curve<THREE.Vector3>, a: number, b: number, n = 12): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) pts.push(c.getPointAt(a + (b - a) * i / n));
  return new THREE.CatmullRomCurve3(pts);
}

/** Lathe profile of a rod with rounded ends (length L, radius R, end radius e). */
export function roundedProfile(L: number, R: number, e: number, steps: number): THREE.Vector2[] {
  const prof: THREE.Vector2[] = [];
  for (let k = 0; k <= steps; k++) {
    const y = k / steps * L;
    let r = R;
    if (y < e) r = R * Math.sqrt(Math.max(0, 1 - Math.pow((e - y) / e, 2)));
    else if (y > L - e) r = R * Math.sqrt(Math.max(0, 1 - Math.pow((y - (L - e)) / e, 2)));
    prof.push(new THREE.Vector2(Math.max(r, .001), y));
  }
  return prof;
}

/** Capsule centred on the origin, along Y. */
export function capsule(L: number, R: number): THREE.LatheGeometry {
  const g = new THREE.LatheGeometry(roundedProfile(L, R, Math.min(R, L / 2), 20), 16);
  g.translate(0, -L / 2, 0);
  return g;
}
