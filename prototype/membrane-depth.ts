/**
 * Lesson 2 design round: six fixed cutaway styles for the axon membrane.
 * Every gate and every ion crossing comes from the Hodgkin–Huxley (1952) model in src/sim/hh.ts.
 * Gate drawings are normalised to the model's own range (rest → most open), so "fully open" on
 * screen means "as open as the model gets during this spike".
 */
import { simulate, phases, REST_MV } from '../src/sim/hh';
import { drawGraph } from '../src/ap/graph';

/* ---------- the model ---------- */
const TR = simulate([{ t: 3, dur: 1, amp: 10 }], 25);
const PH = phases(TR)!;
let maxM3 = 0, maxN4 = 0, minH = 1, maxNa = 0, maxK = 0;
for (let i = 0; i < TR.t.length; i++) {
  maxM3 = Math.max(maxM3, TR.m[i] ** 3); maxN4 = Math.max(maxN4, TR.n[i] ** 4); minH = Math.min(minH, TR.h[i]);
  maxNa = Math.max(maxNa, TR.naIn[i]); maxK = Math.max(maxK, TR.kOut[i]);
}
const H_REST = TR.h[0], M3_REST = TR.m[0] ** 3, N4_REST = TR.n[0] ** 4;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
interface MS { mv: number; act: number; lid: number; kOpen: number; naIn: number; kOut: number }
function sample(t: number): MS {
  const i = Math.min(TR.t.length - 1, Math.max(0, Math.round(t / TR.dt)));
  return {
    mv: TR.mv[i],
    act: clamp((TR.m[i] ** 3 - M3_REST) / (maxM3 - M3_REST)),
    lid: clamp((H_REST - TR.h[i]) / (H_REST - minH)),
    kOpen: clamp((TR.n[i] ** 4 - N4_REST) / (maxN4 - N4_REST)),
    naIn: TR.naIn[i], kOut: TR.kOut[i],
  };
}
const FREEZE: Record<string, number> = { rest: 1.5, rise: PH.peak - .12, peak: PH.peak - .02, fall: (PH.peak + PH.backToRest) / 2 + .3, under: PH.trough };
function phaseOf(t: number): [string, string, string] {
  if (t < 3) return ['At rest', 'At rest', 'The inside sits at −65 mV. Na⁺ is crowded outside, K⁺ inside, and the pump keeps it that way.'];
  if (t < PH.upstroke) return ['Stimulus', 'A nudge', 'A small input pushes the voltage up toward threshold.'];
  if (t < PH.peak) return ['Rising', 'Sodium rushes in', 'Na⁺ channels open and Na⁺ floods in. The inside swings positive.'];
  if (t < PH.backToRest) return ['Falling', 'Sodium shuts, potassium opens', 'A second gate plugs the Na⁺ channels. K⁺ channels open and K⁺ flows out.'];
  if (t < PH.recovered) return ['Undershoot', 'Below rest', 'K⁺ channels are slow to close, so the inside dips below rest.'];
  return ['Back to rest', 'Ready again', 'Back at −65 mV, ready for the next spike.'];
}

/* ---------- styles ---------- */
type Kind = 'na' | 'k' | 'leak' | 'pump';
interface Tone { cut: string; back: string; stroke: string }
interface Style {
  id: string; name: string; desc: string; accent: string; ink: string;
  bg(g: CanvasRenderingContext2D, w: number, h: number): void;
  outside: string; inside: string; lumen: string;          // fluid tints
  head: string; headStroke: string | null; tail: string; tailW: number; headR: number;
  tone: Record<Kind, Tone>;
  na: string; k: string; ionStroke: string | null; ionR: number; ionLabel: boolean; ionText?: string;
  labels: 'callout' | 'plate' | 'mono' | 'none';
  hatch?: boolean; halftone?: boolean; glow?: boolean; helices?: boolean; soft?: boolean; grain?: number; misreg?: boolean;
  font: string; chipFont?: string;
}
const lin = (g: CanvasRenderingContext2D, h: number, stops: [number, string][]) => { const l = g.createLinearGradient(0, 0, 0, h); for (const [o, c] of stops) l.addColorStop(o, c); return l; };

const STYLES: Style[] = [
  {
    id: 'atlas', name: 'Atlas plate', accent: '#d6342a', ink: '#3d2417',
    desc: 'Anatomical engraving. Sepia ink linework, hatched cut faces, italic plate labels. Old-textbook authority.',
    bg(g, w, h) { g.fillStyle = '#f2ede0'; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(w / 2, h * .35, 10, w / 2, h * .35, h * .8); r.addColorStop(0, 'rgba(255,250,235,.6)'); r.addColorStop(1, 'rgba(120,90,60,.12)'); g.fillStyle = r; g.fillRect(0, 0, w, h); },
    lumen: '#efe3cc', outside: 'rgba(0,0,0,0)', inside: 'rgba(61,36,23,0.03)',
    head: '#f7f1e3', headStroke: '#3d2417', tail: '#3d2417', tailW: .7, headR: 3.6,
    tone: {
      na: { cut: '#efc7ad', back: '#a8553a', stroke: '#3d2417' },
      k: { cut: '#d3dbd8', back: '#56676e', stroke: '#3d2417' },
      leak: { cut: '#e2dfc6', back: '#7f7c5c', stroke: '#3d2417' },
      pump: { cut: '#efdcae', back: '#a57a35', stroke: '#3d2417' },
    },
    na: '#c25a3c', k: '#55707c', ionStroke: '#3d2417', ionR: 4.4, ionLabel: false,
    labels: 'plate', hatch: true, grain: .09, font: 'italic 400 {s}px Fraunces, serif',
  },
  {
    id: 'cobalt', name: 'Cobalt print', accent: '#ff6a3d', ink: '#12308f',
    desc: 'Two-ink risograph: cobalt and orange on cream, halftone cut faces, a hair of misregistration. Bold and graphic.',
    bg(g, w, h) { g.fillStyle = '#efe8d6'; g.fillRect(0, 0, w, h); },
    lumen: '#f6efdc', outside: 'rgba(0,0,0,0)', inside: 'rgba(18,48,143,0.03)',
    head: '#12308f', headStroke: null, tail: '#12308f', tailW: .9, headR: 3.3,
    tone: {
      na: { cut: '#ffb08f', back: '#ff6a3d', stroke: '#ff6a3d' },
      k: { cut: '#9fb0e6', back: '#12308f', stroke: '#12308f' },
      leak: { cut: '#c9d1ee', back: '#5a6fb8', stroke: '#12308f' },
      pump: { cut: '#c4cdf0', back: '#3a52a8', stroke: '#12308f' },
    },
    na: '#ff6a3d', k: '#12308f', ionStroke: null, ionR: 4.2, ionLabel: false,
    labels: 'mono', halftone: true, misreg: true, grain: .12, font: '500 {s}px "JetBrains Mono", monospace',
  },
  {
    id: 'aura', name: 'Pastel aura', accent: '#ff3d8b', ink: '#1f1f29',
    desc: 'Soft gradient fills on the Pastel aura background, rounded proteins, no outlines. Closest to the BioRender look.',
    bg(g, w, h) {
      g.fillStyle = '#f6f3ef'; g.fillRect(0, 0, w, h);
      for (const [x, y, r, c] of [[0, 0, .9, 'rgba(255,170,120,.45)'], [1, .15, .8, 'rgba(255,120,180,.35)'], [.3, .7, .9, 'rgba(120,220,220,.30)']] as const) {
        const rg = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * h); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
      }
    },
    lumen: 'rgba(255,255,255,.7)', outside: 'rgba(255,255,255,0)', inside: 'rgba(255,255,255,0.12)',
    head: '#c8b6ea', headStroke: null, tail: '#d8cdea', tailW: 1.1, headR: 3.8,
    tone: {
      na: { cut: '#ffc7a8', back: '#ff8a6b', stroke: 'transparent' },
      k: { cut: '#c4d1ff', back: '#7d95f2', stroke: 'transparent' },
      leak: { cut: '#c4ece4', back: '#7cc9bb', stroke: 'transparent' },
      pump: { cut: '#e2d2fb', back: '#a98ae6', stroke: 'transparent' },
    },
    na: '#ff8a6b', k: '#7d95f2', ionStroke: null, ionR: 4.6, ionLabel: false,
    labels: 'none', soft: true, font: '500 {s}px Inter, sans-serif',
  },
  {
    id: 'halo', name: 'Light halo', accent: '#2f5bff', ink: '#13234f',
    desc: 'Hairline drawing on warm white, faint tints, and ions that glow as they cross: the glow carries the magic.',
    bg(g, w, h) { g.fillStyle = '#f6f3ee'; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(w / 2, h * .33, 0, w / 2, h * .33, w * .9); r.addColorStop(0, 'rgba(120,150,255,.16)'); r.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); },
    lumen: '#ffffff', outside: 'rgba(0,0,0,0)', inside: 'rgba(47,91,255,0.035)',
    head: '#ffffff', headStroke: '#13234f', tail: '#13234f', tailW: .55, headR: 3.1,
    tone: {
      na: { cut: '#fff0ea', back: '#ffd2c2', stroke: '#13234f' },
      k: { cut: '#eef2ff', back: '#c8d4ff', stroke: '#13234f' },
      leak: { cut: '#f3f5f8', back: '#d6dde8', stroke: '#13234f' },
      pump: { cut: '#f4f0ff', back: '#d9d0f5', stroke: '#13234f' },
    },
    na: '#ff6a3d', k: '#2f5bff', ionStroke: null, ionR: 3.2, ionLabel: false,
    labels: 'mono', glow: true, font: '500 {s}px "JetBrains Mono", monospace',
  },
  {
    id: 'textbook', name: 'Textbook clear', accent: '#8c6b98', ink: '#2b2533',
    desc: 'The reference-diagram approach: tinted fluids, labelled ions, callouts on every protein. Most self-explanatory.',
    bg(g, w, h) { g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, w, h); },
    lumen: '#e4eef0', outside: 'rgba(170,205,220,0.16)', inside: 'rgba(240,205,170,0.2)',
    head: '#e9a86b', headStroke: '#b8743d', tail: '#c99a6c', tailW: 1, headR: 3.9,
    tone: {
      na: { cut: '#c6aad0', back: '#8c6b98', stroke: '#5e4569' },
      k: { cut: '#f2d496', back: '#d9a94e', stroke: '#9a7430' },
      leak: { cut: '#cdd7e0', back: '#93a3b3', stroke: '#647585' },
      pump: { cut: '#c4e6df', back: '#7fbcb0', stroke: '#4f8a7f' },
    },
    na: '#b79bc4', k: '#f0d088', ionStroke: 'rgba(43,37,51,.35)', ionR: 7.2, ionLabel: true, ionText: '#2b2533',
    labels: 'callout', font: '600 {s}px Inter, sans-serif',
  },
  {
    id: 'structural', name: 'Structural', accent: '#ff6a3d', ink: '#12141c',
    desc: 'Closest to the real proteins: each half is a bundle of α-helices, with the K⁺ selectivity filter drawn in. Quiet grey, ions in colour.',
    bg(g, w, h) { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h); },
    lumen: '#faf9f6', outside: 'rgba(0,0,0,0)', inside: 'rgba(18,20,28,0.03)',
    head: '#d9d6cf', headStroke: '#8a877f', tail: '#a8a59d', tailW: .7, headR: 3.2,
    tone: {
      na: { cut: '#e6ddd6', back: '#b9aaa0', stroke: '#5f564f' },
      k: { cut: '#dde1e8', back: '#a3abb9', stroke: '#4f5665' },
      leak: { cut: '#e3e3df', back: '#b5b5ae', stroke: '#62625c' },
      pump: { cut: '#e2dfe8', back: '#aca5bb', stroke: '#5b5568' },
    },
    na: '#ff6a3d', k: '#2f5bff', ionStroke: null, ionR: 3.7, ionLabel: false,
    labels: 'mono', helices: true, font: '500 {s}px "JetBrains Mono", monospace',
  },
];

/* ---------- shared drawing ---------- */
const LAYOUT: { kind: Kind; f: number; label: string }[] = [
  { kind: 'na', f: .15, label: 'Na⁺ channel' }, { kind: 'k', f: .385, label: 'K⁺ channel' },
  { kind: 'pump', f: .63, label: 'Na⁺/K⁺ pump' }, { kind: 'leak', f: .87, label: 'Leak channel' },
];
const easeIO = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Lighten (k > 0) towards white or darken (k < 0) towards black. Non-hex colours pass through. */
function shade(c: string, k: number) {
  if (c[0] !== '#') return c;
  const n = parseInt(c.slice(1, 7), 16), f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** The app's Pastel aura background (BG_FRAG style 3 and the final pass's vignette), painted once per size. */
function auraBg(w: number, h: number) {
  const sc = 3, W = Math.ceil(w / sc), H = Math.ceil(h / sc), asp = w / h;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, d = g.createImageData(W, H);
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const OR = [1, .58, .22], PK = [1, .3, .62], TL = [.15, .75, .85], BASE = [.965, .955, .94], WH = [1, 1, 1];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const ux = (i + .5) / W, uy = 1 - (j + .5) / H;
    const qx = ux * asp - asp * .02 + .03 * Math.sin(uy * 5 + ux * 3), qy = uy - 1.03 + .03 * Math.cos(ux * 4 - uy * 2);
    const rr = Math.hypot(qx, qy);
    const aura = mix(mix(OR, PK, smooth(0, .22, rr)), TL, smooth(.2, .5, rr));
    const col = mix(BASE, mix(aura, WH, .25), Math.exp(-rr * rr * 5) * .6);
    const vig = .92 + .08 * smooth(1.1, .2, Math.hypot(ux - .5, (uy - .5) * 1.3));
    const k = (j * W + i) * 4;
    d.data[k] = col[0] * vig * 255; d.data[k + 1] = col[1] * vig * 255; d.data[k + 2] = col[2] * vig * 255; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c;
}

let grainCv: HTMLCanvasElement | null = null;
function grain() {
  if (grainCv) return grainCv;
  grainCv = document.createElement('canvas'); grainCv.width = grainCv.height = 160;
  const g = grainCv.getContext('2d')!, d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return grainCv;
}

interface Ion { x: number; y: number; ph: number; na: boolean; d: number }
interface Mover { kind: 'na' | 'k'; pts: [number, number][]; t: number; dur: number }
interface Phone {
  s: Style; cv: HTMLCanvasElement; g: CanvasRenderingContext2D; graph: HTMLCanvasElement;
  read: HTMLElement; kk: HTMLElement; h2: HTMLElement; p: HTMLElement; cap: HTMLElement;
  w: number; h: number; u: number; yc: number; T: number; bgCv: HTMLCanvasElement | null;
  ions: Ion[]; movers: Mover[]; flux: Record<'na' | 'k' | 'leak', number>; pumpT: number; zoom0: number;
}

function layoutPhone(P: Phone) {
  const r = P.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  P.w = r.width; P.h = r.height; P.cv.width = Math.round(P.w * dpr); P.cv.height = Math.round(P.h * dpr);
  P.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  P.u = P.w / 320; P.yc = P.h * .335; P.T = 58 * P.u;
  P.bgCv = auraBg(P.w, P.h);
  // ions: Na⁺ crowded outside, K⁺ inside (Hodgkin & Katz 1949); a few of each on the other side
  const u = P.u, top = P.yc - P.T / 2, bot = P.yc + P.T / 2, R = P.s.ionR * u;
  const n = P.s.ionLabel ? 20 : 34, nf = P.s.ionLabel ? 3 : 4;
  const ions: Ion[] = [];
  const place = (na: boolean, outside: boolean, count: number) => {
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const oLo = 100, oHi = top - (P.s.labels === 'callout' ? 76 : 62) * u, iLo = bot + 84 * u, iHi = P.h * .59 - 22;
        const x = R + Math.random() * (P.w - 2 * R), y = outside ? oLo + Math.random() * (oHi - oLo) : iLo + Math.random() * (iHi - iLo);
        if (ions.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 > (R * 2.6) ** 2)) { ions.push({ x, y, ph: Math.random() * 100, na, d: Math.random() }); break; }
      }
    }
  };
  place(true, true, n); place(false, false, n); place(true, false, nf); place(false, true, nf);
  P.ions = ions.sort((a, b) => b.d - a.d);   // far ones first
}

/** Visible transform: world (zoomed-in) coordinates → screen, for zoom z ∈ [0,1]. */
function view(P: Phone, z: number) {
  const e = easeIO(clamp(z)), s = Math.exp(Math.log(.07) * (1 - e));
  const AX = 1900 * P.u;                         // axon diameter in zoomed-in units
  const px = P.w / 2, py = P.yc + (AX / 2) * (1 - e);              // world point at screen centre
  const cx = P.w / 2, cy = P.yc + (P.h * .03) * (1 - e);
  return { s, AX, X: (x: number) => cx + (x - px) * s, Y: (y: number) => cy + (y - py) * s };
}

function drawFluids(P: Phone, V: ReturnType<typeof view>) {
  const { g, s: S } = P;
  const top = V.Y(P.yc - P.T / 2), bot = V.Y(P.yc + P.T / 2), far = V.Y(P.yc + V.AX);
  g.fillStyle = S.outside; g.fillRect(0, 0, P.w, top);
  g.fillStyle = S.inside; g.fillRect(0, bot, P.w, Math.max(0, V.Y(P.yc + V.AX - P.T / 2) - bot));
  g.fillStyle = S.outside; g.fillRect(0, V.Y(P.yc + V.AX + P.T / 2), P.w, P.h);
  void far;
}

function hatch(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, step: number, lw: number) {
  g.save(); g.strokeStyle = color; g.lineWidth = lw; g.globalAlpha *= .55; g.beginPath();
  for (let d = -h; d < w + h; d += step) { g.moveTo(x + d, y + h); g.lineTo(x + d + h, y); }
  g.stroke(); g.restore();
}
function halftone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, step: number, k: number) {
  g.save(); g.fillStyle = color;
  for (let yy = y; yy < y + h; yy += step) for (let xx = x + ((yy / step) % 2) * step / 2; xx < x + w; xx += step) {
    const r = step * .32 * (k + .25 * Math.sin(xx * .07 + yy * .05)); if (r > .2) { g.beginPath(); g.arc(xx, yy, r, 0, 7); g.fill(); }
  }
  g.restore();
}

/** One wall of a channel, cut in half: `side` −1 left, +1 right. Returns its path. */
function wallPath(cx: number, y0: number, y1: number, side: number, wall: number, poreHalf: number, gateShift: number, filter: number, u: number) {
  const p = new Path2D(), inner = cx + side * poreHalf, outer = cx + side * (poreHalf + wall);
  const gTop = y0 + (y1 - y0) * .62, r = 6 * u;
  p.moveTo(inner, y0 + r * .4);
  // selectivity-filter bulge near the outer mouth
  if (filter) { p.lineTo(inner, y0 + 7 * u); p.quadraticCurveTo(inner - side * filter, y0 + 11 * u, inner, y0 + 16 * u); }
  p.lineTo(inner, gTop);
  p.quadraticCurveTo(inner, y1 - 8 * u, inner - side * gateShift, y1 - 2 * u);
  p.lineTo(inner - side * gateShift, y1);
  p.lineTo(outer - side * r, y1);
  p.quadraticCurveTo(outer, y1, outer, y1 - r);
  p.lineTo(outer - side * 2.5 * u, (y0 + y1) / 2);
  p.lineTo(outer, y0 + r);
  p.quadraticCurveTo(outer, y0, outer - side * r, y0);
  p.lineTo(inner + side * 2 * u, y0);
  p.closePath();
  return p;
}

function drawProtein(P: Phone, kind: Kind, cx: number, yc: number, ms: MS, now: number, time: number) {
  const { g, s: S, u } = P, tone = S.tone[kind], T = P.T;
  const big = kind === 'pump';
  const H = T + (big ? 34 : 26) * u, y0 = yc - H / 2, y1 = yc + H / 2;
  const wall = (kind === 'leak' ? 10 : big ? 22 : 13) * u, poreHalf = (big ? 7 : kind === 'leak' ? 3.4 : 4.6) * u;
  const open = kind === 'na' ? ms.act : kind === 'k' ? ms.kOpen : kind === 'leak' ? .35 : 0;
  const gateShift = big ? 0 : (1 - open) * poreHalf;
  const filter = kind === 'k' ? 3 * u : kind === 'leak' ? 1.6 * u : 0;
  // the far half of the protein, behind the cut
  const bw = poreHalf + wall + 3 * u;
  const back = new Path2D(); back.roundRect(cx - bw, y0 + 2 * u, bw * 2, H - 4 * u, 12 * u);
  // the shadow it casts on the membrane behind
  g.save(); g.shadowColor = 'rgba(40,30,70,.24)'; g.shadowBlur = 16 * u; g.shadowOffsetX = 3 * u; g.shadowOffsetY = 6 * u;
  g.fillStyle = tone.back; g.fill(back); g.restore();
  // the back half is the inside of a curved shell: lit on the left, darkest in the middle
  const bgr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
  bgr.addColorStop(0, shade(tone.back, .28)); bgr.addColorStop(.45, shade(tone.back, -.28)); bgr.addColorStop(1, shade(tone.back, -.04));
  g.fillStyle = bgr; g.fill(back);
  if (tone.stroke !== 'transparent') { g.save(); g.globalAlpha *= .45; g.strokeStyle = tone.stroke; g.lineWidth = .8 * u; g.stroke(back); g.restore(); }
  // the water-filled pore between the two halves, shadowed along its walls
  if (!big) {
    // through the pore you see the hollow inside of the far half
    const lg = g.createLinearGradient(cx - poreHalf, 0, cx + poreHalf, 0);
    lg.addColorStop(0, shade(tone.back, -.15)); lg.addColorStop(.6, shade(tone.back, .42)); lg.addColorStop(1, shade(tone.back, .2));
    g.fillStyle = lg; g.fillRect(cx - poreHalf - 1, y0 + 2 * u, poreHalf * 2 + 2, H - 4 * u);
  }
  // walls
  const L = wallPath(cx, y0, y1, -1, wall, poreHalf, gateShift, filter, u), R = wallPath(cx, y0, y1, 1, wall, poreHalf, gateShift, filter, u);
  for (const w of [L, R]) {
    g.save();
    if (S.soft) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, tone.cut); gr.addColorStop(1, tone.back); g.fillStyle = gr; g.globalAlpha = .95; }
    else g.fillStyle = tone.cut;
    g.fill(w);
    g.clip(w);
    if (S.hatch) hatch(g, cx - 60 * u, y0, 120 * u, H, tone.stroke, 2.6 * u, .45 * u);
    if (S.halftone) halftone(g, cx - 60 * u, y0, 120 * u, H, tone.back, 3.2 * u, .55);
    if (S.soft) { const hl = g.createLinearGradient(cx - bw, 0, cx + bw, 0); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(cx - bw, y0, bw * 2, H); }
    // light falls across the cut face from the top left; a darker rim where it turns into the curved outside
    const cg = g.createLinearGradient(cx - bw, y0, cx + bw * .6, y1);
    cg.addColorStop(0, 'rgba(255,255,255,.3)'); cg.addColorStop(.55, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(30,20,60,.12)');
    g.fillStyle = cg; g.fillRect(cx - bw, y0 - 2 * u, bw * 2, H + 4 * u);
    g.lineWidth = 5 * u; g.strokeStyle = 'rgba(30,20,60,.1)'; g.stroke(w);
    if (S.helices) {
      // each half is a bundle of α-helices; draw them as banded cylinders
      const side = w === L ? -1 : 1, n = big ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const hx = cx + side * (poreHalf + wall * (i + .5) / n), hw = wall / n * .82;
        const hp = new Path2D(); hp.roundRect(hx - hw / 2, y0 + 3 * u + i * 2 * u, hw, H - 6 * u - i * 3 * u, hw / 2);
        g.fillStyle = tone.back; g.globalAlpha = .28 + i * .08; g.fill(hp); g.globalAlpha = 1;
        g.strokeStyle = tone.stroke; g.lineWidth = .5 * u; g.globalAlpha = .35;
        for (let yy = y0 + 6 * u; yy < y1 - 6 * u; yy += 3.4 * u) { g.beginPath(); g.moveTo(hx - hw / 2, yy); g.lineTo(hx + hw / 2, yy + 1.6 * u); g.stroke(); }
        g.globalAlpha = 1;
      }
    }
    g.restore();
    if (tone.stroke !== 'transparent') {
      g.strokeStyle = tone.stroke; g.lineWidth = (S.id === 'halo' ? .7 : 1.1) * u;
      if (S.misreg) { g.save(); g.translate(.9 * u, .6 * u); g.globalAlpha = .5; g.stroke(w); g.restore(); }
      g.stroke(w);
    }
  }
  // the top of the half-protein, seen from just above: a half-ring curving away behind the cut
  {
    const ro = poreHalf + wall, ri = big ? ((P.pumpT % 4.2) / 4.2 > .3 && (P.pumpT % 4.2) / 4.2 < .72 ? 11 * u : 2 * u) : Math.max(1.5 * u, poreHalf - gateShift * 0), ry = ro * .32;
    const cr = new Path2D();
    cr.ellipse(cx, y0 + .5 * u, ro, ry, 0, Math.PI, 2 * Math.PI);
    cr.ellipse(cx, y0 + .5 * u, ri, ry * ri / ro, 0, 2 * Math.PI, Math.PI, true);
    cr.closePath();
    const tg = g.createLinearGradient(cx - ro, y0 - ry, cx + ro, y0);
    tg.addColorStop(0, shade(tone.cut, .35)); tg.addColorStop(1, shade(tone.back, .1));
    g.fillStyle = tg; g.fill(cr);
    if (S.hatch) { g.save(); g.clip(cr); hatch(g, cx - ro, y0 - ry, ro * 2, ry + u, tone.stroke, 2.6 * u, .4 * u); g.restore(); }
    if (S.halftone) { g.save(); g.clip(cr); halftone(g, cx - ro, y0 - ry, ro * 2, ry + u, tone.back, 3.2 * u, .4); g.restore(); }
    // the pore's mouth, dark, going down into the protein
    g.fillStyle = shade(tone.back, -.35); g.beginPath(); g.ellipse(cx, y0 + .5 * u, ri, ry * ri / ro, 0, Math.PI, 2 * Math.PI); g.fill();
    if (tone.stroke !== 'transparent') { g.strokeStyle = tone.stroke; g.lineWidth = (S.id === 'halo' ? .7 : 1) * u; g.stroke(cr); }
  }
  // Na⁺ channel: the inactivation gate, a tethered plug that swings under the pore as h falls
  if (kind === 'na') {
    const ax = cx - poreHalf - 5 * u, ay = y1 - 1 * u, k = ms.lid;
    const bx = (cx - poreHalf - 13 * u) + (cx - (cx - poreHalf - 13 * u)) * k, by = (y1 + 12 * u) + ((y1 + 4.6 * u) - (y1 + 12 * u)) * k;
    g.strokeStyle = tone.stroke === 'transparent' ? tone.back : tone.stroke; g.lineWidth = 1.1 * u;
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax - 2 * u, (ay + by) / 2 + 3 * u, bx, by); g.stroke();
    const bc = S.soft ? tone.back : tone.cut, bg2 = g.createRadialGradient(bx - 1.6 * u, by - 1.8 * u, .3 * u, bx, by, 4.4 * u);
    bg2.addColorStop(0, shade(bc, .5)); bg2.addColorStop(.6, bc); bg2.addColorStop(1, shade(bc, -.25));
    g.save(); g.shadowColor = 'rgba(40,30,70,.25)'; g.shadowBlur = 4 * u; g.shadowOffsetY = 2 * u;
    g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, 4.4 * u, 0, 7); g.fill(); g.restore();
    if (tone.stroke !== 'transparent') g.stroke();
  }
  // the pump: alternating access, open to the inside (binds 3 Na⁺) then the outside (releases them, binds 2 K⁺)
  if (big) {
    const ph = (P.pumpT % 4.2) / 4.2, openOut = ph > .3 && ph < .72;
    const cav = new Path2D(), cw = 7 * u;
    if (openOut) { cav.moveTo(cx - cw * 1.6, y0); cav.lineTo(cx + cw * 1.6, y0); cav.lineTo(cx + cw, yc + 6 * u); cav.lineTo(cx - cw, yc + 6 * u); }
    else { cav.moveTo(cx - cw, yc - 6 * u); cav.lineTo(cx + cw, yc - 6 * u); cav.lineTo(cx + cw * 1.6, y1); cav.lineTo(cx - cw * 1.6, y1); }
    cav.closePath(); g.fillStyle = tone.back; g.globalAlpha = .9; g.fill(cav); g.globalAlpha = 1;
    // bound ions
    const nb = ph < .3 ? 3 : ph < .5 ? 3 : ph < .72 ? 2 : 2, isNa = ph < .5;
    const appear = ph < .3 ? smooth(0, .25, ph) : ph < .5 ? 1 - smooth(.38, .5, ph) : ph < .72 ? smooth(.5, .65, ph) : 1 - smooth(.85, 1, ph);
    for (let i = 0; i < nb; i++) {
      const yy = openOut ? yc - 4 * u - i * 5 * u : yc + 4 * u + i * 5 * u, xx = cx + (i % 2 ? 3 : -3) * u;
      drawIon(P, xx, yy, isNa, appear, .8);
    }
    if (S.labels === 'callout') { g.font = font(S, 7.5 * u); g.fillStyle = S.ink; g.textAlign = 'center'; g.fillText('ATP → ADP', cx, y0 - 14 * u); }
  }
  void now; void time;
}

const font = (S: Style, px: number) => S.font.replace('{s}', px.toFixed(1));

function drawIon(P: Phone, x: number, y: number, na: boolean, a: number, scale = 1) {
  if (a <= 0) return;
  const { g, s: S, u } = P, r = S.ionR * u * scale;
  g.save(); g.globalAlpha *= a;
  if (S.glow) { const gr = g.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, (na ? S.na : S.k) + '55'); gr.addColorStop(1, (na ? S.na : S.k) + '00'); g.fillStyle = gr; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
  const col = na ? S.na : S.k;
  // a lit sphere, with a soft shadow when it's near
  const sg = g.createRadialGradient(x - r * .38, y - r * .42, r * .08, x, y, r);
  sg.addColorStop(0, shade(col, .55)); sg.addColorStop(.55, col); sg.addColorStop(1, shade(col, -.22));
  g.save();
  if (scale > .85) { g.shadowColor = 'rgba(40,30,70,.22)'; g.shadowBlur = 4 * u; g.shadowOffsetY = 2 * u; }
  g.fillStyle = sg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.restore();
  g.beginPath(); g.arc(x, y, r, 0, 7);
  if (S.ionStroke) { g.strokeStyle = S.ionStroke; g.lineWidth = .8 * u; g.stroke(); }
  if (S.ionLabel) { g.fillStyle = S.ionText!; g.font = `600 ${(r * .82).toFixed(1)}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(na ? 'Na⁺' : 'K⁺', x, y + .5 * u); g.textBaseline = 'alphabetic'; }
  g.restore();
}

function drawBilayer(P: Phone, V: ReturnType<typeof view>, yWorld: number, detail: number, gaps: [number, number][]) {
  const { g, s: S, u, T } = P, s = V.s;
  const top = V.Y(yWorld - T / 2), bot = V.Y(yWorld + T / 2);
  // far-away: a plain band
  if (detail < 1) {
    g.save(); g.globalAlpha = 1 - detail; g.fillStyle = S.head; g.fillRect(0, top, P.w, Math.max(1, bot - top));
    g.strokeStyle = S.headStroke ?? S.tail; g.lineWidth = .8; g.beginPath(); g.moveTo(0, top); g.lineTo(P.w, top); g.moveTo(0, bot); g.lineTo(P.w, bot); g.stroke(); g.restore();
  }
  if (detail <= 0) return;
  g.save(); g.globalAlpha = detail;
  const sp = 8.6 * u * s, hr = S.headR * u * s, x0 = (-((V.X(0)) % sp) - sp) ;
  const headSphere = (x: number, y: number, r: number, col: string) => {
    const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    gr.addColorStop(0, shade(col, .5)); gr.addColorStop(.6, col); gr.addColorStop(1, shade(col, -.2));
    return gr;
  };
  // the membrane's top surface going back, seen from just above: rows of heads, smaller and hazier with distance
  const rows = 5, rowH = 3.7 * u * s;
  const band = g.createLinearGradient(0, top - rows * rowH - hr, 0, top + hr);
  band.addColorStop(0, 'rgba(30,20,60,0)'); band.addColorStop(1, 'rgba(30,20,60,.16)');
  g.fillStyle = band; g.fillRect(0, top - rows * rowH - hr, P.w, rows * rowH + 2 * hr);
  for (let k = rows; k >= 1; k--) {
    const y = top + hr - k * rowH, rr = hr * (1 - .09 * k), col = shade(S.head, -.07 * k);
    g.globalAlpha = detail * (1 - .16 * k);
    for (let x = x0 + (k % 2) * sp / 2; x < P.w + sp; x += sp) {
      g.fillStyle = headSphere(x, y, rr, col); g.beginPath(); g.ellipse(x, y, rr, rr * .82, 0, 0, 7); g.fill();
      if (S.headStroke) { g.strokeStyle = S.headStroke; g.lineWidth = .5 * u * s; g.stroke(); }
    }
  }
  g.globalAlpha = detail;
  // tails of the next lipids back, faint, then a shadow deep in the oily middle
  g.save(); g.globalAlpha = detail * .3; g.strokeStyle = S.tail; g.lineWidth = S.tailW * u * s;
  for (let x = x0 + sp / 2; x < P.w + sp; x += sp) {
    if (gaps.some(([a, b]) => x > a && x < b)) continue;
    g.beginPath(); g.moveTo(x, top + hr * 1.6); g.lineTo(x, bot - hr * 1.6); g.stroke();
  }
  g.restore();
  const core = g.createLinearGradient(0, top, 0, bot);
  core.addColorStop(0, 'rgba(30,20,60,0)'); core.addColorStop(.5, 'rgba(30,20,60,.1)'); core.addColorStop(1, 'rgba(30,20,60,0)');
  g.fillStyle = core; g.fillRect(0, top + hr, P.w, bot - top - 2 * hr);
  for (const leaf of [-1, 1]) {
    const hy = leaf < 0 ? top + hr : bot - hr, ty = (top + bot) / 2 - leaf * 1.2 * u * s;
    for (let x = x0; x < P.w + sp; x += sp) {
      if (gaps.some(([a, b]) => x > a - hr && x < b + hr)) continue;
      // two fatty tails
      g.strokeStyle = S.tail; g.lineWidth = S.tailW * u * s; g.beginPath();
      for (const off of [-1.4, 1.4]) {
        const tx = x + off * u * s; g.moveTo(tx, hy - leaf * hr * .6);
        const L = ty - hy, segs = 4;
        for (let i = 1; i <= segs; i++) g.lineTo(tx + (i % 2 ? .9 : -.9) * u * s * (i < segs ? 1 : 0), hy - leaf * hr * .6 + L * i / segs);
      }
      g.stroke();
      // the phosphate head
      g.fillStyle = headSphere(x, hy, hr, S.head); g.beginPath(); g.arc(x, hy, hr, 0, 7);
      g.fill();
      if (S.headStroke) { g.strokeStyle = S.headStroke; g.lineWidth = .7 * u * s; g.stroke(); }
    }
  }
  g.restore();
}

function drawPhone(P: Phone, now: number, simDt: number, dt: number, time: number) {
  const { g, s: S, u, w, h } = P;
  if (!w) return;
  const z = clamp((time - P.zoom0) / 2.8), V = view(P, z), detail = smooth(.38, .85, V.s);
  g.imageSmoothingQuality = 'high'; g.drawImage(P.bgCv!, 0, 0, w, h);
  drawFluids(P, V);
  const ms = sample(now);
  P.pumpT += dt;
  // far wall of the axon (visible while zoomed out)
  if (V.s < .5) drawBilayer(P, V, P.yc + V.AX, 0, []);
  // proteins sit in gaps in the bilayer
  const prot = LAYOUT.map(o => ({ ...o, x: V.X(o.f * w) }));
  const gaps: [number, number][] = prot.map(o => { const hw = (o.kind === 'pump' ? 32 : o.kind === 'leak' ? 15 : 19) * u * V.s; return [o.x - hw, o.x + hw]; });
  drawBilayer(P, V, P.yc, detail, gaps);
  if (V.s < .4) {
    g.save(); g.globalAlpha = 1 - smooth(.15, .4, V.s); g.fillStyle = S.ink; g.font = font(S, 10 * u); g.textAlign = 'center';
    g.fillText(S.labels === 'plate' ? 'The axon, just past the hillock' : 'AXON · JUST PAST THE HILLOCK', w / 2, V.Y(P.yc + V.AX / 2)); g.restore();
  }
  if (detail <= 0) return;
  g.save(); g.globalAlpha = detail;
  // the zoomed-in scene is drawn in screen space once zoomed (V.s ≈ 1); while zooming, scale about the membrane
  g.translate(V.X(0), V.Y(0)); g.scale(V.s, V.s);
  // resting ions, drifting
  // ions further back are smaller, hazier and drift less
  for (const o of P.ions) {
    const k = 1 - .5 * o.d, x = o.x + Math.sin(time * .5 + o.ph) * 2.2 * u * k, y = o.y + Math.sin(time * .7 + o.ph * 2) * 1.6 * u * k;
    drawIon(P, x, y, o.na, 1 - .5 * o.d, 1 - .38 * o.d);
  }
  // charges at each face
  const flip = clamp((ms.mv + 10) / 30);
  g.font = `600 ${(9 * u).toFixed(1)}px Inter, sans-serif`; g.textAlign = 'center';
  for (let x = 14 * u; x < w; x += 26 * u) for (const outside of [true, false]) {
    const plus = outside ? flip < .5 : flip >= .5, a = .25 + .65 * Math.abs(flip - .5) * 2;
    if (outside && LAYOUT.some(o => Math.abs(o.f * w - x) < (o.kind === 'pump' ? 34 : 22) * u)) continue;
    g.globalAlpha = detail * a; g.fillStyle = plus ? '#c8322a' : '#2a4fc8';
    g.fillText(plus ? '+' : '−', x, outside ? P.yc - P.T / 2 - 24 * u : P.yc + P.T / 2 + 11 * u);
  }
  g.globalAlpha = detail;
  // proteins
  for (const o of LAYOUT) drawProtein(P, o.kind, o.f * w, P.yc, ms, now, time);
  // ions crossing: Na⁺ in through the Na⁺ channel, K⁺ out through the K⁺ and leak channels, rate ∝ the model's currents
  const FLUX = 38;
  const chan = (kind: Kind) => LAYOUT.find(o => o.kind === kind)!.f * w;
  if (simDt > 0) { P.flux.na += Math.max(0, ms.naIn) * simDt / FLUX; P.flux.k += Math.max(0, ms.kOut) * simDt / FLUX; }
  P.flux.leak += dt * .25;
  const top = P.yc - P.T / 2, bot = P.yc + P.T / 2;
  const spawn = (kind: 'na' | 'k', x: number, inward: boolean) => {
    if (P.movers.length > 40) return;
    const a: [number, number] = [x + (Math.random() - .5) * 40 * u, inward ? top - 30 * u - Math.random() * 40 * u : bot + 30 * u + Math.random() * 40 * u];
    const b: [number, number] = [x, inward ? top - 8 * u : bot + 8 * u], c: [number, number] = [x, inward ? bot + 8 * u : top - 8 * u];
    const d: [number, number] = [x + (Math.random() - .5) * 50 * u, inward ? bot + 30 * u + Math.random() * 50 * u : top - 30 * u - Math.random() * 50 * u];
    P.movers.push({ kind, pts: [a, b, c, d], t: 0, dur: 1.6 });
  };
  while (P.flux.na >= 1) { P.flux.na--; spawn('na', chan('na'), true); }
  while (P.flux.k >= 1) { P.flux.k--; spawn('k', chan('k'), false); }
  while (P.flux.leak >= 1) { P.flux.leak--; spawn('k', chan('leak'), false); }
  for (let i = P.movers.length - 1; i >= 0; i--) {
    const m = P.movers[i]; m.t += dt / m.dur; if (m.t >= 1) { P.movers.splice(i, 1); continue; }
    const seg = Math.min(2, Math.floor(m.t * 3)), k = m.t * 3 - seg, [x0, y0] = m.pts[seg], [x1, y1] = m.pts[seg + 1];
    const e = seg === 1 ? k : easeIO(k);
    const a = Math.min(1, m.t * 8, (1 - m.t) * 6);
    if (S.glow) { g.save(); g.globalAlpha = detail * a * .5; const gr = g.createRadialGradient(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, 0, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, 16 * u); gr.addColorStop(0, m.kind === 'na' ? 'rgba(255,106,61,.6)' : 'rgba(47,91,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x0 + (x1 - x0) * e - 16 * u, y0 + (y1 - y0) * e - 16 * u, 32 * u, 32 * u); g.restore(); }
    drawIon(P, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, m.kind === 'na', a);
  }
  // labels
  drawLabels(P);
  g.restore();
  { g.save(); g.globalAlpha = Math.max(S.grain ?? 0, .07); g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(grain(), 'repeat')!; g.fillRect(0, 0, w, h); g.restore(); }
}

function drawLabels(P: Phone) {
  const { g, s: S, u, w } = P, top = P.yc - P.T / 2, bot = P.yc + P.T / 2;
  g.fillStyle = S.ink; g.textAlign = 'left';
  const side = (t: string, y: number) => { g.font = S.labels === 'plate' ? font(S, 10 * u) : `500 ${(7.5 * u).toFixed(1)}px "JetBrains Mono", monospace`; g.globalAlpha *= .7; g.fillText(S.labels === 'plate' ? t : t.toUpperCase(), 10 * u, y); g.globalAlpha /= .7; };
  if (S.labels !== 'callout') { side(S.labels === 'plate' ? 'Outside the cell' : 'Outside', top - 38 * u); side('Inside the axon', bot + (S.labels === 'none' ? 46 : 70) * u); }
  if (S.labels === 'none') {
    // a small legend
    g.font = `500 ${(8 * u).toFixed(1)}px Inter, sans-serif`;
    let x = w - 74 * u; const y = bot + 46 * u;
    for (const [na, t] of [[true, 'Na⁺'], [false, 'K⁺']] as const) { drawIon(P, x, y - 3 * u, na, 1, .8); g.fillStyle = S.ink; g.fillText(t, x + 7 * u, y); x += 34 * u; }
    return;
  }
  if (S.labels === 'plate' || S.labels === 'mono') {
    g.textAlign = 'center';
    LAYOUT.forEach((o, i) => {
      const x = o.f * w, y = bot + (o.kind === 'pump' ? 52 : 38) * u;
      g.font = S.labels === 'plate' ? font(S, 8.6 * u) : `500 ${(6.6 * u).toFixed(1)}px "JetBrains Mono", monospace`;
      const t = S.labels === 'plate' ? `${'abcd'[i]}. ${o.label}` : o.label.toUpperCase();
      g.globalAlpha *= .85; g.fillText(t, x, y); g.globalAlpha /= .85;
    });
    if (S.labels === 'mono') { g.textAlign = 'center'; g.font = `500 ${(6.6 * u).toFixed(1)}px "JetBrains Mono", monospace`; g.globalAlpha *= .6; g.fillText('PHOSPHOLIPID BILAYER', .51 * w, top - 38 * u); g.globalAlpha /= .6; }
    if (S.labels === 'plate') { g.textAlign = 'center'; g.font = font(S, 8.6 * u); g.fillText('e. Phospholipid bilayer', .51 * w, top - 38 * u); }
    return;
  }
  // callouts with leader lines and white tags
  const tag = (t: string, x: number, y: number, tx: number, ty: number) => {
    g.font = `600 ${(7.8 * u).toFixed(1)}px Inter, sans-serif`;
    const tw = g.measureText(t).width + 10 * u;
    g.strokeStyle = S.ink; g.lineWidth = .8 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.92)'; const r = new Path2D(); r.roundRect(x - tw / 2, y - 7 * u, tw, 13 * u, 6.5 * u); g.fill(r);
    g.strokeStyle = 'rgba(43,37,51,.25)'; g.stroke(r);
    g.fillStyle = S.ink; g.textAlign = 'center'; g.fillText(t, x, y + 2.8 * u);
  };
  LAYOUT.forEach((o, i) => {
    const x = o.f * w, up = i === 0;
    tag(o.label, Math.min(w - 40 * u, Math.max(40 * u, x)), up ? top - 46 * u : bot + 40 * u, x, up ? top - 18 * u : bot + 14 * u);
  });
  tag('Phospholipid bilayer', .5 * w, top - 46 * u, .51 * w, top - 6 * u);
  g.font = `600 ${(8 * u).toFixed(1)}px Inter, sans-serif`; g.textAlign = 'left'; g.fillStyle = S.ink; g.globalAlpha *= .6;
  g.fillText('Extracellular fluid', 10 * u, top - 64 * u); g.fillText('Cytoplasm', 10 * u, bot + 64 * u); g.globalAlpha /= .6;
}

/* ---------- page ---------- */
const grid = document.getElementById('grid')!;
const ONLY = new URLSearchParams(location.search).get('s');
const phones: Phone[] = STYLES.filter(s => !ONLY || s.id === ONLY).map((s, i) => {
  const el = document.createElement('div'); el.className = 'opt';
  el.innerHTML = `<div class="phone"><canvas></canvas>
    <div class="top"><div><div class="brand" style="color:${s.ink}">NEXULA</div><div class="chip" style="color:${s.ink}">Lesson 2 · Action potential</div></div></div>
    <div class="cap"></div>
    <div class="sheet"><canvas class="g"></canvas><div class="read"></div><div class="kk"></div><h2></h2><p></p><button class="go">Next</button></div></div>
    <div class="meta"><div class="k">${String(i + 1).padStart(2, '0')}</div><h3>${s.name}</h3><p>${s.desc}</p></div>`;
  grid.appendChild(el);
  const cv = el.querySelector<HTMLCanvasElement>('.phone > canvas')!;
  const P: Phone = {
    s, cv, g: cv.getContext('2d')!, graph: el.querySelector<HTMLCanvasElement>('canvas.g')!,
    read: el.querySelector('.read')!, kk: el.querySelector('.kk')!, h2: el.querySelector('h2')!, p: el.querySelector('p')!, cap: el.querySelector('.cap')!,
    w: 0, h: 0, u: 1, yc: 0, T: 0, bgCv: null, ions: [], movers: [], flux: { na: 0, k: 0, leak: 0 }, pumpT: Math.random() * 4, zoom0: .6,
  };
  (el.querySelector('.go') as HTMLElement).onclick = fire;
  return P;
});
const relayout = () => phones.forEach(layoutPhone);
addEventListener('resize', relayout); relayout();
document.fonts?.ready.then(relayout);

let now = 0, rate = 1, frozen: number | null = null, hold = 0;
function fire() { frozen = null; now = 0; hold = 0; setFreeze(null); }
function setFreeze(k: string | null) { document.querySelectorAll<HTMLElement>('#freeze button').forEach(b => b.classList.toggle('on', b.dataset.f === k)); }
document.getElementById('fire')!.onclick = fire;
document.getElementById('zoom')!.onclick = () => { const t = performance.now() / 1000; phones.forEach(p => p.zoom0 = t); };
document.getElementById('freeze')!.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  frozen = FREEZE[b.dataset.f!]; now = frozen; setFreeze(b.dataset.f!);
});
document.getElementById('speed')!.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  rate = +b.dataset.s!; document.querySelectorAll<HTMLElement>('#speed button').forEach(x => x.classList.toggle('on', x === b));
});

let last = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const t = performance.now(), dt = Math.min(.05, (t - last) / 1000); last = t;
  let simDt = 0;
  if (frozen === null) {
    if (now < 25) { simDt = Math.min(25 - now, dt * rate); now += simDt; }
    else { hold += dt; if (hold > 2) { now = 0; hold = 0; } }
  }
  const [kk, h2, p] = phaseOf(now), ms = sample(now);
  for (const P of phones) {
    drawPhone(P, now, frozen !== null ? dt * .5 : simDt, dt, t / 1000);
    if (P.kk.textContent !== kk) { P.kk.textContent = kk; P.h2.textContent = h2; P.p.textContent = p; P.cap.textContent = h2; }
    P.read.innerHTML = `<b>${ms.mv >= 0 ? '+' : ''}${ms.mv.toFixed(0)} mV</b><span>${now.toFixed(1)} ms</span>`;
    drawGraph(P.graph, TR, { tEnd: 25, now, threshold: -53, accent: P.s.accent });
  }
}
// start the first frames already zoomed out, then zoom in
phones.forEach(p => p.zoom0 = performance.now() / 1000 + .4);
loop();
void REST_MV;
(window as any).__mem = { sample, FREEZE, PH, maxM3, M3_REST, phones: () => phones };
