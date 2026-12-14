/**
 * Recall mode: a part lights up, you type its name. Modelled on Speed Anatomy's format.
 *
 *  Level: meet the names → round 1 (type over the name; wrong keys don't count)
 *         → round 2 (first letter and a clue, then check) → round 3 (from memory, other side)
 *         → results (first-try recall, next review, speed and accuracy, three stars).
 *  Missed parts go to the back of the round's queue (twice at most).
 *  Review: parts that are due, from memory. Endless: keep going from memory, as long as you like.
 *
 * Every answer goes into the progress log (topic 'recall-<level>', lesson_id 'recall:r<round>',
 * 'recall:review' or 'recall:endless'), so it syncs with the account like quiz answers do.
 * The review schedule is worked out from that log, so it follows the learner across devices.
 */
import { PARTS, L1, L2, L3, RECALL, type PartId, type Level } from './content/parts';
import { recordAnswer, allAnswers, uuid, type AnswerRec } from './progress';
import { saveCardHtml, accountLineHtml } from './account';
import { shuffle } from './lib/util';

export type RScope = 'neuron' | 'cell' | 'synapse';
const PC = Object.fromEntries(PARTS.map(p => [p.id, p])) as Record<PartId, (typeof PARTS)[number]>;
const LEVELS: Record<RScope, { lv: Level; parts: PartId[]; title: string; headline: string }> = {
  neuron: { lv: 1, parts: L1, title: 'The whole neuron', headline: `You can now name the ${L1.length} parts of a neuron, from both sides.` },
  cell: { lv: 2, parts: L2, title: 'Inside the cell body', headline: `You can now name the ${L2.length} main parts inside the cell body.` },
  synapse: { lv: 3, parts: L3, title: 'The synapse', headline: `You can now name the ${L3.length} parts of a synapse, from both sides.` },
};
const ORDER: RScope[] = ['neuron', 'cell', 'synapse'];
const ALL: PartId[] = [...new Set([...L1, ...L2, ...L3])];
const DAY = 864e5, INTERVALS = [1, 3, 7, 16, 35];

export interface RecallHost {
  panel: HTMLElement;
  /** Camera and visibility: show this part (or the whole level when null), optionally from the other side. */
  show(pid: PartId | null, lv: Level, otherSide?: boolean): void;
  flash(pid: PartId): void;
  caption(text: string | null): void;
  /** Re-render the rest of the UI (level label etc.). */
  changed(): void;
}
/** The part the 3D view should highlight. */
export const rc = { target: null as PartId | null };

/* ---------- answers ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '');
const answer = (pid: PartId) => RECALL[pid]!.answer;
function matches(pid: PartId, typed: string) {
  const t = norm(typed), r = RECALL[pid]!;
  return [r.answer, ...(r.also ?? [])].some(a => norm(a) === t);
}
/** Which other part a wrong answer names, if any. */
function whichPart(typed: string): PartId | null { return ALL.find(id => matches(id, typed)) ?? null; }
function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/* ---------- schedule, worked out from the answer log ---------- */
interface Sched { box: number; due: number | null }
const isRecallMemory = (a: AnswerRec) => a.lesson_id === 'recall:r3' || a.lesson_id === 'recall:review' || a.lesson_id === 'recall:endless';
/** Leitner boxes: right when due moves a part up a box (1, 3, 7, 16, 35 days); wrong sends it back to tomorrow. */
export function schedule(): Partial<Record<PartId, Sched>> {
  const s: Partial<Record<PartId, Sched>> = {};
  for (const a of allAnswers()) {
    if (!isRecallMemory(a)) continue;
    const pid = a.part_id as PartId, t = Date.parse(a.answered_at), c = s[pid] ??= { box: 0, due: null };
    if (!a.correct) { c.box = 0; c.due = t + DAY; continue; }
    if (c.due === null || t >= c.due - 6 * 36e5) { c.box = Math.min(INTERVALS.length, c.box + 1); c.due = t + INTERVALS[c.box - 1] * DAY; }
  }
  return s;
}
function dueParts(now = Date.now()): PartId[] {
  const s = schedule();
  return ALL.filter(id => { const d = s[id]?.due; return d != null && d <= now; });
}
function whenText(due: number | null) {
  if (due === null) return '–';
  const days = Math.ceil((due - Date.now()) / DAY);
  return days <= 0 ? 'now' : days === 1 ? 'tomorrow' : `in ${days} days`;
}
function nextDue(parts: PartId[]) {
  const s = schedule(), d = parts.map(id => s[id]?.due).filter((x): x is number => x != null);
  return d.length ? Math.min(...d) : null;
}
/** Stars for a level: cleared, round 3 with no mistakes, remembered on another day. */
function stars(scope: RScope): [boolean, boolean, boolean] {
  const parts = LEVELS[scope].parts, rounds = new Map<string, Map<string, boolean>>();
  for (const a of allAnswers()) {
    if (a.lesson_id !== 'recall:r3' || a.topic !== 'recall-' + scope) continue;
    const m = rounds.get(a.round_id) ?? new Map<string, boolean>(); rounds.set(a.round_id, m);
    if (!m.has(a.part_id)) m.set(a.part_id, a.correct);
  }
  let clear = false, perfect = false;
  for (const m of rounds.values()) if (parts.every(p => m.has(p))) { clear = true; if (parts.every(p => m.get(p))) perfect = true; }
  const s = schedule();
  return [clear, perfect, parts.every(p => (s[p]?.box ?? 0) >= 2)];
}
const starStr = (st: boolean[]) => st.map(x => x ? '★' : '☆').join('');

/* ---------- session ---------- */
type Kind = 'level' | 'review' | 'endless';
interface Sess {
  kind: Kind; scope: RScope | null; round: 1 | 2 | 3;
  stage: 'intro' | 'typing' | 'between' | 'results';
  queue: PartId[]; i: number; retries: Partial<Record<PartId, number>>;
  typed: string; pos: number; phase: 'typing' | 'right' | 'wrong'; wrongText: string;
  roundId: string;
  first: Partial<Record<PartId, Partial<Record<1 | 2 | 3, boolean>>>>;
  keys: number; goodKeys: number; chars: number; ms: number; qStart: number;
  done: number; streak: number; best: number; last: PartId | null;
}
let S: Sess | null = null;
let H: RecallHost;
let advanceTimer: ReturnType<typeof setTimeout> | null = null;

function newSess(kind: Kind, scope: RScope | null): Sess {
  return { kind, scope, round: 1, stage: 'intro', queue: [], i: 0, retries: {}, typed: '', pos: 0, phase: 'typing', wrongText: '',
    roundId: uuid(), first: {}, keys: 0, goodKeys: 0, chars: 0, ms: 0, qStart: 0, done: 0, streak: 0, best: 0, last: null };
}
const cur = () => S!.queue[S!.i];
const lvOf = (pid: PartId): Level => S?.scope ? LEVELS[S.scope].lv : (PC[pid].level ?? 1);

export function recallActive() { return !!S && S.stage === 'typing'; }
export function recallLevelName() {
  if (!S) return 'Recall';
  if (S.kind === 'review') return 'Recall · Review';
  if (S.kind === 'endless') return 'Recall · Endless';
  return `Recall · Level ${LEVELS[S.scope!].lv}`;
}
/** Leave recall (mode switch). */
export function stopRecall() { clearTimer(); S = null; rc.target = null; H?.caption(null); }
function clearTimer() { if (advanceTimer) { clearTimeout(advanceTimer); advanceTimer = null; } }

function startLevel(scope: RScope) {
  clearTimer(); S = newSess('level', scope); rc.target = null; H.caption(null);
  H.show(null, LEVELS[scope].lv); render();
}
function startRound(r: 1 | 2 | 3) {
  const s = S!; s.round = r; s.stage = 'typing'; s.i = 0; s.retries = {};
  const parts = LEVELS[s.scope!].parts;
  s.queue = r === 1 ? parts.slice() : shuffle(parts);
  loadQ();
}
function startReview() {
  const due = dueParts(); if (!due.length) return;
  clearTimer(); S = newSess('review', null); S.round = 3; S.stage = 'typing'; S.queue = shuffle(due); loadQ();
}
/** Endless reps draw from the levels you've cleared (level 1 until you've cleared one), due and shaky parts first. */
function endlessPool(): PartId[] {
  const cleared = ORDER.filter(sc => stars(sc)[0]);
  return [...new Set((cleared.length ? cleared : ['neuron' as RScope]).flatMap(sc => LEVELS[sc].parts))];
}
function pickEndless(): PartId {
  const s = schedule(), pool = endlessPool().filter(p => p !== S?.last), now = Date.now();
  const w = pool.map(p => { const c = s[p]; return c?.due != null && c.due <= now ? 6 : 1 + (5 - Math.min(5, c?.box ?? 0)) * .6; });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
function startEndless() {
  clearTimer(); S = newSess('endless', null); S.round = 3; S.stage = 'typing'; S.queue = [pickEndless()]; loadQ();
}

const HINTS: Record<string, string> = {
  r1: 'Type the name. Wrong keys don’t count here.',
  r2: 'First letter and a clue. Tap check.',
  r3: 'No hints. The neuron turns to its other side.',
  review: 'Review: from memory. Tap check.',
  endless: 'Endless reps, from memory. Stop any time.',
};
function loadQ() {
  const s = S!; clearTimer();
  s.typed = ''; s.pos = 0; s.phase = 'typing'; s.qStart = 0; s.wrongText = '';
  const pid = cur(); rc.target = pid; s.last = pid;
  // round 3, reviews and endless reps look from the other side (alternating, for endless)
  const other = s.kind === 'level' ? s.round === 3 : s.kind === 'review' ? true : s.done % 2 === 1;
  H.show(pid, lvOf(pid), other);
  if (s.i === 0 && s.done === 0) H.caption(HINTS[s.kind === 'level' ? 'r' + s.round : s.kind]);
  render();
}

function record(correct: boolean, picked: string) {
  const s = S!;
  recordAnswer({ round_id: s.roundId, topic: 'recall-' + (s.scope ?? s.kind), lesson_id: s.kind === 'level' ? 'recall:r' + s.round : 'recall:' + s.kind,
    part_id: cur(), question_type: 'name', picked, correct });
}
function markFirst(ok: boolean) { const f = S!.first[cur()] ??= {}; if (f[S!.round] === undefined) f[S!.round] = ok; }

/** A key from the on-screen or physical keyboard: a–z, ' ', 'back' or 'enter'. */
export function recallKey(k: string) {
  const s = S; if (!s || s.stage !== 'typing') return;
  if (s.phase === 'wrong') { if (k === 'enter') next(); return; }
  if (s.phase !== 'typing') return;
  if (!s.qStart) s.qStart = performance.now();
  H.caption(null);
  const ans = answer(cur());
  if (s.kind === 'level' && s.round === 1) {
    if (k === 'back' || k === 'enter') return;
    s.keys++;
    if (k === ans[s.pos]) {
      s.goodKeys++; s.pos++;
      if (s.pos >= ans.length) { s.typed = ans; right(); return; }
      drawTyping();
    } else badKey(k);
    return;
  }
  if (k === 'enter') { submit(); return; }
  if (k === 'back') { s.typed = s.typed.slice(0, -1); drawTyping(); return; }
  if (s.typed.length >= 32 || (k === ' ' && (!s.typed || s.typed.endsWith(' ')))) return;
  s.keys++; s.typed += k; drawTyping();
}
function submit() {
  const s = S!; if (!s.typed.trim()) return;
  if (matches(cur(), s.typed)) { s.goodKeys += s.typed.length; right(); }
  else wrong();
}
function right() {
  const s = S!, pid = cur();
  s.chars += answer(pid).length; if (s.qStart) s.ms += performance.now() - s.qStart;
  markFirst(true); record(true, s.typed);
  s.phase = 'right'; s.done++; s.streak++; s.best = Math.max(s.best, s.streak);
  H.flash(pid); render();
  advanceTimer = setTimeout(next, s.kind === 'level' && s.round === 1 ? 650 : 900);
}
function wrong() {
  const s = S!, pid = cur();
  markFirst(false); record(false, s.typed);
  s.phase = 'wrong'; s.wrongText = s.typed; s.streak = 0; s.done++;
  // missed parts come back at the end of the round (twice at most); endless brings them back soon
  if (s.kind === 'endless') s.queue.splice(s.i + 3, 0, pid);
  else if ((s.retries[pid] ?? 0) < 2) { s.retries[pid] = (s.retries[pid] ?? 0) + 1; s.queue.push(pid); }
  render();
}
function next() {
  const s = S; if (!s) return; clearTimer();
  s.i++;
  if (s.kind === 'endless') { if (s.i >= s.queue.length) s.queue.push(pickEndless()); loadQ(); return; }
  if (s.i < s.queue.length) { loadQ(); return; }
  rc.target = null; H.caption(null);
  if (s.kind === 'level' && s.round < 3) s.stage = 'between'; else s.stage = 'results';
  H.show(null, s.scope ? LEVELS[s.scope].lv : 1);
  render();
}
function finishEndless() { const s = S!; clearTimer(); rc.target = null; H.caption(null); s.stage = 'results'; H.show(null, 1); render(); }

/* ---------- rendering ---------- */
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const name = (pid: PartId) => PC[pid].name;
const clue = (pid: PartId) => RECALL[pid]!.clue;

export function initRecall(host: RecallHost) {
  H = host;
  // keys respond on press, like a real keyboard
  host.panel.addEventListener('pointerdown', e => {
    const k = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!k) return;
    e.preventDefault(); recallKey(k.dataset.k!);
  });
}
/** Panel clicks that belong to recall. Returns true if handled. */
export function recallClick(b: HTMLElement): boolean {
  const d = b.dataset;
  if (d.rcLevel) { startLevel(d.rcLevel as RScope); return true; }
  if (d.rcPeek) { const pid = d.rcPeek as PartId; rc.target = rc.target === pid ? null : pid; H.show(rc.target, LEVELS[S!.scope!].lv); render(); return true; }
  if (d.rc === undefined) return false;
  switch (d.rc) {
    case 'start1': rc.target = null; startRound(1); break;
    case 'start2': startRound(2); break;
    case 'start3': startRound(3); break;
    case 'continue': next(); break;
    case 'review': startReview(); break;
    case 'endless': startEndless(); break;
    case 'stop': finishEndless(); break;
    case 'again': if (S?.scope) { const sc = S.scope; S = newSess('level', sc); startRound(1); } break;
    case 'nextlevel': if (S?.scope) startLevel(ORDER[ORDER.indexOf(S.scope) + 1]); break;
    case 'home': stopRecall(); H.show(null, 1); render(); break;
  }
  return true;
}

export function renderRecall() {
  const p = H.panel;
  p.classList.toggle('typing', !!S && S.stage === 'typing');
  if (!S) p.innerHTML = homeHtml();
  else if (S.stage === 'intro') p.innerHTML = introHtml();
  else if (S.stage === 'typing') { p.innerHTML = typingHtml(); drawTyping(); }
  else if (S.stage === 'between') p.innerHTML = betweenHtml();
  else p.innerHTML = resultsHtml();
  if (!S || S.stage !== 'typing') p.scrollTop = 0;
  H.changed();
}
const render = renderRecall;

function homeHtml() {
  const due = dueParts();
  const levels = ORDER.map((sc, i) => {
    const L = LEVELS[sc], st = stars(sc), nd = nextDue(L.parts);
    const sub = st[0] ? `Next review ${whenText(nd)}` : i === 0 ? 'Start here' : `${L.parts.length} parts`;
    return `<button class="card" data-rc-level="${sc}"><span class="kicker">Level ${L.lv} · ${L.parts.length} parts · <span class="stars">${starStr(st)}</span></span><b>${L.title}</b><span>${sub}</span></button>`;
  }).join('');
  return `<h2>Recall</h2>
    <p class="lead">A part lights up. You type its name. It comes back right before you’d forget it.</p>
    ${due.length ? `<button class="card due" data-rc="review"><span class="kicker">Review · ${due.length} due</span><b>${due.length === 1 ? 'One part is' : `${due.length} parts are`} ready to review</b><span>From memory, before you forget them</span></button>` : ''}
    ${levels}
    <button class="card" data-rc="endless"><span class="kicker">Endless reps</span><b>Keep going, from memory</b><span>As many as you like. Shaky parts come up more.</span></button>
    ${accountLineHtml()}`;
}

function introHtml() {
  const L = LEVELS[S!.scope!];
  return `<div class="kicker">Level ${L.lv} · the names</div><h2>${L.title}</h2>
    <p class="lead">Meet the ${L.parts.length} names first. Tap one to see where it is.</p>
    <div class="rc-names">${L.parts.map(id => `<button class="rc-name ${rc.target === id ? 'on' : ''}" data-rc-peek="${id}"><b>${name(id)}</b><span>${clue(id)}</span></button>`).join('')}</div>
    <p>From now on, a part only lights up when you <b>type its name</b>.</p>
    <p class="hint" style="margin-top:0!important">Round 1 shows you the name. Round 2 gives you a first letter and a clue. Round 3 is from memory, and the neuron turns to its other side.</p>
    <button class="btn primary" data-rc="start1">Start round 1</button>
    <button class="btn ghost wide" data-rc="home">← All levels</button>`;
}

function roundLabel() {
  const s = S!;
  if (s.kind === 'review') return `Review · from memory · <b>${s.i + 1}</b> / ${s.queue.length}`;
  if (s.kind === 'endless') return `Endless · <b>${s.streak}</b> in a row · ${s.done} done`;
  const what = s.round === 1 ? 'type it' : s.round === 2 ? 'first letter' : 'from memory, other side';
  return `Round ${s.round} · ${what} · <b>${Math.min(s.i + 1, s.queue.length)}</b> / ${s.queue.length}`;
}
function topBar() {
  const s = S!;
  if (s.kind !== 'level') return `<div class="rc-top"><div class="bar"><div style="width:${s.kind === 'review' ? s.i / s.queue.length * 100 : 0}%"></div></div><button class="rc-x" data-rc="${s.kind === 'endless' ? 'stop' : 'home'}" aria-label="Stop">${s.kind === 'endless' ? 'Stop' : '✕'}</button></div>`;
  const frac = ((s.round - 1) + s.i / s.queue.length) / 3;
  const dots = [1, 2, 3].map(r => `<i class="${r < s.round ? 'done' : r === s.round ? 'on' : ''}"></i>`).join('');
  return `<div class="rc-top"><div class="bar"><div style="width:${frac * 100}%"></div></div><span class="rc-dots">${dots}</span><button class="rc-x" data-rc="home" aria-label="Leave">✕</button></div>`;
}
const KROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function typingHtml() {
  const s = S!, r1 = s.kind === 'level' && s.round === 1;
  const kb = `<div class="kb" id="rcKb">${KROWS.map((row, i) => `<div class="kr">${row.split('').map(c => `<button class="k" data-k="${c}">${c}</button>`).join('')}${i === 2 ? `<button class="k kback" data-k="back" aria-label="Delete">⌫</button>` : ''}</div>`).join('')}
    <div class="kr"><button class="k kspace" data-k=" ">space</button>${r1 ? '' : `<button class="k kgo" data-k="enter">check</button>`}</div></div>`;
  return `${topBar()}<div class="rc-meta">${roundLabel()}</div>
    <div class="rc-word" id="rcWord"></div><div class="rc-clue" id="rcClue"></div>
    <div id="rcBottom">${kb}</div>`;
}
/** Update the word, the clue and the keyboard without rebuilding the panel. */
function drawTyping() {
  const s = S; if (!s || s.stage !== 'typing') return;
  const w = document.getElementById('rcWord'), c = document.getElementById('rcClue'), bottom = document.getElementById('rcBottom');
  if (!w || !c || !bottom) return;
  const pid = cur(), ans = answer(pid), r1 = s.kind === 'level' && s.round === 1, r2 = s.kind === 'level' && s.round === 2;
  const ch = (x: string) => x === ' ' ? '&nbsp;' : x;
  w.className = 'rc-word' + (s.phase === 'right' ? ' ok' : s.phase === 'wrong' ? ' no' : '');
  if (s.phase !== 'typing') w.innerHTML = esc(ans);
  else if (r1) w.innerHTML = ans.split('').map((x, i) => `${i === s.pos ? '<i class="caret"></i>' : ''}<span class="${i < s.pos ? 't' : 'g'}" ${i === s.pos ? 'id="rcNext"' : ''}>${ch(x)}</span>`).join('');
  else if (!s.typed && r2) w.innerHTML = `<i class="caret"></i><span class="g">${ans[0]}</span>` + ans.slice(1).split('').map(x => `<span class="g dot">${x === ' ' ? '&nbsp;' : '·'}</span>`).join('');
  else w.innerHTML = s.typed.split('').map(x => `<span class="t">${ch(x)}</span>`).join('') + '<i class="caret"></i>';
  // the line under the word
  if (s.phase === 'wrong') c.innerHTML = `${esc(name(pid))}`;
  else if (r1 || s.phase === 'right') c.innerHTML = `${esc(name(pid))} · ${esc(clue(pid))}`;
  else if (r2) c.innerHTML = esc(clue(pid));
  else c.innerHTML = 'name the highlighted part';
  // keyboard, or the explanation after a wrong answer
  if (s.phase === 'wrong') {
    const other = whichPart(s.wrongText), close = !other && lev(norm(s.wrongText), norm(ans)) <= 2;
    const said = other ? `You typed <b>${esc(s.wrongText)}</b>. That’s a different part: ${esc(clue(other))}. ` : close ? `Close: <b>${esc(s.wrongText)}</b> is nearly it. Check the spelling. ` : `You typed <b>${esc(s.wrongText)}</b>. `;
    const nm = name(pid), lowerNm = nm[0].toLowerCase() + nm.slice(1);
    bottom.innerHTML = `<p class="rc-why">${said}This one is the <b>${esc(lowerNm)}</b>: ${esc(clue(pid))}.</p><button class="btn primary" data-rc="continue">Continue</button>`;
    return;
  }
  if (!document.getElementById('rcKb')) { renderRecall(); return; }
  document.querySelectorAll('#rcKb .k.next').forEach(k => k.classList.remove('next'));
  if (r1 && s.phase === 'typing') document.querySelector(`#rcKb [data-k="${CSS.escape(ans[s.pos])}"]`)?.classList.add('next');
}
function badKey(k: string) {
  const key = document.querySelector(`#rcKb [data-k="${CSS.escape(k)}"]`), nx = document.getElementById('rcNext');
  for (const el of [key, nx]) { if (!el) continue; el.classList.remove('bad'); void (el as HTMLElement).offsetWidth; el.classList.add('bad'); }
}

function betweenHtml() {
  const s = S!, n = LEVELS[s.scope!].parts.length;
  const nextTxt = s.round === 1 ? 'Next, the names go away. You get a first letter and a clue.' : 'Last round: no hints, and the neuron turns to its other side.';
  return `${topBar()}<div class="rc-meta">Round ${s.round} done · <b>${n}</b> / ${n}</div>
    <h2>All ${n} named.</h2><p>${nextTxt}</p>
    <button class="btn primary" data-rc="start${s.round + 1}">Start round ${s.round + 1}</button>`;
}

function resultsHtml() {
  const s = S!, today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const parts = s.kind === 'level' ? LEVELS[s.scope!].parts : [...new Set(s.queue.slice(0, s.i + 1))].filter(p => s.first[p]?.[3] !== undefined);
  const memRounds: (1 | 2 | 3)[] = s.kind === 'level' ? [2, 3] : [3];
  let tries = 0, firsts = 0;
  for (const p of parts) for (const r of memRounds) { const v = s.first[p]?.[r]; if (v !== undefined) { tries++; if (v) firsts++; } }
  const pct = tries ? Math.round(firsts / tries * 100) : 0;
  const wpm = s.ms > 0 ? Math.round(s.chars / 5 / (s.ms / 6e4)) : 0, acc = s.keys ? Math.round(s.goodKeys / s.keys * 100) : 0;
  const nd = nextDue(parts);
  const status = (p: PartId) => {
    const f = s.first[p] ?? {};
    if (s.kind !== 'level') return f[3] ? 'first try' : 'missed, back tomorrow';
    if (f[3] === false) return 'missed in round 3, back tomorrow';
    if (f[2] === false) return 'missed in round 2, fixed in round 3';
    return 'first try';
  };
  const missed = parts.filter(p => status(p) !== 'first try');
  const factIds = (missed.length ? missed : shuffle(parts)).slice(0, 2);
  let head: string, kick: string, starsHtml = '', nextBtns = '';
  if (s.kind === 'level') {
    const sc = s.scope!, L = LEVELS[sc], st = stars(sc);
    kick = `${L.title} · level ${L.lv} cleared · ${today}`; head = L.headline;
    starsHtml = `<div class="rc-stars">
      <div class="${st[0] ? 'on' : ''}"><i>★</i>Clear the level</div>
      <div class="${st[1] ? 'on' : ''}"><i>★</i>Round 3 with no mistakes${st[1] ? '' : ' (try again: other side, no hints)'}</div>
      <div class="${st[2] ? 'on' : ''}"><i>★</i>Remember them on another day${st[2] ? '' : ` (first review ${whenText(nd)})`}</div></div>`;
    const ni = ORDER.indexOf(sc) + 1;
    nextBtns = `${ni < ORDER.length ? `<button class="btn primary" data-rc="nextlevel">Next: ${LEVELS[ORDER[ni]].title} →</button>` : ''}
      <div class="row" style="margin-top:10px"><button class="btn ghost" data-rc="again">Play the rounds again</button><button class="btn ghost" data-rc="endless">Endless reps</button></div>`;
  } else if (s.kind === 'review') {
    kick = `Review · ${today}`; head = missed.length ? `${parts.length - missed.length} of ${parts.length} remembered. The rest come back tomorrow.` : `All ${parts.length} remembered. They’ll come back later, spaced further apart.`;
    nextBtns = `<button class="btn primary" data-rc="endless">Keep going: endless reps</button>`;
  } else {
    kick = `Endless reps · ${today}`; head = `${s.done} reps, best streak ${s.best}.`;
    nextBtns = `<button class="btn primary" data-rc="endless">Keep going</button>`;
  }
  return `<div class="kicker">${kick}</div><h2 class="rc-head">${head}</h2>
    <div class="rc-stats">
      <div><span class="kicker">first-try recall</span><b>${pct}%</b></div>
      <div><span class="kicker">next review</span><b class="sm">${whenText(nd)}</b></div>
      <div><span class="kicker">wpm · accuracy</span><b class="sm">${wpm} · ${acc}%</b></div>
    </div>
    ${starsHtml}
    ${saveCardHtml('Keep your review schedule. Parts come back right before you’d forget them. Save your progress to keep that going on any device.')}
    ${nextBtns}
    <div class="label">What you solved</div>
    <div class="rc-list">${parts.map(p => `<div class="${status(p) === 'first try' ? 'ok' : ''}"><b>${name(p)}</b><span>${esc(clue(p))}</span><em>${status(p)}</em></div>`).join('')}</div>
    <div class="label">Did you know</div>
    ${factIds.map(p => `<div class="fact"><b>${name(p)}</b>${PC[p].fact ?? ''}</div>`).join('')}
    <a class="card follow" href="https://www.instagram.com/byloganbright/" target="_blank" rel="noopener"><span class="kicker">More is coming</span><b>New modules drop on Instagram first</b><span>Follow @byloganbright</span></a>
    <button class="btn ghost wide" data-rc="home" style="margin-top:12px">← All levels</button>`;
}

/** True when the results screen is up (so account changes can re-render it). */
export function recallShowsAccount() { return !S || S.stage === 'results'; }
