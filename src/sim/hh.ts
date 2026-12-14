/**
 * The Hodgkin–Huxley model of the squid giant axon, exactly as published in
 *   Hodgkin AL, Huxley AF (1952). A quantitative description of membrane current and its
 *   application to conduction and excitation in nerve. J Physiol 117:500–544.
 *   doi:10.1113/jphysiol.1952.sp004764
 *
 * Checked line by line against the scanned paper (7 Dec 2026):
 *   - eqn (26), p. 518: I = C dV/dt + gK n⁴ (V − VK) + gNa m³h (V − VNa) + gl (V − Vl)
 *   - eqns (7), (15), (16), p. 518: dx/dt = αx (1 − x) − βx x
 *   - eqns (12), (13), (20), (21), (23), (24), p. 519: the α and β rate functions
 *   - Table 3, column 2, p. 520: the constants
 *   - p. 505: V is the displacement from the resting potential, depolarisation NEGATIVE,
 *     and current is positive when inward.
 *   - p. 519: rates are for 6.3 °C; other temperatures scale with Q10 = 3.
 *
 * The maths below uses the paper's own convention so it can be compared with the paper directly.
 * Only for display is V turned into today's convention (inside relative to outside, in mV), using
 * the customary resting value of −65 mV. That shift is a labelling choice, not part of the 1952 model.
 */

/** Table 3, column 2 (p. 520). Units: µF/cm², mV, mS/cm² (m.mho/cm² in the paper). */
export const HH = {
  C: 1.0,
  VNa: -115,
  VK: 12,
  Vl: -10.613, // "exact value chosen to make the total ionic current zero at the resting potential"
  gNa: 120,
  gK: 36,
  gl: 0.3,
  tempC: 6.3,
  Q10: 3,
} as const;

/** The resting potential used to label the graph in today's convention. */
export const REST_MV = -65;
/** Paper V (displacement, depolarisation negative) → membrane potential in mV. */
export const toMV = (V: number) => REST_MV - V;
/** Membrane potential in mV → paper V. */
export const fromMV = (mv: number) => REST_MV - mv;

// x / (exp(x/10) − 1) has a removable singularity at x = 0, where its limit is 10.
const xOverExpm1 = (x: number) => (Math.abs(x) < 1e-6 ? 10 : x / (Math.exp(x / 10) - 1));

/** The six rate functions, eqns (12), (13), (20), (21), (23), (24), in ms⁻¹ at 6.3 °C. */
export function rates(V: number) {
  return {
    an: 0.01 * xOverExpm1(V + 10),          // (12)
    bn: 0.125 * Math.exp(V / 80),           // (13)
    am: 0.1 * xOverExpm1(V + 25),           // (20)
    bm: 4 * Math.exp(V / 18),               // (21)
    ah: 0.07 * Math.exp(V / 20),            // (23)
    bh: 1 / (Math.exp((V + 30) / 10) + 1),  // (24)
  };
}

export interface HHState { V: number; m: number; h: number; n: number }

/** The resting state: V = 0 with every gate at its steady-state value, x∞ = α/(α+β). */
export function restState(): HHState {
  const r = rates(0);
  return { V: 0, m: r.am / (r.am + r.bm), h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) };
}

/** Ionic currents in the paper's sign convention (inward positive), µA/cm². */
export function currents(s: HHState) {
  const INa = HH.gNa * s.m ** 3 * s.h * (s.V - HH.VNa);
  const IK = HH.gK * s.n ** 4 * (s.V - HH.VK);
  const Il = HH.gl * (s.V - HH.Vl);
  return { INa, IK, Il };
}

/**
 * Advance one time step (forward Euler).
 * `stim` is an injected stimulus in µA/cm², positive = depolarising. In eqn (26) the injected
 * current enters as I with inward positive, and an inward current makes V more negative
 * (more depolarised), so dV/dt = (−stim − ionic)/C.
 */
export function step(s: HHState, dt: number, stim = 0) {
  const r = rates(s.V);
  const { INa, IK, Il } = currents(s);
  s.V += dt * (-stim - (INa + IK + Il)) / HH.C;
  s.m += dt * (r.am * (1 - s.m) - r.bm * s.m);
  s.h += dt * (r.ah * (1 - s.h) - r.bh * s.h);
  s.n += dt * (r.an * (1 - s.n) - r.bn * s.n);
}

export interface Pulse { t: number; dur: number; amp: number } // ms, ms, µA/cm²
export interface Trace {
  dt: number;
  t: Float32Array; mv: Float32Array;
  m: Float32Array; h: Float32Array; n: Float32Array;
  /** Na⁺ flowing in and K⁺ flowing out, µA/cm² (both ≥ 0 in normal operation). */
  naIn: Float32Array; kOut: Float32Array;
  stim: Float32Array;
}

/** Run the model from rest and record every `every`-th step. */
export function simulate(pulses: Pulse[], tEnd: number, dt = 0.01, every = 2): Trace {
  const s = restState();
  const N = Math.floor(tEnd / dt / every) + 1;
  const tr: Trace = {
    dt: dt * every,
    t: new Float32Array(N), mv: new Float32Array(N), m: new Float32Array(N), h: new Float32Array(N), n: new Float32Array(N),
    naIn: new Float32Array(N), kOut: new Float32Array(N), stim: new Float32Array(N),
  };
  const steps = Math.round(tEnd / dt);
  for (let i = 0, k = 0; i <= steps && k < N; i++) {
    const t = i * dt;
    let stim = 0; for (const p of pulses) if (t >= p.t && t < p.t + p.dur) stim += p.amp;
    if (i % every === 0) {
      const c = currents(s);
      tr.t[k] = t; tr.mv[k] = toMV(s.V); tr.m[k] = s.m; tr.h[k] = s.h; tr.n[k] = s.n;
      tr.naIn[k] = c.INa; tr.kOut[k] = -c.IK; tr.stim[k] = stim; k++;
    }
    step(s, dt, stim);
  }
  return tr;
}

/** Did a full action potential happen? (The overshoot takes the inside above 0 mV.) */
export function spiked(tr: Trace, from = 0, to = Infinity) {
  for (let i = 0; i < tr.t.length; i++) if (tr.t[i] >= from && tr.t[i] <= to && tr.mv[i] > 0) return true;
  return false;
}

/** Number of action potentials: upward crossings of 0 mV. */
export function spikeCount(tr: Trace) {
  let c = 0; for (let i = 1; i < tr.t.length; i++) if (tr.mv[i - 1] <= 0 && tr.mv[i] > 0) c++;
  return c;
}

export interface Phases { upstroke: number; peak: number; peakMV: number; backToRest: number; trough: number; troughMV: number; recovered: number }

/**
 * Find the phases of the first spike in a trace, from the model's own output:
 * upstroke (voltage first rises faster than 20 mV/ms), peak, the crossing back below rest,
 * the lowest point of the undershoot, and recovery (back within 1 mV of rest).
 */
export function phases(tr: Trace): Phases | null {
  const { t, mv } = tr, L = t.length;
  let i = 1;
  while (i < L && (mv[i] - mv[i - 1]) / tr.dt < 20) i++;
  if (i >= L) return null;
  const upstroke = t[i];
  while (i < L - 1 && mv[i + 1] >= mv[i]) i++;
  const peak = t[i], peakMV = mv[i];
  if (peakMV <= 0) return null;
  while (i < L && mv[i] > REST_MV) i++;
  const backToRest = t[Math.min(i, L - 1)];
  while (i < L - 1 && mv[i + 1] <= mv[i]) i++;
  const trough = t[i], troughMV = mv[i];
  while (i < L && Math.abs(mv[i] - REST_MV) > 1) i++;
  const recovered = t[Math.min(i, L - 1)];
  return { upstroke, peak, peakMV, backToRest, trough, troughMV, recovered };
}
