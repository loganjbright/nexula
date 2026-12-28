/**
 * The home screen: a headline over the live neuron, then the other ways in as you scroll.
 * (Layout 1, "The classic", from prototype/home-layouts.html.)
 *
 * The app's own canvas moves into this layer while home is showing, so the neuron scrolls with the
 * page and carries straight on into the app when you leave. main.ts does the camera and routing.
 */
import './home.css';
import { simulate } from './sim/hh';

export type Dest = 'explore' | 'cell' | 'action-potential' | 'synapse' | 'quiz' | 'recall';
const DESTS: Dest[] = ['explore', 'cell', 'action-potential', 'synapse', 'quiz', 'recall'];
/** Where a URL hash points, or null for home. */
export const destOf = (hash: string): Dest | null => DESTS.find(d => '#' + d === hash) ?? null;

/** Card pictures, one per theme: `<theme>-cell.webp` and `<theme>-synapse.webp`, captured from the app itself. */
const PICS = import.meta.glob<string>('./assets/home/*.webp', { eager: true, query: '?url', import: 'default' });

/** One spike from the same Hodgkin–Huxley model the lesson runs on. */
function trace() {
  const T = 18, tr = simulate([{ t: 3, dur: 1, amp: 10 }], T), y = (mv: number) => 92 - (mv + 80) / 125 * 84, pts: string[] = [];
  for (let i = 0; i < tr.t.length; i += 6) pts.push(`${(tr.t[i] / T * 200).toFixed(1)} ${y(tr.mv[i]).toFixed(1)}`);
  return `<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="hmTrace" gradientUnits="userSpaceOnUse" x1="20" x2="120"><stop/><stop offset=".45"/><stop offset="1"/></linearGradient></defs>
    <line x1="0" x2="200" y1="${y(-65)}" y2="${y(-65)}"/><path stroke="url(#hmTrace)" d="M${pts.join('L')}"/></svg>`;
}

export function buildHome(go: (d: Dest) => void, signIn: () => void) {
  const el = document.createElement('main');
  el.className = 'hm';
  el.innerHTML = `
    <section class="hm-hero">
      <div class="hm-nav"><span class="logo">NEXULA</span><button class="hm-txt" data-signin hidden>Sign in</button></div>
      <div class="hm-copy">
        <h1>Get inside a neuron</h1>
        <p>Spin it, tap it, fire it. Learn how your brain cells work by playing with one.</p>
        <div class="hm-cta"><button class="hm-go" data-go="explore">Start exploring</button><button class="hm-txt" data-more>See everything</button></div>
      </div>
    </section>
    <section class="hm-ways">
      <h2>Other ways in</h2>
      <button class="hm-row" data-go="action-potential"><span class="hm-pic">${trace()}</span><span class="hm-b"><b>The action potential</b><span>Zoom into the membrane and watch one spike happen, channel by channel.</span></span></button>
      <button class="hm-row" data-go="synapse"><span class="hm-pic"><img data-pic="synapse" alt="" width="1040" height="500" loading="lazy"></span><span class="hm-b"><b>The synapse</b><span>Fire one and watch the message cross the gap to the next cell.</span></span></button>
      <button class="hm-row" data-go="cell"><span class="hm-pic"><img data-pic="cell" alt="" width="1040" height="500" loading="lazy"></span><span class="hm-b"><b>Inside the cell body</b><span>The nucleus and the machinery packed around it.</span></span></button>
      <div class="hm-more">
        <button data-go="quiz"><b>Quiz</b><span>Name it or find it.</span></button>
        <button data-go="recall"><b>Recall</b><span>Test your memory.</span></button>
        <button data-sources><b>Sources</b><span>The papers behind it.</span></button>
      </div>
      <p class="hm-foot">Free, and no sign-in needed. Made by Logan Bright, <a href="https://www.instagram.com/byloganbright/" target="_blank" rel="noopener">@byloganbright</a>. <a href="/privacy.html">Privacy</a></p>
    </section>`;
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    if (b.dataset.go) go(b.dataset.go as Dest);
    else if ('signin' in b.dataset) signIn();
    else if ('more' in b.dataset) q('.hm-ways').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  });
  return {
    el,
    /** Bottom of the headline block in px from the top of the page: the neuron is framed below it. */
    copyBottom: () => q('.hm-copy').offsetTop + q('.hm-copy').offsetHeight,
    setTheme(id: string, trail: string | string[]) {
      const c = Array.isArray(trail) ? trail : [trail, trail, trail];
      el.querySelectorAll('stop').forEach((s, i) => s.setAttribute('stop-color', c[Math.min(i, c.length - 1)]));
      el.querySelectorAll<HTMLImageElement>('[data-pic]').forEach(m => { m.src = PICS[`./assets/home/${id}-${m.dataset.pic}.webp`]; });
    },
    setAccount(available: boolean, signedIn: boolean) { const b = q('[data-signin]'); b.hidden = !available; b.textContent = signedIn ? 'My progress' : 'Sign in'; },
  };
}
