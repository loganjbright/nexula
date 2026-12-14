/**
 * Learning progress: local-first, synced to Supabase once the learner has an account.
 *
 * - Every quiz answer is logged locally (and later in `public.answers`).
 * - Each quiz topic has a summary row (later `public.lesson_progress`, lesson_id 'quiz:<topic>'),
 *   including resume state for an unfinished round.
 * - Before sign-up everything lives in localStorage. On first sign-in the local log is
 *   adopted by the account and pushed up; on a new device the account's history is pulled down.
 */
import { getSupabase, supabaseConfigured } from './lib/supabase';

export type QType = 'name' | 'find';

export interface AnswerRec {
  client_id: string;
  round_id: string;
  topic: string;
  lesson_id: string | null;
  part_id: string;
  question_type: QType;
  picked: string | null;
  correct: boolean;
  answered_at: string;
  synced: boolean;
}

/** Enough to rebuild an unfinished quiz round. `i` is the next unanswered question. */
export interface RoundState {
  round_id: string;
  scope: string;
  qs: { target: string; lv: number; type: QType }[];
  i: number;
  score: number;
  missed: string[];
}

export interface TopicProgress {
  lesson_id: string;
  status: 'in_progress' | 'completed';
  best_score: number | null;
  last_score: number | null;
  question_count: number | null;
  last_missed: string[];
  state: RoundState | null;
  completed_at: string | null;
  updated_at: string;
  dirty: boolean; // changed locally since last push
}

interface Store {
  v: 1;
  owner: string | null; // account id this local data belongs to (null = not signed up yet)
  answers: AnswerRec[];
  topics: Record<string, TopicProgress>;
}

const KEY = 'nexula_progress_v1';
const MAX_LOCAL_ANSWERS = 5000;
const lessonId = (scope: string) => 'quiz:' + scope;

function emptyStore(): Store { return { v: 1, owner: null, answers: [], topics: {} }; }

function load(): Store {
  let s = emptyStore();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); if (p && p.v === 1) s = { ...s, ...p }; }
    else {
      // One-off migration of the prototype's per-topic best scores.
      for (const scope of ['neuron', 'cell', 'synapse', 'all']) {
        const b = +(localStorage.getItem('nexula_best_' + scope) || 0);
        if (b > 0) s.topics[scope] = { ...blankTopic(scope), best_score: b, dirty: true };
      }
    }
  } catch { /* storage blocked: keep in memory only */ }
  return s;
}
let store = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* ignore */ } }

function blankTopic(scope: string): TopicProgress {
  return { lesson_id: lessonId(scope), status: 'in_progress', best_score: null, last_score: null, question_count: null,
    last_missed: [], state: null, completed_at: null, updated_at: new Date().toISOString(), dirty: false };
}
function topic(scope: string): TopicProgress { return store.topics[scope] ??= blankTopic(scope); }
function touch(t: TopicProgress) { t.updated_at = new Date().toISOString(); t.dirty = true; }

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}

/* ---------------- listeners ---------------- */
const listeners = new Set<() => void>();
export function onProgressChange(fn: () => void) { listeners.add(fn); }
function emit() { listeners.forEach(fn => fn()); }

/* ---------------- reads ---------------- */
export function getTopic(scope: string): TopicProgress | null { return store.topics[scope] ?? null; }
export function getResumable(): RoundState[] {
  return Object.values(store.topics).map(t => t.state).filter((s): s is RoundState => !!s && s.i > 0 && s.i < s.qs.length);
}
/** Every answer on this device (including ones pulled from the account), oldest first. */
export function allAnswers(): readonly AnswerRec[] { return store.answers; }
export function completedRounds(): number { return Object.values(store.topics).filter(t => t.completed_at).length; }

/* ---------------- writes ---------------- */
export function recordAnswer(a: Omit<AnswerRec, 'client_id' | 'answered_at' | 'synced' | 'lesson_id'> & { lesson_id?: string | null }) {
  store.answers.push({ lesson_id: null, ...a, client_id: uuid(), answered_at: new Date().toISOString(), synced: false });
  if (store.answers.length > MAX_LOCAL_ANSWERS) {
    // Drop the oldest synced answers first; never drop unsynced ones.
    const excess = store.answers.length - MAX_LOCAL_ANSWERS;
    let dropped = 0;
    store.answers = store.answers.filter(x => !(x.synced && dropped < excess && ++dropped));
  }
  save(); scheduleSync();
}

/** Save (or clear, with null) the resume point for a topic's current round. */
export function saveRoundState(scope: string, state: RoundState | null) {
  const t = topic(scope); t.state = state; touch(t); save(); scheduleSync();
}

/** Record a finished round. Returns the topic's best score. */
export function finishRound(scope: string, score: number, count: number, missed: string[]): number {
  const t = topic(scope);
  t.last_score = score; t.question_count = count; t.last_missed = missed.slice();
  t.best_score = Math.max(t.best_score ?? 0, score);
  t.status = 'completed'; t.completed_at = new Date().toISOString(); t.state = null;
  touch(t); save(); scheduleSync(0); emit();
  return t.best_score;
}

/* ---------------- account ownership ---------------- */
/** Called when a user is signed in. Adopts anonymous local progress, or resets if it belongs to someone else. */
export function setOwner(userId: string) {
  if (store.owner === userId) return;
  if (store.owner !== null) store = emptyStore(); // another account's data: don't mix
  store.owner = userId; save();
}
/** Called on sign-out: the data is safe in the account, so clear it from this device. */
export function clearLocal() { store = emptyStore(); save(); emit(); }

/* ---------------- sync ---------------- */
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncing: Promise<void> | null = null;
let again = false;

export function scheduleSync(delay = 1200) {
  if (!supabaseConfigured || !store.owner) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncTimer = null; void sync(); }, delay);
}

export async function sync(): Promise<void> {
  if (!supabaseConfigured || !store.owner) return;
  if (syncing) { again = true; return syncing; }
  syncing = doSync().catch(err => { console.warn('[nexula] sync failed, will retry later', err); })
    .finally(() => { syncing = null; if (again) { again = false; scheduleSync(0); } });
  return syncing;
}

const ts = (s: string | null | undefined) => (s ? Date.parse(s) : 0);

async function doSync() {
  const sb = await getSupabase(), uid = store.owner;
  if (!sb || !uid) return;

  // 1. Push unsynced answers. client_id makes this safe to retry.
  const pending = store.answers.filter(a => !a.synced);
  for (let i = 0; i < pending.length; i += 500) {
    const chunk = pending.slice(i, i + 500);
    const rows = chunk.map(({ synced: _s, ...a }) => ({ ...a, user_id: uid }));
    const { error } = await sb.from('answers').upsert(rows, { onConflict: 'user_id,client_id', ignoreDuplicates: true });
    if (error) throw error;
    chunk.forEach(a => { a.synced = true; });
    save();
  }

  // 2. Pull topic summaries and merge (best score = max; otherwise newest wins unless local is unpushed).
  const { data: remote, error: e2 } = await sb.from('lesson_progress')
    .select('lesson_id,status,best_score,last_score,question_count,last_missed,state,completed_at,updated_at')
    .like('lesson_id', 'quiz:%');
  if (e2) throw e2;
  for (const r of remote ?? []) {
    const scope = String(r.lesson_id).slice(5), l = store.topics[scope];
    const best = Math.max(l?.best_score ?? 0, r.best_score ?? 0) || null;
    if (!l || (!l.dirty && ts(r.updated_at) > ts(l.updated_at))) {
      store.topics[scope] = { ...blankTopic(scope), ...r, last_missed: r.last_missed ?? [], best_score: best, dirty: false };
    } else if (l.dirty && best !== l.best_score) l.best_score = best;
  }

  // 3. Push local changes.
  const dirty = Object.values(store.topics).filter(t => t.dirty);
  if (dirty.length) {
    const rows = dirty.map(({ dirty: _d, ...t }) => ({ ...t, user_id: uid }));
    const { error } = await sb.from('lesson_progress').upsert(rows, { onConflict: 'user_id,lesson_id' });
    if (error) throw error;
    dirty.forEach(t => { t.dirty = false; });
  }

  // 4. Pull answers from other devices (most recent first) that we don't have yet.
  const { data: ans, error: e4 } = await sb.from('answers')
    .select('client_id,round_id,topic,lesson_id,part_id,question_type,picked,correct,answered_at')
    .order('answered_at', { ascending: false }).limit(1000);
  if (e4) throw e4;
  const have = new Set(store.answers.map(a => a.client_id));
  const fresh = (ans ?? []).filter(a => !have.has(a.client_id)).map(a => ({ ...a, synced: true }) as AnswerRec);
  if (fresh.length) store.answers = store.answers.concat(fresh).sort((a, b) => ts(a.answered_at) - ts(b.answered_at));

  save(); emit();
}
