/**
 * Accounts: passwordless email sign-in via Supabase Auth.
 *
 * The email contains both a magic link and a one-time code. The code matters on phones:
 * visitors from TikTok/Instagram are often in an in-app browser, and the link would open
 * in a different browser. Typing the code keeps them signed in where their progress is.
 *
 * Sign-up = consent to the newsletter (every account is a subscriber), recorded in
 * public.profiles by a database trigger.
 */
import type { User } from '@supabase/supabase-js';
import { getSupabase, supabaseConfigured } from './lib/supabase';
import { setOwner, clearLocal, sync } from './progress';

// REVIEW (Logan): consent wording for the Spam Act 2003. Must stay accurate to what you send.
export const CONSENT_TEXT =
  'Yes, email me Nexula updates and Logan Bright’s neuroscience newsletter. I can unsubscribe at any time.';

type Mode = 'signup' | 'signin';
type Stage = 'form' | 'code';

export const account = {
  available: supabaseConfigured,
  user: null as User | null,
};

const ui = {
  open: false,          // sign-in form expanded on the quiz picker
  mode: 'signup' as Mode,
  stage: 'form' as Stage,
  email: '',
  consent: false,
  code: '',
  busy: false,
  error: '',
  info: '',
};

let rerender: () => void = () => {};

export function initAccount(onChange: () => void) {
  rerender = onChange;
  void getSupabase().then(sb => sb?.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null;
    const was = account.user?.id;
    account.user = user;
    // Supabase advises not awaiting other calls inside this callback.
    setTimeout(() => {
      if (user && user.id !== was) {
        setOwner(user.id);
        ui.stage = 'form'; ui.code = ''; ui.error = ''; ui.open = false; ui.busy = false;
        ui.info = 'Progress saved to your account.';
        void sync();
      }
      if (!user && was) clearLocal();
      rerender();
    }, 0);
  }));
}

/* ---------------- actions ---------------- */
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

async function sendCode() {
  const supabase = await getSupabase(); if (!supabase) return;
  ui.error = ''; ui.info = '';
  const email = ui.email.trim();
  if (!validEmail(email)) { ui.error = 'Enter a valid email address.'; return rerender(); }
  if (ui.mode === 'signup' && !ui.consent) { ui.error = 'Tick the box to create your account.'; return rerender(); }
  ui.busy = true; rerender();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: ui.mode === 'signup',
      emailRedirectTo: window.location.origin + window.location.pathname,
      data: ui.mode === 'signup' ? { marketing_consent: true, consent_text: CONSENT_TEXT } : undefined,
    },
  });
  ui.busy = false;
  if (error) {
    const m = error.message.toLowerCase();
    ui.error = ui.mode === 'signin' && (m.includes('signup') || m.includes('not found') || m.includes('not allowed'))
      ? 'We couldn’t find an account for that email. Finish a quiz to save your progress and create one.'
      : m.includes('rate') ? 'Too many emails sent just now. Wait a minute and try again.'
      : 'Couldn’t send the email. Check the address and try again.';
    console.warn('[nexula] signInWithOtp', error);
  } else { ui.stage = 'code'; ui.code = ''; }
  rerender();
}

async function verifyCode() {
  const supabase = await getSupabase(); if (!supabase) return;
  const token = ui.code.replace(/\D/g, '');
  if (token.length < 6) { ui.error = 'Enter the code from the email.'; return rerender(); }
  ui.error = ''; ui.busy = true; rerender();
  const { error } = await supabase.auth.verifyOtp({ email: ui.email.trim(), token, type: 'email' });
  ui.busy = false;
  if (error) { ui.error = 'That code didn’t work. Check it, or send a new one.'; console.warn('[nexula] verifyOtp', error); }
  rerender(); // on success, onAuthStateChange updates everything
}

export async function signOut() {
  const supabase = await getSupabase(); if (!supabase) return;
  await sync(); // push anything pending before clearing the device
  await supabase.auth.signOut();
}

/* ---------------- rendering ---------------- */
function formHtml(): string {
  const err = ui.error ? `<p class="acct-err" role="alert">${esc(ui.error)}</p>` : '';
  if (ui.stage === 'code') {
    return `<form class="acct" data-acct-form="verify" novalidate>
      <p class="acct-copy">We’ve emailed <b>${esc(ui.email.trim())}</b>. Enter the code here, or tap the link in the email.</p>
      <input class="acct-in code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Code" value="${esc(ui.code)}" aria-label="Code from the email">
      ${err}
      <button class="btn primary" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'Checking…' : 'Confirm'}</button>
      <div class="acct-links"><button type="button" class="linkbtn" data-acct="resend">Send a new code</button><button type="button" class="linkbtn" data-acct="back">Use a different email</button></div>
    </form>`;
  }
  const signup = ui.mode === 'signup';
  return `<form class="acct" data-acct-form="send" novalidate>
    <input class="acct-in" type="email" name="email" autocomplete="email" inputmode="email" placeholder="you@example.com" value="${esc(ui.email)}" aria-label="Email address">
    ${signup ? `<label class="consent"><input type="checkbox" name="consent" ${ui.consent ? 'checked' : ''}><span>${esc(CONSENT_TEXT)} <a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a></span></label>` : ''}
    ${err}
    <button class="btn primary" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'Sending…' : signup ? 'Save my progress' : 'Email me a sign-in code'}</button>
    <div class="acct-links">${signup
      ? `<button type="button" class="linkbtn" data-acct="mode-signin">Already have an account? Sign in</button>`
      : `<button type="button" class="linkbtn" data-acct="mode-signup">New here? Create an account</button>`}</div>
  </form>`;
}

/** Card shown on the quiz results screen. */
export function saveCardHtml(pitch = 'Keep your scores and pick up where you left off, on any device.'): string {
  if (!account.available) return '';
  if (account.user) {
    return `<div class="acct-card saved"><span class="kicker">✓ Saved to your account</span><span class="acct-sub">${esc(account.user.email ?? '')}</span></div>`;
  }
  return `<div class="acct-card"><span class="kicker">Save your progress</span>
    <b>${esc(pitch)}</b>${formHtml()}</div>`;
}

/** Small account line shown under the quiz topic picker. */
export function accountLineHtml(): string {
  if (!account.available) return '';
  if (account.user) {
    return `<p class="hint acct-line">Signed in as ${esc(account.user.email ?? '')} · <button type="button" class="linkbtn" data-acct="signout">Sign out</button></p>`;
  }
  if (!ui.open) return `<p class="hint acct-line"><button type="button" class="linkbtn" data-acct="open-signin">Already saved your progress? Sign in</button></p>`;
  return `<div class="acct-card"><span class="kicker">Sign in</span>${formHtml()}</div>`;
}

/* ---------------- events (wired from the panel) ---------------- */
/** Handle a click on a [data-acct] button. Returns true if handled. */
export function handleAccountClick(action: string): boolean {
  switch (action) {
    case 'open-signin': ui.open = true; ui.mode = 'signin'; ui.stage = 'form'; ui.error = ''; break;
    case 'mode-signin': ui.mode = 'signin'; ui.error = ''; break;
    case 'mode-signup': ui.mode = 'signup'; ui.error = ''; break;
    case 'back': ui.stage = 'form'; ui.error = ''; break;
    case 'resend': void sendCode(); return true;
    case 'signout': void signOut(); return true;
    default: return false;
  }
  rerender();
  return true;
}

export function handleAccountInput(el: HTMLInputElement) {
  if (el.name === 'email') ui.email = el.value;
  else if (el.name === 'consent') ui.consent = el.checked;
  else if (el.name === 'code') ui.code = el.value;
}

export function handleAccountSubmit(form: HTMLFormElement): boolean {
  const kind = form.dataset.acctForm;
  if (kind === 'send') { void sendCode(); return true; }
  if (kind === 'verify') { void verifyCode(); return true; }
  return false;
}

/** True while the learner is mid-way through typing into an account form (avoid re-rendering under them). */
export function accountFormActive(): boolean {
  const a = document.activeElement;
  return !!a && a instanceof HTMLInputElement && !!a.closest('.acct');
}
