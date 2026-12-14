/** The live voltage graph: membrane potential against time, drawn from a Hodgkin–Huxley trace. */
import { REST_MV, type Trace } from '../sim/hh';

const MV_MIN = -85, MV_MAX = 55;

export interface GraphOpts {
  tEnd: number;           // ms shown across the width
  now: number;            // model time drawn up to (ms)
  ghosts?: Trace[];       // earlier runs, drawn faint (lab)
  threshold?: number;     // mV, dashed "≈ threshold" line
  accent: string;
}

export function drawGraph(cv: HTMLCanvasElement, tr: Trace | null, o: GraphOpts) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const L = 34, R = 8, T = 8, B = 18;
  const x = (t: number) => L + (t / o.tEnd) * (W - L - R);
  const y = (mv: number) => T + (1 - (mv - MV_MIN) / (MV_MAX - MV_MIN)) * (H - T - B);
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#12141c';

  // axes and reference lines
  g.font = '500 9px "JetBrains Mono", monospace'; g.textBaseline = 'middle'; g.textAlign = 'right';
  const ref = (mv: number, label: string, dash: number[], alpha: number) => {
    g.globalAlpha = alpha; g.strokeStyle = ink; g.setLineDash(dash); g.lineWidth = 1;
    g.beginPath(); g.moveTo(L, y(mv)); g.lineTo(W - R, y(mv)); g.stroke(); g.setLineDash([]);
    g.globalAlpha = .55; g.fillStyle = ink; g.fillText(label, L - 5, y(mv));
  };
  ref(40, '+40', [], .07); ref(0, '0', [], .18); ref(REST_MV, String(REST_MV), [3, 3], .35); ref(-80, '−80', [], .07);
  if (o.threshold !== undefined) {
    g.globalAlpha = .3; g.strokeStyle = ink; g.setLineDash([1, 3]);
    g.beginPath(); g.moveTo(L, y(o.threshold)); g.lineTo(W - R, y(o.threshold)); g.stroke(); g.setLineDash([]);
    g.globalAlpha = .55; g.textAlign = 'left'; g.fillStyle = ink; g.fillText('≈ threshold', L + 4, y(o.threshold) - 7); g.textAlign = 'right';
  }
  g.globalAlpha = .5; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText('mV', 2, 10);
  g.textAlign = 'right'; g.fillText(`${o.tEnd} ms`, W - R, H - 4);
  g.textAlign = 'left'; g.fillText('0', L, H - 4);
  g.globalAlpha = 1;

  const line = (t: Trace, upTo: number, color: string, width: number, alpha: number) => {
    g.strokeStyle = color; g.lineWidth = width; g.globalAlpha = alpha; g.lineJoin = 'round';
    g.beginPath(); let started = false;
    for (let i = 0; i < t.t.length && t.t[i] <= upTo; i++) {
      const px = x(t.t[i]), py = y(t.mv[i]);
      if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py);
    }
    g.stroke(); g.globalAlpha = 1;
  };
  for (const gh of o.ghosts ?? []) line(gh, o.tEnd, ink, 1.2, .18);
  if (!tr) return;
  // stimulus marks along the bottom
  g.fillStyle = o.accent; g.globalAlpha = .5;
  for (let i = 0; i < tr.t.length && tr.t[i] <= o.now; i++) if (tr.stim[i] > 0) g.fillRect(x(tr.t[i]), H - B + 2, Math.max(1, x(tr.dt) - x(0)), 3);
  g.globalAlpha = 1;
  line(tr, o.now, ink, 2, .9);
  // the dot at "now"
  const i = Math.min(tr.t.length - 1, Math.max(0, Math.round(o.now / tr.dt)));
  g.fillStyle = o.accent; g.beginPath(); g.arc(x(tr.t[i]), y(tr.mv[i]), 4, 0, Math.PI * 2); g.fill();
}
