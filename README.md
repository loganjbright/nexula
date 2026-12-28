# Nexula

Interactive 3D neuroscience learning tool. Vite + TypeScript + three.js, hosted on Vercel.
See `CLAUDE.md` for the project brief and build order.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
```

## Supabase (accounts + progress)

- Env vars: copy `.env.example` to `.env.local`. Only the project URL and the publishable (anon) key go in `VITE_` variables.
- Schema: `supabase/migrations/20261119000000_progress.sql` (run in the Supabase SQL Editor). Tables `profiles`, `answers`,
  `lesson_progress`, all with row-level security so users only see their own rows.
- Progress is local-first (`src/progress.ts`): every answer is logged in localStorage, then synced once signed in.
- Sign-in (`src/account.ts`): passwordless email. The email carries a magic link and a code; the code lets people
  in TikTok/Instagram in-app browsers finish signing in where their progress is.
- Sign-up records newsletter consent (wording in `CONSENT_TEXT`) in `profiles` via a database trigger.

## Layout

- `src/content/parts.ts` – all learning content (parts, levels, quiz topics, animation captions). Pure data.
- `src/lib/util.ts` – seeded RNG, easing, geometry helpers.
- `src/home.ts`, `src/home.css` – home screen (shown at `/`). Screens have their own links: `#explore`, `#cell`, `#action-potential`, `#synapse`, `#quiz`, `#recall`.
- `src/assets/home/` – the home cards' pictures, one per theme, captured from the app. Recapture if the synapse or cell body changes look.
- `src/main.ts` – scene construction, picking, explore/quiz UI, animations, render loop.
- `src/progress.ts`, `src/account.ts`, `src/lib/supabase.ts` – progress tracking, sync and sign-in.
- `privacy.html` – privacy policy (draft; needs review and a contact email).
- `src/styles.css` – UI styles.
- `prototype/nexula.html` – the original single-file prototype (r128), kept as the reference.

## Porting notes (r128 → current three)

The prototype was tuned on three r128. To keep it looking identical:
- Colour management is off and output is linear (r128 had neither).
- Light intensities are multiplied by π (r155 switched to physical light units).
- The bloom composer and its blur buffers are 8-bit, and bloom strength is divided by 3
  (newer UnrealBloomPass composites at 3× with premultiplied alpha).

`window.__nexula` exposes state and actions for debugging/testing.

## Content review

Every description and "Did you know?" fact in `src/content/parts.ts` needs expert review before public launch.

## Before public launch (deferred — rough MVP for now)

- [ ] Custom SMTP in Supabase (built-in email only reaches team members, a few per hour).
- [ ] Review the consent wording in `src/account.ts` (`CONSENT_TEXT`) against what's actually sent.
- [ ] Finish `privacy.html`: real contact email, review, remove the draft notice.
- [ ] Expert review of every fact in `src/content/parts.ts`.
