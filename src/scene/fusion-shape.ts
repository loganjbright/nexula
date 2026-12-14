/**
 * The shape of a synaptic vesicle fusing with the presynaptic membrane, as two (r, y) curves about the
 * vesicle's axis: O, the extracellular face (the cleft side of the membrane, running on into the vesicle's
 * lumen once the two are one), and I, the cytoplasmic face (the top of the membrane, running on over the
 * outside of the vesicle). Both run from the edge of the patch (r = rFar) in to the axis (r = 0).
 *
 * f runs the sequence:
 *  0 → .25  a narrow fusion pore opens and widens, the vesicle sinking into the membrane as it does
 *           (Breckenridge & Almers 1987; Chernomordik & Kozlov 2008)
 *  .25 → 1  full collapse: the vesicle flattens into the membrane, through the omega shapes seen in
 *           quick-frozen terminals (Heuser et al. 1979), until the patch is flat membrane again.
 *
 * Each curve has three sections with the same point counts on both, so O[i] and I[i] pair up across the
 * thickness for the cut face: the flat membrane, the pore neck, and the vesicle's sphere.
 */
export interface FusionShape { O: [number, number][]; I: [number, number][]; arc: number[]; coll: number }
export const SEC = [18, 14, 34];  // points in each section (flat, neck, sphere)

const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const line = (a: [number, number], b: [number, number], n: number, skipFirst = false) =>
  Array.from({ length: n }, (_, i) => { const k = (i + (skipFirst ? 1 : 0)) / (n - (skipFirst ? 0 : 1)); return [mix(a[0], b[0], k), mix(a[1], b[1], k)] as [number, number]; });
/** Resample a polyline to n points evenly spaced along it. */
function resample(p: [number, number][], n: number): [number, number][] {
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const tot = L[L.length - 1] || 1, out: [number, number][] = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const s = tot * i / (n - 1); while (j < p.length - 2 && L[j + 1] < s) j++;
    const k = (s - L[j]) / ((L[j + 1] - L[j]) || 1); out.push([mix(p[j][0], p[j + 1][0], k), mix(p[j][1], p[j + 1][1], k)]);
  }
  return out;
}
const arcPts = (cx: number, cy: number, R: number, a0: number, a1: number, n: number) =>
  Array.from({ length: n }, (_, i) => { const a = mix(a0, a1, i / (n - 1)); return [cx + R * Math.cos(a), cy + R * Math.sin(a)] as [number, number]; });

/**
 * @param T   membrane thickness;  @param tV  vesicle membrane thickness;  @param rL0  the vesicle's lumen radius
 * @param y0  the membrane's extracellular face at the axis
 */
export function fusionShape(f: number, y0: number, rFar: number, T: number, tV: number, rL0: number): FusionShape {
  const open = sm(0, .25, f), coll = sm(.25, 1, f);
  const b = .004 + .04 * open + .14 * coll;          // pore radius
  const sink = .095 * (1 - open);                    // the vesicle starts touching the membrane and sinks in as the pore opens
  const rho = .05 * (1 - coll);                      // the rim of the pore on the cleft side
  const t = mix(tV, T, coll);                        // the vesicle's membrane, merging into the plasma membrane's
  const base = y0 + rho + sink;                      // where the lumen's sphere starts
  // the lumen: a sphere cap through (b, base); its height shrinks to nothing as it flattens
  const hFull = rL0 + Math.sqrt(Math.max(0, rL0 * rL0 - b * b));
  const h = Math.max(.003, hFull * (1 - coll) ** 1.4);
  const rL = (b * b + h * h) / (2 * h), yc = base + h - rL, rO = rL + t;

  // O: flat cleft face, the rim (a quarter round), up the pore's neck, then round the inside of the lumen to the top
  const oFlat = line([rFar, y0], [b + rho, y0], SEC[0]);
  const oNeck = resample([...arcPts(b + rho, y0 + rho, rho, -Math.PI / 2, -Math.PI, 8), [b, base]], SEC[1] + 1).slice(1);
  const aB = Math.atan2(b, base - yc);               // angle from the top of the lumen's centre to the pore
  const oArc = Array.from({ length: SEC[2] }, (_, i) => { const a = mix(aB, 0, (i + 1) / SEC[2]); return [rL * Math.sin(a), yc + rL * Math.cos(a)] as [number, number]; });

  // I: flat top face, a fillet into the vesicle's outside, then over the vesicle to the top
  const ri = .04 + .06 * coll, yf = y0 + T + ri;
  const dy = yf - yc, D = rO + ri;
  let xf = Math.sqrt(Math.max(0, D * D - dy * dy));
  xf = Math.min(xf, rFar - .03);
  let tc = Math.atan2(yc - yf, -xf); if (tc > -Math.PI / 2) tc -= 2 * Math.PI;
  const iFlat = line([rFar, y0 + T], [xf, y0 + T], SEC[0]);
  const iNeck = resample(arcPts(xf, yf, ri, -Math.PI / 2, tc, 12), SEC[1] + 1).slice(1);
  const c = iNeck[iNeck.length - 1], aC = Math.atan2(c[0], c[1] - yc);
  const iArc = Array.from({ length: SEC[2] }, (_, i) => { const a = mix(aC, 0, (i + 1) / SEC[2]); return [rO * Math.sin(a), yc + rO * Math.cos(a)] as [number, number]; });

  const O = [...oFlat, ...oNeck, ...oArc], I = [...iFlat, ...iNeck, ...iArc];
  O[O.length - 1][0] = 0; I[I.length - 1][0] = 0;
  // how much each point is still "vesicle" (for its colour)
  const arc = O.map((_, i) => (i < SEC[0] + SEC[1] ? 0 : 1) * (1 - coll));
  return { O, I, arc, coll };
}
