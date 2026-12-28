/**
 * Home screen design round: eight layouts, phone and desktop, in the app's four themes.
 * The neuron, synapse and voltage trace are the app's own (src/scene, src/sim), not drawings of them.
 * Open one full size with ?v=1 to ?v=8.
 */
import * as THREE from 'three';
import { PARTS, type PartId } from '../src/content/parts';
import { buildNeuron } from '../src/scene/neuron';
import { buildSynapse } from '../src/scene/synapse';
import { THEMES, NEURON_VERT, NEURON_FRAG, sprite } from '../src/scene/look';
import { simulate } from '../src/sim/hh';

const qs = new URLSearchParams(location.search), solo = Number(qs.get('v')) || 0;
let theme = THEMES.find(t => t.id === qs.get('theme')) ?? THEMES.find(t => t.id === 'aura')!;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- pictures ---------- */
const viz = (view: string, extra = '') => `<canvas class="viz" data-view="${view}" ${extra} aria-hidden="true"></canvas>`;
const TR = simulate([{ t: 3, dur: 1, amp: 10 }], 18);
const D = Array.from(TR.t).map((t: number, i: number) => i % 6 ? '' : `${(t / 18 * 200).toFixed(1)} ${(92 - (TR.mv[i] + 80) / 125 * 84).toFixed(1)}`).filter(Boolean).join('L');
let gid = 0;
const trace = () => { const g = 'tg' + gid++; return `<svg class="trace" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="20" x2="120"><stop class="g0"/><stop class="g1" offset=".45"/><stop class="g2" offset="1"/></linearGradient></defs><line x1="0" x2="200" y1="81.9" y2="81.9"/><path stroke="url(#${g})" d="M${D}"/></svg>`; };
const nav = `<div class="nav"><div class="logo">NEXULA</div><a href="/">Sign in</a></div>`;
const foot = `<div class="foot">Free, and no sign-in needed. Made by Logan Bright, <a href="/">@byloganbright</a>. <a href="/">Sources</a></div>`;

/* ---------- the eight ---------- */
interface V { name: string; why: string; html: string }
const VS: V[] = [
  { name: 'The classic', why: 'Closest to whatisabrain: one big invitation, then the other ways in as you scroll.', html: `
    <div class="wrap">${nav}
      <div class="hero"><h1 class="h">Get inside a neuron</h1><p class="lead">Spin it, tap it, fire it. Learn how your brain cells work by playing with one.</p>
        <div class="cta"><a class="go" href="/">Start exploring</a><a class="txt" href="#ways">See everything</a></div><div class="art">${viz('whole', 'data-live data-loop')}</div></div>
      <div class="ways" id="ways"><h3>Other ways in</h3>
        <a class="tile row" href="/"><div class="p">${trace()}</div><div class="b"><h3>The action potential</h3><p>Zoom into the membrane and watch one spike happen, channel by channel.</p></div></a>
        <a class="tile row" href="/"><div class="p">${viz('syn')}</div><div class="b"><h3>The synapse</h3><p>Fire one and watch the message cross the gap to the next cell.</p></div></a>
        <a class="tile row" href="/"><div class="p">${viz('inside')}</div><div class="b"><h3>Inside the cell body</h3><p>The nucleus and the machinery packed around it.</p></div></a>
        <div class="more"><a class="tile" href="/"><h3>Quiz</h3><p>Name it or find it.</p></a><a class="tile" href="/"><h3>Recall</h3><p>Test your memory.</p></a><a class="tile" href="/"><h3>Sources</h3><p>The papers behind it.</p></a><div class="tile"><h3>Psychedelics</h3><p><span class="soon">Coming later</span></p></div></div>
      </div>${foot}</div>` },
  { name: 'The mosaic', why: 'Takes whatisabrain’s cards and drops the hero. On desktop everything fits on one screen.', html: `
    <div class="wrap">${nav}
      <a class="tile big" href="/"><div class="t"><h1 class="h">Meet a neuron</h1><p class="lead">Turn it around, tap any part, send a signal through.</p><div class="cta"><span class="go">Dive in</span></div></div>${viz('whole', 'data-live data-loop')}</a>
      <a class="tile sq" href="/"><div class="p">${trace()}</div><h3>The action potential</h3></a>
      <a class="tile sq" href="/"><div class="p">${viz('syn')}</div><h3>The synapse</h3></a>
      <a class="tile sq" href="/"><div class="p">${viz('inside')}</div><h3>Inside the cell body</h3></a>
      <a class="tile sq" href="/"><div class="p">${viz('term')}</div><h3>Quiz yourself</h3></a>
      <div class="tile wide"><h3>How psychedelics work</h3><span class="soon">Coming later</span></div>
    </div>` },
  { name: 'The zoom', why: 'Inspired by whatisabrain’s zoom from brain to synapse. Scrolling flies you in, and each stop is a lesson.', html: `
    <div class="wrap">${nav}
      <div class="stick">${viz('zoom', 'data-live')}<div class="rail"><i></i><i></i><i></i><i></i></div></div>
      <div class="st"><div><div class="c"><h1 class="h" style="font-size:inherit"><span style="font-size:38px">Scroll into a neuron</span></h1><p>Start with the whole cell and keep going until you reach the gap between two of them.</p><div class="cta"><a class="go" href="/">Explore freely</a></div></div></div></div>
      <div class="st"><div><div class="c"><h3>The cell body</h3><p>The nucleus and the machinery packed around it.</p><div class="cta"><a class="go" href="/">Look inside</a></div></div></div></div>
      <div class="st"><div><div class="c"><h3>The action potential</h3><p>This is where the signal starts. Watch one spike, channel by channel.</p><div class="cta"><a class="go" href="/">Start the lesson</a></div></div></div></div>
      <div class="st"><div><div class="c"><h3>The synapse</h3><p>The end of one cell and the start of the next. Fire it and see what crosses.</p><div class="cta"><a class="go" href="/">Go to the synapse</a><a class="txt" href="/">Take the quiz</a></div></div></div></div>
    </div>` },
  { name: 'The neuron is the menu', why: 'No cards at all. Each lesson is pinned to the place on the cell where it happens.', html: `
    <div class="wrap">${nav}<div class="t"><h1 class="h">Pick a spot and dive in</h1></div>${viz('pins', 'data-live')}
      <a class="pin" data-at="dend" href="/"><i></i><u></u><span>Explore the parts</span></a>
      <a class="pin" data-at="soma" href="/"><i></i><u></u><span>Inside the cell</span></a>
      <a class="pin" data-at="axon" href="/"><i></i><u></u><span>The action potential</span></a>
      <a class="pin l" data-at="term" href="/"><i></i><u></u><span>The synapse</span></a>
      <div class="dock"><a class="go" href="/">Quiz me</a><a class="go ghost" href="/">Recall</a></div></div>` },
  { name: 'Down the axon', why: 'A course path. You travel down the axon and each gap in the myelin is a lesson, so progress is obvious.', html: `
    <div class="wrap">${nav}
      <div class="top"><div class="soma">${viz('down')}</div><div class="t"><h1 class="h">Follow the signal</h1></div><div class="cta"><a class="go" href="/">Start here</a></div></div>
      <section class="stop now"><i></i><a class="tile" href="/"><h3>Anatomy of a neuron</h3><p>Nine parts to find, tap and name.</p></a></section>
      <section class="stop"><i></i><a class="tile" href="/"><h3>Inside the cell body</h3><p>The nucleus and the machinery around it.</p></a></section>
      <section class="stop"><i></i><a class="tile" href="/"><h3>The action potential</h3><p>One spike, channel by channel.</p></a></section>
      <section class="stop"><i></i><a class="tile" href="/"><h3>The synapse</h3><p>How the message gets to the next cell.</p></a></section>
      <section class="stop later"><i></i><div class="tile"><h3>How psychedelics work</h3><p><span class="soon">Coming later</span></p></div></section>
    </div>` },
  { name: 'The index', why: 'Big type does the work. Tap a title and the picture changes to match, so you preview before you commit.', html: `
    <div class="wrap">${nav}<div class="art">${viz('index', 'data-live')}</div><div class="list">${([
      ['whole', 'The whole neuron', 'Spin it, tap any part, and fire a signal through it.', 'Explore'],
      ['inside', 'Inside the cell', 'The nucleus and the machinery packed around it.', 'Look inside'],
      ['hill', 'The action potential', 'Where the signal starts. Watch one spike, channel by channel.', 'Start the lesson'],
      ['syn', 'The synapse', 'Fire one and watch the message cross the gap.', 'Go to the synapse'],
      ['term', 'Quiz yourself', 'Name the part, or find it on the neuron.', 'Start the quiz'],
    ] as const).map(([v, h, p, b], i) => `<div class="it${i ? '' : ' on'}" data-v="${v}"><button aria-expanded="${!i}">${h}</button><div><section><p>${p}</p><a class="go" href="/">${b}</a></section></div></div>`).join('')}</div></div>` },
  { name: 'Fire it', why: 'One button. People do something fun in the first two seconds, then get the choices. Try the button.', html: `
    <div class="wrap">${nav}${viz('whole', 'data-live')}
      <div class="ask"><button class="go" data-fire>Fire this neuron</button><p>Go on, it’s safe.</p></div>
      <div class="sheet"><h2 class="h">That was one signal</h2><div class="rs">
        <a class="r" href="/">How did it start? <span>The action potential</span></a><a class="r" href="/">Where did it go? <span>The synapse</span></a><a class="r" href="/">What are all the bits? <span>Explore</span></a></div>
        <button class="go ghost" data-fire style="width:100%;margin-top:6px">Fire it again</button></div></div>` },
  { name: 'Question first', why: 'Opens with a question instead of a pitch. Answering lights up the part, then leads into the app. Try it.', html: `
    <div class="wrap">${nav}<div class="t"><h1 class="h">Which part carries the signal away from the cell?</h1></div><div class="art">${viz('ask', 'data-live')}</div>
      <div class="q"><button data-a="dendrites">Dendrites</button><button data-a="axon">Axon</button><button data-a="soma">Cell body</button>
        <div class="after"><p></p><div class="cta"><a class="go" href="/">Explore the neuron</a><a class="txt" href="/">More questions</a></div></div>
        <div class="skip"><a class="txt" href="/">Skip, just let me explore</a></div></div></div>` },
];

/* ---------- page ---------- */
const app = document.getElementById('app')!;
const frame = (v: V, i: number) => `<div class="frame"><div class="screen v${i + 1}" data-i="${i}">${v.html}</div></div>`;
if (solo) {
  const n = Math.min(8, Math.max(1, solo)), to = (k: number) => `?v=${(k + 7) % 8 + 1}&theme=${theme.id}`;
  document.body.className = 'solo'; document.title = `Nexula · ${VS[n - 1].name}`;
  app.innerHTML = frame(VS[n - 1], n - 1) + `<nav class="back"><a href="${to(n - 1)}" aria-label="Previous layout">←</a><a href="?theme=${theme.id}">${n}. ${VS[n - 1].name}</a><a href="${to(n + 1)}" aria-label="Next layout">→</a></nav>`;
} else {
  app.innerHTML = `<div class="rev"><h1>Home screen, eight ways</h1><p>1 to 3 borrow from whatisabrain.com. 4 to 8 don’t. The screens scroll, and 6, 7 and 8 respond to taps.</p>
    <div class="bar"><div class="seg" id="size"><button data-s="phone" class="on">Phone</button><button data-s="desk">Desktop</button></div><div class="seg" id="theme">${THEMES.map(t => `<button data-t="${t.id}">${t.name}</button>`).join('')}</div></div>
    <div class="grid">${VS.map((v, i) => `<article class="opt"><header><h2>${i + 1}. ${v.name}</h2><a data-open="${i + 1}" href="?v=${i + 1}">Open full size</a></header><p>${v.why}</p>${frame(v, i)}</article>`).join('')}</div></div>`;
}

/* ---------- the 3D ---------- */
const RW = 2480, RH = 1760;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setScissorTest(true); renderer.setClearColor(0, 0);
const camera = new THREE.PerspectiveCamera(32, 1, .05, 200);
const mats = {} as Record<PartId, THREE.ShaderMaterial>;
for (const c of PARTS) mats[c.id] = new THREE.ShaderMaterial({
  vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG, transparent: true,
  uniforms: { uColor: { value: new THREE.Color(c.color) }, uTint: { value: new THREE.Color(c.color) }, uRim: { value: new THREE.Color() }, uRimK: { value: .5 }, uFlashCol: { value: new THREE.Color() },
    uCore: { value: .1 }, uAlpha: { value: c.id === 'soma' ? .75 : 1 }, uOp: { value: 1 }, uGlass: { value: 0 }, uLit: { value: 0 }, uDim: { value: 0 }, uFlash: { value: 0 } } });
const nScene = new THREE.Scene(), tilt = new THREE.Group(); nScene.add(tilt);
const N = buildNeuron(pid => mats[pid]); tilt.add(N.body);
const sScene = new THREE.Scene(), SYN = buildSynapse('ink'); sScene.add(SYN.root);
const heads = Array.from({ length: 7 }, () => { const s = sprite(false, .34); N.body.add(s); return s; });
const trail = Array.from({ length: 26 }, () => { const s = sprite(false, .2); N.body.add(s); return s; });

interface View { rz: number; x: number; y: number; w: number; h: number }
const view = (rz: number, x: number, y: number, w: number, h: number): View => ({ rz, x, y, w, h });
const WL = view(0, 2.8, .1, 13.6, 8), WP = view(-1.19, .1, -2.6, 8, 13);
const VIEWS: Record<string, [View, View]> = {   // [landscape, portrait]
  whole: [WL, WP], pins: [view(0, 2.8, 1.1, 14.5, 9.4), view(-1.19, .2, -1.8, 8.4, 15.6)], ask: [view(-.75, 1.6, -1.3, 10.4, 10), WP],
  inside: [view(0, .05, 0, 2.3, 1.5), view(0, .05, 0, 1.8, 1.8)], hill: [view(0, 1.1, 0, 3.4, 2), view(-1.19, .5, -1.1, 2, 3.2)],
  term: [view(0, 8.75, 0, 2.6, 2), view(0, 8.75, 0, 2.2, 2.2)], down: [view(-Math.PI / 2, 0, 1.05, 7.4, 5.1), view(-Math.PI / 2, 0, 1.05, 7.4, 5.1)],
  z1: [view(0, -1.1, 0, 5.4, 3.4), view(-1.19, 0, -.5, 2.6, 4.4)], z2: [view(0, .75, 0, 3.2, 1.7), view(-1.19, .4, -1.5, 1.2, 2.6)], z3: [view(0, 8.2, 0, 2.4, 1.3), view(-1.19, 3.25, -8.6, 1.1, 2.1)],
};
const lerpV = (a: View, b: View, k: number): View => ({ rz: a.rz + (b.rz - a.rz) * k, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w * (b.w / a.w) ** k, h: a.h * (b.h / a.h) ** k });
const dist = (w: number, h: number, asp: number) => Math.max(h, w / asp) / 2 / Math.tan(16 * Math.PI / 180);

interface Cv { el: HTMLCanvasElement; g: CanvasRenderingContext2D; live: boolean; loop: boolean; screen: HTMLElement; seen: boolean; dirty: boolean; fire: number; lit: Partial<Record<PartId, number>>; last: number }
const cvs: Cv[] = [...document.querySelectorAll<HTMLCanvasElement>('.viz')].map(el => ({ el, g: el.getContext('2d')!, live: 'live' in el.dataset && !still, loop: 'loop' in el.dataset, screen: el.closest<HTMLElement>('.screen')!, seen: false, dirty: true, fire: -1, lit: {}, last: 0 }));
const cvOf = (s: Element) => cvs.find(c => c.screen === s)!;

const v3 = new THREE.Vector3();
function signal(t: number) {
  for (const s of [...heads, ...trail]) s.material.opacity = 0;
  if (t < 0 || t > 3.6) return;
  const put = (s: THREE.Sprite, c: THREE.Curve<THREE.Vector3>, u: number, o: number) => { c.getPointAt(Math.min(1, Math.max(0, u)), v3); s.position.copy(v3); s.material.opacity = o; };
  if (t < .9) N.inPaths.slice(0, 7).forEach((p, i) => put(heads[i], p, t / .9, .95));
  else if (t < 2.7) { const u = (t - .9) / 1.8; put(heads[0], N.axonCurve, u, 1); trail.forEach((s, i) => { const k = u - (i + 1) * .011; if (k > 0) put(s, N.axonCurve, k, .8 * (1 - i / 26)); }); }
  else N.outPaths.slice(0, 7).forEach((p, i) => put(heads[i], p, (t - 2.7) / .7, Math.min(1, (3.6 - t) * 3)));
}

function draw(c: Cv, now: number) {
  const cw = c.el.clientWidth, ch = c.el.clientHeight; if (!cw || !ch) return;
  const k = Math.min(Math.min(2, devicePixelRatio || 1), RW / cw, RH / ch), w = Math.round(cw * k), h = Math.round(ch * k), asp = w / h, P = asp < 1 ? 1 : 0;
  if (c.el.width !== w || c.el.height !== h) { c.el.width = w; c.el.height = h; }
  let name = c.el.dataset.view!, V: View, syn = name === 'syn' ? 1 : 0;
  if (name === 'zoom') {
    const s = c.screen, q = Math.min(3, Math.max(0, s.scrollTop / (s.clientHeight * 1.35))), i = Math.min(2, Math.floor(q)), f = Math.min(1, Math.max(0, (q - i - .3) / .7)), e = f * f * (3 - 2 * f);
    const seq = ['whole', 'z1', 'z2', 'z3']; V = lerpV(VIEWS[seq[i]][P], VIEWS[seq[i + 1]][P], e);
    if (i === 2) syn = Math.min(1, Math.max(0, (f - .7) / .3));
    s.querySelectorAll('.rail i').forEach((d, j) => d.classList.toggle('on', j === Math.round(q)));
    // keep the subject clear of the card: left on desktop, bottom on phones
    if (P) V = { ...V, y: V.y - V.h * .13, h: V.h * 1.15 }; else V = { ...V, x: V.x - V.w * .22, w: V.w * 1.45 };
  } else { if (name === 'index') name = c.screen.querySelector<HTMLElement>('.it.on')!.dataset.v!; if (name === 'syn') { syn = 1; V = WL; } else V = VIEWS[name][P]; }
  camera.aspect = asp; renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h);
  const time = now / 1000; c.g.clearRect(0, 0, w, h);
  const blit = (a: number) => { c.g.globalAlpha = a; c.g.drawImage(renderer.domElement, 0, RH - h, w, h, 0, 0, w, h); c.g.globalAlpha = 1; };
  if (syn < 1) {
    const d = dist(V.w, V.h, asp); camera.position.set(V.x, V.y, d); camera.lookAt(V.x, V.y, 0); camera.updateProjectionMatrix();
    tilt.rotation.z = V.rz; N.body.rotation.x = name === 'down' ? 0 : c.live && !['pins', 'ask'].includes(name) ? time * .12 : 0; nScene.updateMatrixWorld(true);
    mats.soma.uniforms.uGlass.value = name === 'inside' ? 1 : 0; mats.nucleus.uniforms.uLit.value = name === 'inside' ? 1 : 0;
    const any = Object.keys(c.lit).length > 0;
    if (name !== 'inside') for (const p of PARTS) { const u = mats[p.id].uniforms; u.uLit.value = c.lit[p.id] ?? 0; u.uDim.value = any && !c.lit[p.id] ? .6 : 0; } else for (const p of PARTS) mats[p.id].uniforms.uDim.value = 0;
    signal(c.fire >= 0 ? (now - c.fire) / 1000 : c.loop && c.live ? (time % 7) - 1 : -1);
    renderer.render(nScene, camera); blit(1 - syn);
    if (name === 'pins') pins(c, cw, ch);
  }
  if (syn > 0) {
    const zoomed = c.el.dataset.view === 'zoom', big = zoomed ? (P ? 1.45 : 1.3) : 1, d = dist(3.1 * big, 3 * big, asp), ox = zoomed && !P ? -.9 : 0, oy = zoomed && P ? -.75 : -.2;
    const a = c.live ? Math.sin(time * .35) * .22 : -.18; camera.position.set(ox + Math.sin(a) * d, oy + .25, Math.cos(a) * d); camera.lookAt(ox, oy, 0); camera.updateProjectionMatrix();
    SYN.setScale(1, d); SYN.update(time, camera.position, () => ({ op: 1, lit: 0, dim: 0, flash: 0 }), 1);
    renderer.render(sScene, camera); blit(syn);
  }
}

/** Put each pin on its spot on the cell, and flip its label if it would run off the screen. */
function pins(c: Cv, w: number, h: number) {
  const at: Record<string, THREE.Vector3> = { dend: N.dendSegs.filter(s => s.leaf).map(s => s.curve.getPointAt(.2)).sort((a, b) => a.y - b.y)[0], soma: new THREE.Vector3(0, 0, .4), axon: N.axonCurve.getPointAt(.25), term: N.boutons[0].pos };
  c.screen.querySelectorAll<HTMLElement>('.pin').forEach(p => {
    v3.copy(at[p.dataset.at!]); N.body.localToWorld(v3).project(camera);
    const x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h, left = x + p.offsetWidth > w - 10 || (p.dataset.at === 'term');
    p.classList.toggle('l', left); p.style.transform = `translate(${left ? x - p.offsetWidth : x}px,${y}px) translateY(-50%)`;
  });
}

function setTheme(id: string) {
  theme = THEMES.find(t => t.id === id)!; document.documentElement.dataset.theme = theme.id;
  const ink = new THREE.Color().setRGB(...theme.ink), hex = '#' + new THREE.Color().setRGB(...theme.ink, THREE.LinearSRGBColorSpace).getHexString(THREE.LinearSRGBColorSpace);
  document.documentElement.style.setProperty('--axon', hex);
  for (const p of PARTS) { const u = mats[p.id].uniforms; (u.uColor.value as THREE.Color).set(p.color).lerp(ink, .85); (u.uRim.value as THREE.Color).setRGB(...theme.rim); }
  SYN.setTheme(theme.paper, theme.head);
  const tr = Array.isArray(theme.trail) ? theme.trail : [theme.trail, theme.trail, theme.trail];
  [...heads, ...trail].forEach((s, i) => (s.material.color as THREE.Color).set(i < 7 ? theme.head : tr[Math.min(2, Math.floor((i - 7) / 9))]));
  document.querySelectorAll('.g0').forEach(e => e.setAttribute('stop-color', tr[0])); document.querySelectorAll('.g1').forEach(e => e.setAttribute('stop-color', tr[1])); document.querySelectorAll('.g2').forEach(e => e.setAttribute('stop-color', tr[2]));
  document.querySelectorAll<HTMLElement>('#theme button').forEach(b => b.classList.toggle('on', b.dataset.t === id));
  document.querySelectorAll<HTMLAnchorElement>('[data-open]').forEach(a => { a.href = `?v=${a.dataset.open}&theme=${id}`; });
  cvs.forEach(c => { c.dirty = true; });
}
setTheme(theme.id);

/* ---------- taps ---------- */
function fit() { const o = document.querySelector<HTMLElement>('.opt'); if (o) document.documentElement.style.setProperty('--z', String(Math.min(1, o.clientWidth / 1240))); cvs.forEach(c => { c.dirty = true; }); }
addEventListener('resize', fit); fit();
const SAY: Record<string, string> = { axon: 'Yep, the axon. It’s the long cable running away from the cell body.', dendrites: 'Not quite, dendrites bring signals in. The axon carries them away.', soma: 'Not quite, the cell body adds the signals up. The axon carries them away.' };
app.addEventListener('click', e => {
  const t = e.target as HTMLElement, b = t.closest<HTMLElement>('button'), a = t.closest('a');
  if (a?.closest('.screen')) { const id = a.getAttribute('href')!; if (id[0] === '#') { e.preventDefault(); const s = a.closest('.screen')!; s.scrollTo({ top: s.querySelector<HTMLElement>(id)!.offsetTop, behavior: 'smooth' }); } else if (!solo) e.preventDefault(); }
  if (!b) return;
  if (b.dataset.s) { document.body.classList.toggle('desk', b.dataset.s === 'desk'); document.querySelectorAll('#size button').forEach(x => x.classList.toggle('on', x === b)); fit(); }
  if (b.dataset.t) setTheme(b.dataset.t);
  const s = b.closest('.screen'); if (!s) return; const c = cvOf(s);
  if ('fire' in b.dataset) { s.firstElementChild!.classList.remove('done'); c.fire = performance.now(); setTimeout(() => s.firstElementChild!.classList.add('done'), still ? 0 : 3300); }
  const it = b.closest('.it'); if (it) { s.querySelectorAll('.it').forEach(x => { x.classList.toggle('on', x === it); x.querySelector('button')!.setAttribute('aria-expanded', String(x === it)); }); c.dirty = true; }
  if (b.dataset.a) {
    const q = b.closest('.q')!; q.classList.add('done'); q.querySelectorAll<HTMLButtonElement>('button').forEach(x => { x.disabled = true; if (x.dataset.a === 'axon') x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
    q.querySelector('.after p')!.textContent = SAY[b.dataset.a]; (q.querySelector('.skip') as HTMLElement).hidden = true; c.lit = { axon: 1, myelin: .8, nodes: .8 }; c.dirty = true;
  }
});
document.querySelectorAll('.v3').forEach(s => s.addEventListener('scroll', () => { cvOf(s).dirty = true; }, { passive: true }));

/* ---------- loop: at most two pictures a frame, the most out-of-date first ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { cvs.find(c => c.el === e.target)!.seen = e.isIntersecting; }));
cvs.forEach(c => io.observe(c.el));
document.fonts.ready.then(() => cvs.forEach(c => { c.dirty = true; }));
function tick(now: number) {
  cvs.filter(c => c.seen && (c.dirty || c.live)).sort((a, b) => a.last - b.last).slice(0, 2).forEach(c => { c.dirty = false; c.last = now; draw(c, now); });
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
(window as unknown as { __home: unknown }).__home = { cvs, draw, setTheme };
