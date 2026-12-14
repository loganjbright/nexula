/**
 * Lesson 2 · The action potential.
 * Guided steps, then a lab, over a membrane patch and a voltage graph that both run on the
 * Hodgkin–Huxley (1952) model. Claims are cited with [[source-id]] markers (see content/sources.ts);
 * the research brief is docs/research/action-potential-sources.md.
 */
import { simulate, phases, spikeCount, REST_MV, type Pulse, type Trace, type Phases } from '../sim/hh';
import { drawGraph } from './graph';
import { withCites } from '../sources-ui';
import type { Membrane, PatchPart, PatchModel } from './membrane';

export interface APHost {
  panel: HTMLElement;
  membrane: Membrane;
  caption(t: string | null): void;
  accent(): string;
  exit(): void;
}

/* ---------- playback ---------- */
const STEP_END = 40, LAB_END = 25;
const P1: Pulse = { t: 3, dur: 1, amp: 10 };     // the lesson's first stimulus: a normal push
const NORMAL = 10, STRONG = 40;                    // µA/cm²; threshold for a 1 ms pulse is about 6.9
const SPEEDS = [
  { label: 'Real speed', rate: 1000 },             // model ms per real second
  { label: '100× slower', rate: 10 },
  { label: '1000× slower', rate: 1 },
  { label: '3000× slower', rate: 1 / 3 },
];
let speedIx = Math.min(SPEEDS.length - 1, Math.max(0, +(localStorage.getItem('nexula.apSpeed') ?? 2) || 0));

const play = {
  tr: null as Trace | null, pulses: [] as Pulse[], now: 0, until: 0, tEnd: STEP_END,
  ghosts: [] as Trace[], ph: null as Phases | null, onArrive: null as null | (() => void),
};
function setPulses(pulses: Pulse[], tEnd = play.tEnd) {
  play.pulses = pulses; play.tEnd = tEnd; play.tr = simulate(pulses, tEnd);
}
function playTo(t: number, then?: () => void) { play.until = Math.min(t, play.tEnd); play.onArrive = then ?? null; }
let threshold = -59;   // set from the model in initAP

/* ---------- steps ---------- */
interface Step {
  kick: string; title: string; caption: string; body: string; hl: PatchPart[]; pump?: boolean;
  /** What happens on arriving at the step. */
  enter?: () => void;
}
const ph = () => play.ph!;
const STEPS: Step[] = [
  { kick: 'Lesson 2', title: 'The action potential', caption: 'A patch of membrane, just past the hillock', hl: [],
    body: `We’ve zoomed into a tiny patch of membrane just past the axon hillock, where spikes usually start.[[kole2008,kole2012]]
      <p>Everything that moves here, and the graph above, is worked out live from the equations Hodgkin and Huxley published in 1952, which won them a Nobel Prize.[[hh1952c,nobel1963]]</p>`,
    enter: () => { setPulses([], STEP_END); play.now = 0; playTo(0); } },
  { kick: '1 · At rest', title: 'A charged membrane', caption: '1 · At rest: the inside is negative', hl: ['leak'],
    body: `There’s far more sodium (<b class="ap-na">Na⁺</b>) outside the cell and far more potassium (<b class="ap-k">K⁺</b>) inside.[[hk1949]]
      <p>Leak channels let potassium seep out, which leaves the inside negative: about −65 mV as this model is usually drawn, and around −70 mV in many mammalian neurons.[[hk1949,gerstner2014,purves2018]]</p>`,
    enter: () => playTo(2.5) },
  { kick: '2 · The pump', title: 'Keeping the gradients', caption: '2 · The pump: 3 Na⁺ out, 2 K⁺ in', hl: ['pump'], pump: true,
    body: `The sodium–potassium pump spends energy (ATP) to push 3 Na⁺ out for every 2 K⁺ it brings in.[[skou1957,postjolly1957,hk1955]]
      <p>That keeps both gradients in place: the stored energy every spike runs on. (Its pace here is slowed right down so you can see it.)</p>` },
  { kick: '3 · A nudge', title: 'Reaching threshold', caption: '3 · Input nudges the voltage up', hl: ['na'],
    body: `Inputs from other neurons push the voltage up a little. Tap <b>Stimulate</b> to inject a small current.` },
  { kick: '4 · Rising', title: 'Sodium rushes in', caption: '4 · Na⁺ channels open, Na⁺ floods in', hl: ['na'],
    body: `Past threshold, voltage-gated sodium channels open and Na⁺ floods in. The inside swings positive, up to about +40 mV here: the overshoot.[[hk1949,hh1952a]]
      <p>Each channel that opens lets in more sodium, which opens more channels. That’s why it’s so fast.</p>`,
    enter: () => playTo(ph().peak) },
  { kick: '5 · Falling', title: 'Sodium shuts, potassium opens', caption: '5 · Na⁺ channels inactivate, K⁺ flows out', hl: ['na', 'k'],
    body: `Within about a millisecond a second gate shuts the sodium channels: they <i>inactivate</i>.[[hh1952b]]
      <p>Meanwhile the slower potassium channels have opened. K⁺ flows out and the voltage falls back.[[hh1952a]]</p>`,
    enter: () => playTo(ph().backToRest) },
  { kick: '6 · Undershoot', title: 'Below rest', caption: '6 · K⁺ channels are slow to close', hl: ['k'],
    body: `Potassium channels are slow to close, so for a moment the inside dips below rest.[[hh1952c,bean2007]]`,
    enter: () => playTo(ph().trough + .2) },
  { kick: '7 · Refractory', title: 'Try to fire again', caption: '7 · Try to fire again', hl: ['na'],
    body: `` },
  { kick: '8 · Back to rest', title: 'Ready for the next one', caption: '8 · Back to rest', hl: [],
    body: `Only a tiny fraction of the ions actually crossed, so one spike barely changes the concentrations. The pump keeps them topped up over time.[[hille2001,hk1955]]
      <p>Along a myelinated axon this whole event repeats at each node, hop by hop, at up to about 120 m/s.[[huxley1949,hursh1939]]</p>`,
    enter: () => playTo(STEP_END) },
];

let H: APHost;
const st = { step: 0, lab: false, stimmed: false, refr: 0, labAmp: NORMAL, labGap: 0, labNote: '' };
export const ap = { active: false };

export function initAP(host: APHost) {
  H = host;
  // the model's threshold for a 1 ms pulse: the highest voltage a just-subthreshold pulse reaches
  let lo = 0, hi = 30;
  for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (spikeCount(simulate([{ t: 1, dur: 1, amp: mid }], 15)) > 0) hi = mid; else lo = mid; }
  const sub = simulate([{ t: 1, dur: 1, amp: lo }], 15); let mx = -99; for (const v of sub.mv) mx = Math.max(mx, v);
  threshold = Math.round(mx);
  play.ph = phases(simulate([P1], STEP_END));
}

export function enterAP() {
  ap.active = true; st.step = 0; st.lab = false; st.stimmed = false; st.refr = 0; play.ghosts = [];
  H.membrane.clearFlux(); goStep(0);
}
export function exitAP() { if (!ap.active) return; ap.active = false; H.caption(null); H.membrane.setPump(false); H.membrane.highlight([]); }

function goStep(i: number) {
  st.step = i; st.lab = false; const s = STEPS[i];
  H.membrane.highlight(s.hl); H.membrane.setPump(!!s.pump); H.caption(s.caption);
  if (i === 3) { st.stimmed = false; if (play.pulses.length) setPulses([], STEP_END); playTo(2.5); }
  if (i === 7) { st.refr = 0; }
  s.enter?.();
  if (play.until < play.now) play.now = play.until;   // stepping back rewinds the graph
  renderAP();
}

function goLab() {
  st.lab = true; st.labNote = ''; play.ghosts = []; H.membrane.highlight([]); H.membrane.setPump(false); H.membrane.clearFlux();
  H.caption('The lab: try it yourself');
  setPulses([], LAB_END); play.now = 0; playTo(0); renderAP();
}
function labFire() {
  if (play.tr && play.pulses.length) { play.ghosts.unshift(play.tr); play.ghosts.length = Math.min(play.ghosts.length, 3); }
  const pulses: Pulse[] = [{ t: 2, dur: 1, amp: st.labAmp }];
  if (st.labGap) pulses.push({ t: 2 + st.labGap, dur: 1, amp: st.labAmp });
  setPulses(pulses, LAB_END); play.now = 0;
  const n = spikeCount(play.tr!);
  st.labNote = n === 0 ? 'No spike. The push never reached threshold, so the voltage just sagged back: all or none.'
    : !st.labGap ? 'A spike, and the same size whatever the push, as long as it passes threshold.'
    : n === 2 ? `Two spikes: after ${st.labGap} ms the membrane had recovered enough.`
    : `One spike. The second push came ${st.labGap} ms later, while the membrane was still refractory.`;
  playTo(LAB_END, () => renderAP()); renderAP();
}

/* ---------- panel ---------- */
const bar = () => `<div class="ap-graph"><canvas id="apGraph"></canvas></div>
  <div class="ap-read" id="apRead">&nbsp;</div>`;
const speedSel = () => `<label class="speed ap-speed" title="Playback speed"><select id="apSpeed" aria-label="Playback speed">${SPEEDS.map((o, i) => `<option value="${i}" ${i === speedIx ? 'selected' : ''}>${o.label}</option>`).join('')}</select></label>`;
const foot = () => `<p class="ap-foot">${withCites('Model: Hodgkin &amp; Huxley’s 1952 equations for the squid giant axon at 6.3 °C. Mammalian spikes are faster (about a millisecond) and rest nearer −70 mV.[[hh1952c,bean2007]]')}</p>
  <button class="src-foot" data-sources>All sources</button>`;

export function renderAP() {
  const p = H.panel;
  if (st.lab) {
    p.innerHTML = `${bar()}
      <div class="kicker">Lab</div><h2>Try it yourself</h2>
      <div class="label">Push strength</div>
      <div class="seg">${([['Weak', 5], ['Normal', NORMAL], ['Strong', STRONG]] as const).map(([l, a]) => `<button data-ap-amp="${a}" class="${st.labAmp === a ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="label">Second push</div>
      <div class="seg">${[0, 3, 8, 15].map(g => `<button data-ap-gap="${g}" class="${st.labGap === g ? 'on' : ''}">${g ? g + ' ms later' : 'None'}</button>`).join('')}</div>
      <div class="fire-row"><button class="btn primary" data-ap="labfire">Stimulate</button>${speedSel()}</div>
      ${st.labNote ? `<p class="ap-note">${st.labNote}</p>` : '<p class="hint">Earlier runs stay on the graph, faint, so you can compare.</p>'}
      <div class="row"><button class="btn ghost" data-ap="restart">Watch the steps again</button><button class="btn ghost" data-ap="exit">Back to the neuron</button></div>
      ${foot()}`;
    drawNow(); return;
  }
  const i = st.step, s = STEPS[i], last = i === STEPS.length - 1;
  let body = s.body, action = '';
  if (i === 3) {
    body = st.stimmed ? `The voltage creeps up toward threshold, around ${threshold} mV in this model (often near −55 mV in mammalian neurons). Past it, sodium channels open faster than potassium can balance them, and the spike takes off on its own.[[hh1952c,bean2007]]` : s.body;
    action = st.stimmed ? `<button class="btn primary" data-ap="next">Next</button>` : `<button class="btn primary" data-ap="stim1">Stimulate</button>`;
  } else if (i === 7) {
    const R = [
      `The sodium channels are still inactivated. Tap <b>Stimulate</b> to try to fire another spike.`,
      `Nothing. Even a push twenty times stronger fails here: no spike can start for a few milliseconds. This is the <i>absolute refractory period</i>.[[hh1952c,kandel2021]]`,
      `Still nothing from a normal push. The channels are recovering, but not all of them yet. This is the <i>relative refractory period</i>.[[hh1952c,kandel2021]]`,
      `A stronger push works. Refractoriness is also why a spike can’t turn round and run backwards: the membrane it just left is still refractory.[[kandel2021,purves2018]]`,
    ];
    body = R[st.refr];
    action = st.refr === 0 ? `<button class="btn primary" data-ap="refr1">Stimulate</button>`
      : st.refr === 1 ? `<button class="btn primary" data-ap="refr2">Wait a moment, then push again</button>`
      : st.refr === 2 ? `<button class="btn primary" data-ap="refr3">Push four times harder</button>`
      : `<button class="btn primary" data-ap="next">Next</button>`;
  } else if (last) {
    action = `<button class="btn primary" data-ap="lab">Open the lab →</button><div class="row" style="margin-top:8px"><button class="btn ghost" data-ap="restart">Watch again</button><button class="btn ghost" data-ap="exit">Back to the neuron</button></div>`;
  } else action = `<button class="btn primary" data-ap="next">${i === 0 ? 'Start' : 'Next'}</button>`;
  p.innerHTML = `${bar()}
    <div class="ap-top"><span class="kicker">${s.kick}</span><span class="ap-dots">${STEPS.map((_, j) => `<i class="${j === i ? 'on' : j < i ? 'done' : ''}"></i>`).join('')}</span></div>
    <h2>${s.title}</h2><div class="ap-body"><p>${withCites(body)}</p></div>
    <div class="fire-row">${action.startsWith('<button class="btn primary"') && !last ? action + speedSel() : action}</div>
    ${i > 0 ? `<div class="row ap-nav"><button class="btn ghost" data-ap="back">← Back</button><button class="btn ghost" data-ap="exit">Leave lesson</button></div>` : `<div class="row ap-nav"><button class="btn ghost" data-ap="exit">← Back to the neuron</button></div>`}
    ${foot()}`;
  p.scrollTop = 0; drawNow();
}

export function apClick(b: HTMLElement): boolean {
  const d = b.dataset;
  if (d.apAmp) { st.labAmp = +d.apAmp; renderAP(); return true; }
  if (d.apGap !== undefined) { st.labGap = +d.apGap; renderAP(); return true; }
  if (!d.ap) return false;
  // finish whatever is still playing first, so every step starts from where the last one ends
  if (play.now < play.until) { play.now = play.until; const f = play.onArrive; play.onArrive = null; f?.(); }
  switch (d.ap) {
    case 'next': goStep(Math.min(STEPS.length - 1, st.step + 1)); break;
    case 'back': goStep(Math.max(0, st.step - 1)); break;
    case 'stim1':
      st.stimmed = true; setPulses([P1], STEP_END); play.ph = phases(play.tr!);
      playTo(play.ph!.upstroke); renderAP(); break;
    // fixed times, the same ones the tests in sim/hh.test.ts check
    case 'refr1': st.refr = 1; refr([{ t: T_ABS(), dur: 1, amp: NORMAL }], T_ABS() + 3); break;
    case 'refr2': st.refr = 2; refr([{ t: T_ABS(), dur: 1, amp: NORMAL }, { t: 13, dur: 1, amp: NORMAL }], 16); break;
    case 'refr3': st.refr = 3; refr([{ t: T_ABS(), dur: 1, amp: NORMAL }, { t: 13, dur: 1, amp: NORMAL }, { t: 16.1, dur: 1, amp: STRONG }], 21); break;
    case 'lab': goLab(); break;
    case 'labfire': labFire(); break;
    case 'restart': enterAP(); break;
    case 'exit': H.exit(); break;
  }
  return true;
}
const T_ABS = () => phases(simulate([P1], STEP_END))!.trough + .3;
function refr(extra: Pulse[], until: number) { setPulses([P1, ...extra], STEP_END); playTo(until, renderAP); renderAP(); }

export function apChange(el: HTMLElement): boolean {
  if (el instanceof HTMLSelectElement && el.id === 'apSpeed') { speedIx = +el.value; localStorage.setItem('nexula.apSpeed', String(speedIx)); return true; }
  return false;
}

/* ---------- per frame ---------- */
const model: PatchModel = { m: 0, h: 1, n: 0, naIn: 0, kOut: 0, mv: REST_MV };
function sample(t: number) {
  const tr = play.tr; if (!tr) return;
  const i = Math.min(tr.t.length - 1, Math.max(0, Math.round(t / tr.dt)));
  model.m = tr.m[i]; model.h = tr.h[i]; model.n = tr.n[i]; model.naIn = tr.naIn[i]; model.kOut = tr.kOut[i]; model.mv = tr.mv[i];
}
function drawNow() {
  const cv = document.getElementById('apGraph') as HTMLCanvasElement | null; if (!cv) return;
  drawGraph(cv, play.tr, { tEnd: play.tEnd, now: play.now, ghosts: st.lab ? play.ghosts : undefined, threshold, accent: H.accent() });
  const r = document.getElementById('apRead');
  if (r) r.innerHTML = `<b>${model.mv >= 0 ? '+' : ''}${model.mv.toFixed(0)} mV</b><span class="ap-na">Na⁺ channels open ${(model.m ** 3 * model.h * 100).toFixed(0)}%</span><span class="ap-k">K⁺ open ${(model.n ** 4 * 100).toFixed(0)}%</span><span class="t">${play.now.toFixed(1)} ms</span>`;
}

/** Advance playback. Returns the model state to show and how much model time passed (ms). */
export function updateAP(dt: number): { model: PatchModel; simDt: number } {
  let simDt = 0;
  if (ap.active && play.tr && play.now < play.until) {
    simDt = Math.min(play.until - play.now, dt * SPEEDS[speedIx].rate);
    play.now += simDt;
    if (play.now >= play.until - 1e-6) { const f = play.onArrive; play.onArrive = null; f?.(); }
  }
  sample(play.now);
  if (ap.active) drawNow();
  return { model, simDt };
}
