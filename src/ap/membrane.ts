/**
 * Lesson 2's close-up: the axon membrane, cut straight through and drawn in 2D with depth.
 * It's drawn in the neuron's own language: charcoal ink, soft light and a pale rim instead of
 * outlines, with colour only for what moves (the ions and the Na⁺ plug). Two looks, picked by a toggle:
 * "Ink" (everything in ink) and "Soft" (ink lipids, pastel proteins).
 *
 * What moves on screen comes from the Hodgkin–Huxley (1952) model (src/sim/hh.ts), not from keyframes:
 *  - Na⁺ channel activation gates open with m³ and the inactivation plug swings shut as h falls,
 *  - K⁺ channel gates open with n⁴,
 *  - ions cross at a rate proportional to the model's Na⁺ and K⁺ currents,
 *  - the + and − charges either side flip when the inside goes positive.
 * Gate drawings are normalised to the model's own range for a normal spike (rest → most open).
 * Channel and pump shapes are simplified sketches of their published structures
 * (Shen et al. 2019; Doyle et al. 1998; Morth et al. 2007), not structural models.
 * Every channel shows the model's average state: real channels flicker open and shut one at a
 * time (Neher & Sakmann 1976) and the model describes their average.
 */
import { simulate } from '../sim/hh';

export type PatchPart = 'membrane' | 'na' | 'k' | 'leak' | 'pump';
export interface PatchModel { m: number; h: number; n: number; naIn: number; kOut: number; mv: number }

/* ---------- the model's range, from a normal spike ---------- */
const REF = simulate([{ t: 3, dur: 1, amp: 10 }], 25);
let maxM3 = 0, maxN4 = 0, minH = 1;
for (let i = 0; i < REF.t.length; i++) { maxM3 = Math.max(maxM3, REF.m[i] ** 3); maxN4 = Math.max(maxN4, REF.n[i] ** 4); minH = Math.min(minH, REF.h[i]); }
const H_REST = REF.h[0], M3_REST = REF.m[0] ** 3, N4_REST = REF.n[0] ** 4;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
interface MS { mv: number; act: number; lid: number; kOpen: number; naIn: number; kOut: number }
function gates(md: PatchModel): MS {
  return {
    mv: md.mv,
    act: clamp((md.m ** 3 - M3_REST) / (maxM3 - M3_REST)),
    lid: clamp((H_REST - md.h) / (H_REST - minH)),
    kOpen: clamp((md.n ** 4 - N4_REST) / (maxN4 - N4_REST)),
    naIn: md.naIn, kOut: md.kOut,
  };
}

/* ---------- the two looks ---------- */
type Kind = 'na' | 'k' | 'leak' | 'pump';
interface Tone { cut: string; back: string }
interface Style {
  id: string; name: string; ink: string; lumen: string; inside: string;
  head: string; tail: string; tailW: number; headR: number;
  tone: Record<Kind, Tone>;
  na: string; k: string; ionR: number; rimLight: string; plug: string;
}
const INK: Tone = { cut: '#4a4a5a', back: '#22222c' };
export const MEMBRANE_STYLES: Style[] = [
  {
    id: 'ink', name: 'Ink', ink: '#1f1f29', lumen: '#3a3a48', inside: 'rgba(31,31,41,0.025)',
    head: '#2c2c38', tail: '#7d7990', tailW: .9, headR: 3.6,
    tone: { na: INK, k: INK, leak: INK, pump: INK },
    na: '#ff7a2e', k: '#1fc8d0', ionR: 4.2, rimLight: 'rgba(150,150,190,.45)', plug: '#ff3d8b',
  },
  {
    id: 'inksoft', name: 'Soft', ink: '#1f1f29', lumen: '#ffffff', inside: 'rgba(31,31,41,0.025)',
    head: '#2c2c38', tail: '#7d7990', tailW: .9, headR: 3.6,
    tone: {
      na: { cut: '#f2d3c8', back: '#cf9886' }, k: { cut: '#d2e7ea', back: '#8ebcc2' },
      leak: { cut: '#e3e3ea', back: '#aeb0c0' }, pump: { cut: '#e0d8f0', back: '#a99bcb' },
    },
    na: '#ff7a2e', k: '#1fc8d0', ionR: 4.2, rimLight: 'rgba(255,255,255,.55)', plug: '#ff3d8b',
  },
];

const LAYOUT: { kind: Kind; f: number; label: string }[] = [
  { kind: 'na', f: .15, label: 'Na⁺ channel' }, { kind: 'k', f: .385, label: 'K⁺ channel' },
  { kind: 'pump', f: .63, label: 'Na⁺/K⁺ pump' }, { kind: 'leak', f: .87, label: 'Leak channel' },
];
const PUMP_PERIOD = 4.2;
const easeIO = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mono = (px: number) => `500 ${px.toFixed(1)}px "JetBrains Mono", monospace`;

/** Lighten (k > 0) towards white or darken (k < 0) towards black. */
function shade(c: string, k: number) {
  if (c[0] !== '#') return c;
  const n = parseInt(c.slice(1, 7), 16), f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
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
/** Where the membrane may draw: the screen minus the panel and the top bar. */
export interface MembraneArea { w: number; h: number; right: number; top: number; bottom: number }

const STYLE_KEY = 'nexula.membraneStyle';
/** The axon's diameter in zoomed-in units (× u): how much bigger the axon is than the drawn membrane's scale. */
export const AX_U = 1900;

export function buildMembrane(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  const st = {
    S: MEMBRANE_STYLES.find(s => s.id === localStorage.getItem(STYLE_KEY)) ?? MEMBRANE_STYLES[0],
    w: 0, h: 0, u: 1, yc: 0, T: 58, top: 0, bottom: 0,
    ions: [] as Ion[], movers: [] as Mover[], flux: { na: 0, k: 0, leak: 0 }, pumpT: 0,
    alpha: 0, pumpOn: false,
    /** The dive in from the 3D neuron: scale (1 = fully zoomed), where the membrane point sits on screen, how far it has blended to its final place, and the crossfade. */
    v: { s: 1, cx: 0, cy: 0, b: 1, fade: 1 },
    tube: { ink: '#1f1f29', rim: '#4d4d66' },
    hl: [] as PatchPart[],
    look: Object.fromEntries((['membrane', 'na', 'k', 'leak', 'pump'] as PatchPart[]).map(p => [p, { lit: 0, dim: 0 }])) as Record<PatchPart, { lit: number; dim: number }>,
  };

  function resize(a: MembraneArea) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(a.w * dpr); cv.height = Math.round(a.h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    st.w = a.w - a.right; st.h = a.h; st.top = a.top; st.bottom = a.bottom;
    // the design is a 320-wide phone; on short screens the vertical room decides
    st.u = Math.min(st.w / 320, (a.bottom - a.top) / 330);
    st.yc = a.top + (a.bottom - a.top) * .48; st.T = 58 * st.u;
    placeIons();
  }

  // resting ions: Na⁺ crowded outside, K⁺ inside (Hodgkin & Katz 1949), a few of each on the other side
  function placeIons() {
    const u = st.u, top = st.yc - st.T / 2, bot = st.yc + st.T / 2, R = st.S.ionR * u;
    const ions: Ion[] = [];
    const oLo = st.top + 4 * u, oHi = top - 62 * u, iLo = bot + 84 * u, iHi = st.bottom - 14 * u;
    const area = (st.w / u) / 320, n = Math.round(34 * area), nf = Math.round(4 * area);
    const place = (na: boolean, outside: boolean, count: number) => {
      const lo = outside ? oLo : iLo, hi = outside ? oHi : iHi; if (hi - lo < 2 * R) return;
      for (let i = 0; i < count; i++) for (let tries = 0; tries < 30; tries++) {
        const x = R + Math.random() * (st.w - 2 * R), y = lo + Math.random() * (hi - lo);
        if (ions.every(o => (o.x - x) ** 2 + (o.y - y) ** 2 > (R * 2.6) ** 2)) { ions.push({ x, y, ph: Math.random() * 100, na, d: Math.random() }); break; }
      }
    };
    place(true, true, n); place(false, false, n); place(true, false, nf); place(false, true, nf);
    st.ions = ions.sort((a, b) => b.d - a.d);   // far ones first
  }

  /**
   * World (zoomed-in) coordinates → screen. While diving in, main.ts hands over the 3D camera's own
   * numbers, so the drawn axon sits exactly on the 3D one: we zoom about the point on its top edge.
   */
  function view() {
    const v = st.v, s = v.s, AX = AX_U * st.u;
    const fx = v.cx + (st.w / 2 - v.cx) * v.b, fy = v.cy + (st.yc - v.cy) * v.b;
    return { s, AX, X: (x: number) => fx + (x - st.w / 2) * s, Y: (y: number) => fy + (y - st.yc) * s };
  }
  type View = ReturnType<typeof view>;

  /** One wall of a channel, cut in half: `side` −1 left, +1 right. */
  function wallPath(cx: number, y0: number, y1: number, side: number, wall: number, poreHalf: number, gateShift: number, filter: number) {
    const u = st.u, p = new Path2D(), inner = cx + side * poreHalf, outer = cx + side * (poreHalf + wall);
    const gTop = y0 + (y1 - y0) * .62, r = 6 * u;
    p.moveTo(inner, y0 + r * .4);
    if (filter) { p.lineTo(inner, y0 + 7 * u); p.quadraticCurveTo(inner - side * filter, y0 + 11 * u, inner, y0 + 16 * u); }   // the selectivity filter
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

  function drawIon(x: number, y: number, na: boolean, a: number, scale = 1) {
    if (a <= 0) return;
    const S = st.S, u = st.u, r = S.ionR * u * scale, col = na ? S.na : S.k;
    g.save(); g.globalAlpha *= a;
    // a lit sphere, with a soft shadow when it's near
    const sg = g.createRadialGradient(x - r * .38, y - r * .42, r * .08, x, y, r);
    sg.addColorStop(0, shade(col, .55)); sg.addColorStop(.55, col); sg.addColorStop(1, shade(col, -.22));
    if (scale > .85) { g.shadowColor = 'rgba(40,30,70,.22)'; g.shadowBlur = 4 * u; g.shadowOffsetY = 2 * u; }
    g.fillStyle = sg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.restore();
  }

  function drawProtein(kind: Kind, cx: number, yc: number, ms: MS, lit: number) {
    const S = st.S, u = st.u, tone = S.tone[kind], T = st.T, big = kind === 'pump';
    const H = T + (big ? 34 : 26) * u, y0 = yc - H / 2, y1 = yc + H / 2;
    const wall = (kind === 'leak' ? 10 : big ? 22 : 13) * u, poreHalf = (big ? 7 : kind === 'leak' ? 3.4 : 4.6) * u;
    const open = kind === 'na' ? ms.act : kind === 'k' ? ms.kOpen : kind === 'leak' ? .35 : 0;
    const gateShift = big ? 0 : (1 - open) * poreHalf;
    const filter = kind === 'k' ? 3 * u : kind === 'leak' ? 1.6 * u : 0;
    const bw = poreHalf + wall + 3 * u;
    // highlighted: a soft glow in the accent behind it
    if (lit > .01) {
      g.save(); g.globalAlpha *= lit * .55;
      const gr = g.createRadialGradient(cx, yc, 0, cx, yc, bw * 2.4);
      gr.addColorStop(0, 'rgba(255,61,139,.55)'); gr.addColorStop(1, 'rgba(255,61,139,0)');
      g.fillStyle = gr; g.fillRect(cx - bw * 2.4, yc - bw * 2.4, bw * 4.8, bw * 4.8); g.restore();
    }
    // the far half of the protein, behind the cut, and the shadow it casts
    const back = new Path2D(); back.roundRect(cx - bw, y0 + 2 * u, bw * 2, H - 4 * u, 12 * u);
    g.save(); g.shadowColor = 'rgba(40,30,70,.24)'; g.shadowBlur = 16 * u; g.shadowOffsetX = 3 * u; g.shadowOffsetY = 6 * u;
    g.fillStyle = tone.back; g.fill(back); g.restore();
    // the back half is the inside of a curved shell: lit on the left, darkest in the middle
    const bgr = g.createLinearGradient(cx - bw, 0, cx + bw, 0);
    bgr.addColorStop(0, shade(tone.back, .28)); bgr.addColorStop(.45, shade(tone.back, -.28)); bgr.addColorStop(1, shade(tone.back, -.04));
    g.fillStyle = bgr; g.fill(back);
    // through the pore you see the hollow inside of the far half
    if (!big) {
      const lg = g.createLinearGradient(cx - poreHalf, 0, cx + poreHalf, 0);
      lg.addColorStop(0, shade(tone.back, -.15)); lg.addColorStop(.6, shade(tone.back, .42)); lg.addColorStop(1, shade(tone.back, .2));
      g.fillStyle = lg; g.fillRect(cx - poreHalf - 1, y0 + 2 * u, poreHalf * 2 + 2, H - 4 * u);
    }
    // the two cut walls
    for (const side of [-1, 1]) {
      const w = wallPath(cx, y0, y1, side, wall, poreHalf, gateShift, filter);
      g.save();
      g.fillStyle = tone.cut; g.fill(w); g.clip(w);
      // light falls across the cut face from the top left; darker where it turns into the curved outside
      const cg = g.createLinearGradient(cx - bw, y0, cx + bw * .6, y1);
      cg.addColorStop(0, 'rgba(255,255,255,.3)'); cg.addColorStop(.55, 'rgba(255,255,255,0)'); cg.addColorStop(1, 'rgba(30,20,60,.12)');
      g.fillStyle = cg; g.fillRect(cx - bw, y0 - 2 * u, bw * 2, H + 4 * u);
      g.lineWidth = 5 * u; g.strokeStyle = 'rgba(30,20,60,.1)'; g.stroke(w);
      g.lineWidth = 2.4 * u; g.strokeStyle = S.rimLight; g.stroke(w);
      g.restore();
    }
    // the top of the half-protein, seen from just above: a half-ring curving away behind the cut
    {
      const pumpOut = isPumpOut();
      const ro = poreHalf + wall, ri = big ? (pumpOut ? 11 * u : 2 * u) : Math.max(1.5 * u, poreHalf), ry = ro * .32;
      const cr = new Path2D();
      cr.ellipse(cx, y0 + .5 * u, ro, ry, 0, Math.PI, 2 * Math.PI);
      cr.ellipse(cx, y0 + .5 * u, ri, ry * ri / ro, 0, 2 * Math.PI, Math.PI, true);
      cr.closePath();
      const tg = g.createLinearGradient(cx - ro, y0 - ry, cx + ro, y0);
      tg.addColorStop(0, shade(tone.cut, .35)); tg.addColorStop(1, shade(tone.back, .1));
      g.fillStyle = tg; g.fill(cr);
      g.fillStyle = shade(tone.back, -.35); g.beginPath(); g.ellipse(cx, y0 + .5 * u, ri, ry * ri / ro, 0, Math.PI, 2 * Math.PI); g.fill();
    }
    // Na⁺ channel: the inactivation gate, a tethered plug that swings under the pore as h falls
    if (kind === 'na') {
      const ax = cx - poreHalf - 5 * u, ay = y1 - 1 * u, k = ms.lid;
      const bx = (cx - poreHalf - 13 * u) + (poreHalf + 13 * u) * k, by = (y1 + 12 * u) + (-7.4 * u) * k;
      g.strokeStyle = tone.back; g.lineWidth = 1.1 * u;
      g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax - 2 * u, (ay + by) / 2 + 3 * u, bx, by); g.stroke();
      const bc = S.plug, bg2 = g.createRadialGradient(bx - 1.6 * u, by - 1.8 * u, .3 * u, bx, by, 4.4 * u);
      bg2.addColorStop(0, shade(bc, .5)); bg2.addColorStop(.6, bc); bg2.addColorStop(1, shade(bc, -.25));
      g.save(); g.shadowColor = 'rgba(40,30,70,.25)'; g.shadowBlur = 4 * u; g.shadowOffsetY = 2 * u;
      g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, 4.4 * u, 0, 7); g.fill(); g.restore();
    }
    // the pump: alternating access, open to the inside (binds 3 Na⁺) then the outside (releases them, binds 2 K⁺)
    if (big) {
      const ph = (st.pumpT % PUMP_PERIOD) / PUMP_PERIOD, openOut = isPumpOut();
      const cav = new Path2D(), cw = 7 * u;
      if (openOut) { cav.moveTo(cx - cw * 1.6, y0); cav.lineTo(cx + cw * 1.6, y0); cav.lineTo(cx + cw, yc + 6 * u); cav.lineTo(cx - cw, yc + 6 * u); }
      else { cav.moveTo(cx - cw, yc - 6 * u); cav.lineTo(cx + cw, yc - 6 * u); cav.lineTo(cx + cw * 1.6, y1); cav.lineTo(cx - cw * 1.6, y1); }
      cav.closePath(); g.save(); g.fillStyle = tone.back; g.globalAlpha *= .9; g.fill(cav); g.restore();
      const nb = ph < .5 ? 3 : 2, isNa = ph < .5;
      const appear = ph < .3 ? smooth(0, .25, ph) : ph < .5 ? 1 - smooth(.38, .5, ph) : ph < .72 ? smooth(.5, .65, ph) : 1 - smooth(.85, 1, ph);
      for (let i = 0; i < nb; i++) {
        const yy = openOut ? yc - 4 * u - i * 5 * u : yc + 4 * u + i * 5 * u, xx = cx + (i % 2 ? 3 : -3) * u;
        drawIon(xx, yy, isNa, appear, .8);
      }
    }
  }
  function isPumpOut() { const ph = (st.pumpT % PUMP_PERIOD) / PUMP_PERIOD; return ph > .3 && ph < .72; }

  function drawBilayer(V: View, yWorld: number, detail: number, gaps: [number, number][]) {
    const S = st.S, u = st.u, T = st.T, s = V.s, W = st.w;
    const top = V.Y(yWorld - T / 2), bot = V.Y(yWorld + T / 2);
    // far away: a plain band
    if (detail < 1) {
      g.save(); g.globalAlpha *= 1 - detail; g.fillStyle = S.head; g.fillRect(0, top, W, Math.max(1, bot - top));
      g.strokeStyle = S.tail; g.lineWidth = .8; g.beginPath(); g.moveTo(0, top); g.lineTo(W, top); g.moveTo(0, bot); g.lineTo(W, bot); g.stroke(); g.restore();
    }
    if (detail <= 0) return;
    const a0 = g.globalAlpha;
    g.save(); g.globalAlpha = a0 * detail;
    const sp = 8.6 * u * s, hr = S.headR * u * s, x0 = -(V.X(0) % sp) - sp;
    const headSphere = (x: number, y: number, r: number, col: string) => {
      const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      gr.addColorStop(0, shade(col, .5)); gr.addColorStop(.6, col); gr.addColorStop(1, shade(col, -.2));
      return gr;
    };
    // the membrane's top surface going back, seen from just above: rows of heads, smaller and hazier with distance
    const rows = 5, rowH = 3.7 * u * s;
    const band = g.createLinearGradient(0, top - rows * rowH - hr, 0, top + hr);
    band.addColorStop(0, 'rgba(30,20,60,0)'); band.addColorStop(1, 'rgba(30,20,60,.16)');
    g.fillStyle = band; g.fillRect(0, top - rows * rowH - hr, W, rows * rowH + 2 * hr);
    for (let k = rows; k >= 1; k--) {
      const y = top + hr - k * rowH, rr = hr * (1 - .09 * k), col = shade(S.head, -.07 * k);
      g.globalAlpha = a0 * detail * (1 - .16 * k);
      for (let x = x0 + (k % 2) * sp / 2; x < W + sp; x += sp) { g.fillStyle = headSphere(x, y, rr, col); g.beginPath(); g.ellipse(x, y, rr, rr * .82, 0, 0, 7); g.fill(); }
    }
    g.globalAlpha = a0 * detail;
    // tails of the next lipids back, faint, then a shadow deep in the oily middle
    g.save(); g.globalAlpha = a0 * detail * .3; g.strokeStyle = S.tail; g.lineWidth = S.tailW * u * s; g.beginPath();
    for (let x = x0 + sp / 2; x < W + sp; x += sp) {
      if (gaps.some(([a, b]) => x > a && x < b)) continue;
      g.moveTo(x, top + hr * 1.6); g.lineTo(x, bot - hr * 1.6);
    }
    g.stroke(); g.restore();
    const core = g.createLinearGradient(0, top, 0, bot);
    core.addColorStop(0, 'rgba(30,20,60,0)'); core.addColorStop(.5, 'rgba(30,20,60,.1)'); core.addColorStop(1, 'rgba(30,20,60,0)');
    g.fillStyle = core; g.fillRect(0, top + hr, W, bot - top - 2 * hr);
    for (const leaf of [-1, 1]) {
      const hy = leaf < 0 ? top + hr : bot - hr, ty = (top + bot) / 2 - leaf * 1.2 * u * s;
      for (let x = x0; x < W + sp; x += sp) {
        if (gaps.some(([a, b]) => x > a - hr && x < b + hr)) continue;
        // two fatty tails, then the phosphate head
        g.strokeStyle = S.tail; g.lineWidth = S.tailW * u * s; g.beginPath();
        for (const off of [-1.4, 1.4]) {
          const tx = x + off * u * s, L = ty - hy, segs = 4; g.moveTo(tx, hy - leaf * hr * .6);
          for (let i = 1; i <= segs; i++) g.lineTo(tx + (i % 2 ? .9 : -.9) * u * s * (i < segs ? 1 : 0), hy - leaf * hr * .6 + L * i / segs);
        }
        g.stroke();
        g.fillStyle = headSphere(x, hy, hr, S.head); g.beginPath(); g.arc(x, hy, hr, 0, 7); g.fill();
      }
    }
    g.restore();
  }

  function drawLabels() {
    const S = st.S, u = st.u, w = st.w, top = st.yc - st.T / 2, bot = st.yc + st.T / 2, a0 = g.globalAlpha;
    g.fillStyle = S.ink; g.textAlign = 'left'; g.font = mono(7.5 * u);
    g.globalAlpha = a0 * .7; g.fillText('OUTSIDE', 10 * u, top - 38 * u); g.fillText('INSIDE THE AXON', 10 * u, bot + 70 * u);
    g.textAlign = 'center'; g.font = mono(6.6 * u);
    for (const o of LAYOUT) {
      const L = st.look[o.kind];
      g.globalAlpha = a0 * .85 * (1 - .7 * L.dim) ; g.fillStyle = L.lit > .5 ? '#c4246a' : S.ink;
      g.fillText(o.label.toUpperCase(), o.f * w, bot + (o.kind === 'pump' ? 52 : 38) * u);
    }
    const M = st.look.membrane;
    g.globalAlpha = a0 * .6 * (1 - .7 * M.dim); g.fillStyle = M.lit > .5 ? '#c4246a' : S.ink;
    g.fillText('PHOSPHOLIPID BILAYER', .51 * w, top - 38 * u);
    g.globalAlpha = a0;
  }

  function draw(md: PatchModel, simDt: number, dt: number, time: number) {
    const S = st.S, u = st.u, w = st.w;
    g.clearRect(0, 0, cv.width, cv.height);
    if (!w || st.alpha <= 0) return;
    g.save(); g.globalAlpha = st.alpha;
    const V = view(), detail = smooth(.3, .75, V.s);
    const ms = gates(md);
    st.pumpT += dt * (st.pumpOn ? 1 : .5);
    const top = st.yc - st.T / 2, bot = st.yc + st.T / 2;
    // the cytoplasm, faintly tinted
    g.fillStyle = S.inside; g.fillRect(0, V.Y(bot), w, Math.max(0, V.Y(st.yc + V.AX - st.T / 2) - V.Y(bot)));
    // from far away the axon is a solid inked tube, like the 3D one; zooming in, it opens into the cut
    const solid = 1 - smooth(.2, .42, V.s);
    if (solid > 0) {
      const y0 = V.Y(st.yc), y1 = V.Y(st.yc + V.AX), tg = g.createLinearGradient(0, y0, 0, y1);
      tg.addColorStop(0, st.tube.rim); tg.addColorStop(.16, st.tube.ink); tg.addColorStop(.84, st.tube.ink); tg.addColorStop(1, st.tube.rim);
      g.save(); g.globalAlpha *= solid; g.fillStyle = tg; g.fillRect(0, y0, w, y1 - y0); g.restore();
    }
    // far wall of the axon (visible while zoomed out)
    if (V.s < .5) drawBilayer(V, st.yc + V.AX, 0, []);
    const gaps: [number, number][] = LAYOUT.map(o => { const x = V.X(o.f * w), hw = (o.kind === 'pump' ? 32 : o.kind === 'leak' ? 15 : 19) * u * V.s; return [x - hw, x + hw]; });
    { const M = st.look.membrane; g.save(); g.globalAlpha *= 1 - .45 * M.dim; drawBilayer(V, st.yc, detail, gaps); g.restore(); }
    if (detail > 0) {
      g.save(); g.globalAlpha *= detail;
      // the zoomed-in scene, scaled about the membrane while zooming
      g.translate(V.X(0), V.Y(0)); g.scale(V.s, V.s);
      // resting ions drift; ones further back are smaller, hazier and drift less
      for (const o of st.ions) {
        const k = 1 - .5 * o.d, x = o.x + Math.sin(time * .5 + o.ph) * 2.2 * u * k, y = o.y + Math.sin(time * .7 + o.ph * 2) * 1.6 * u * k;
        drawIon(x, y, o.na, 1 - .5 * o.d, 1 - .38 * o.d);
      }
      // charges at each face
      const flip = clamp((ms.mv + 10) / 30);
      g.font = `600 ${(9 * u).toFixed(1)}px Inter, sans-serif`; g.textAlign = 'center';
      const a1 = g.globalAlpha;
      for (let x = 14 * u; x < w; x += 26 * u) for (const outside of [true, false]) {
        const plus = outside ? flip < .5 : flip >= .5, a = .25 + .65 * Math.abs(flip - .5) * 2;
        if (outside && LAYOUT.some(o => Math.abs(o.f * w - x) < (o.kind === 'pump' ? 34 : 22) * u)) continue;
        g.globalAlpha = a1 * a; g.fillStyle = plus ? '#c8322a' : '#2a4fc8';
        g.fillText(plus ? '+' : '−', x, outside ? top - 24 * u : bot + 11 * u);
      }
      g.globalAlpha = a1;
      // proteins, dimmed when the step is about something else
      for (const o of LAYOUT) {
        const L = st.look[o.kind];
        g.save(); g.globalAlpha *= 1 - .6 * L.dim; drawProtein(o.kind, o.f * w, st.yc, ms, L.lit); g.restore();
      }
      // ions crossing: Na⁺ in through the Na⁺ channel, K⁺ out through the K⁺ and leak channels, rate ∝ the model's currents
      const FLUX = 38, chan = (kind: Kind) => LAYOUT.find(o => o.kind === kind)!.f * w;
      if (simDt > 0) { st.flux.na += Math.max(0, ms.naIn) * simDt / FLUX; st.flux.k += Math.max(0, ms.kOut) * simDt / FLUX; }
      st.flux.leak += dt * .25;
      const spawn = (kind: 'na' | 'k', x: number, inward: boolean) => {
        if (st.movers.length > 40) return;
        const a: [number, number] = [x + (Math.random() - .5) * 40 * u, inward ? top - 30 * u - Math.random() * 40 * u : bot + 30 * u + Math.random() * 40 * u];
        const b: [number, number] = [x, inward ? top - 8 * u : bot + 8 * u], c: [number, number] = [x, inward ? bot + 8 * u : top - 8 * u];
        const d: [number, number] = [x + (Math.random() - .5) * 50 * u, inward ? bot + 30 * u + Math.random() * 50 * u : top - 30 * u - Math.random() * 50 * u];
        st.movers.push({ kind, pts: [a, b, c, d], t: 0, dur: 1.6 });
      };
      while (st.flux.na >= 1) { st.flux.na--; spawn('na', chan('na'), true); }
      while (st.flux.k >= 1) { st.flux.k--; spawn('k', chan('k'), false); }
      while (st.flux.leak >= 1) { st.flux.leak--; spawn('k', chan('leak'), false); }
      for (let i = st.movers.length - 1; i >= 0; i--) {
        const m = st.movers[i]; m.t += dt / m.dur; if (m.t >= 1) { st.movers.splice(i, 1); continue; }
        const seg = Math.min(2, Math.floor(m.t * 3)), k = m.t * 3 - seg, [x0, y0] = m.pts[seg], [x1, y1] = m.pts[seg + 1];
        const e = seg === 1 ? k : easeIO(k), a = Math.min(1, m.t * 8, (1 - m.t) * 6);
        drawIon(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, m.kind === 'na', a);
      }
      drawLabels();
      g.restore();
    }
    // a little paper grain, only on what's drawn
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = st.alpha * .07;
    g.fillStyle = g.createPattern(grain(), 'repeat')!; g.fillRect(0, 0, w, st.h);
    g.restore();
  }

  return {
    canvas: cv,
    resize,
    /** The drawing's unit (px): the 3D camera needs it to land exactly on the drawn scale. */
    get unit() { return st.u; },
    /** Where the dive has got to; `fade` is how far the drawing has taken over from the 3D neuron. */
    setView(s: number, cx: number, cy: number, b: number, fade: number) { st.v = { s, cx, cy, b, fade }; },
    /** The theme's ink and rim, so the far-away tube matches the 3D axon. */
    setTube(ink: string, rim: string) { st.tube = { ink, rim }; },
    update(md: PatchModel, simDt: number, dt: number, time: number, visible: boolean) {
      st.alpha = visible ? st.v.fade : Math.max(0, st.alpha - dt / .35);
      cv.style.display = st.alpha > 0 ? 'block' : 'none';
      const a = 1 - Math.exp(-dt * 5);
      for (const p of Object.keys(st.look) as PatchPart[]) {
        const L = st.look[p], on = st.hl.includes(p), any = st.hl.length > 0;
        L.lit += ((on ? 1 : 0) - L.lit) * a; L.dim += ((any && !on ? 1 : 0) - L.dim) * a;
      }
      if (st.alpha > 0) draw(md, simDt, dt, time);
    },
    highlight(parts: PatchPart[]) { st.hl = parts.slice(); },
    setPump(on: boolean) { st.pumpOn = on; },
    clearFlux() { st.flux = { na: 0, k: 0, leak: 0 }; st.movers = []; },
    get style() { return st.S.id; },
    setStyle(id: string) {
      const s = MEMBRANE_STYLES.find(x => x.id === id); if (!s) return;
      st.S = s; try { localStorage.setItem(STYLE_KEY, id); } catch { /* private mode */ }
    },
  };
}
export type Membrane = ReturnType<typeof buildMembrane>;
