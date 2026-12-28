# Nexula: project brief

Nexula is an interactive 3D neuroscience learning tool built by Logan Bright (@byloganbright on TikTok and Instagram, where he makes neuroscience and psychedelics content). It's a **free lead magnet**. Its job is to teach neuroscience fundamentals well, and to build Logan's email list by turning visitors into signed-in learners.

Most visitors will arrive from TikTok and Instagram, on a phone. Build and test mobile-first.

## Current state

`prototype/nexula.html` is a working single-file prototype: Three.js r128 from a CDN, plus UnrealBloom. It was built and tested in a claude.ai chat. **Treat it as the source of truth for the content and behaviour**, and port it into the real app rather than rewriting from scratch.

What it does:
- **Level 1, whole neuron.** 9 tappable parts: dendrites, dendritic spines, cell body, nucleus, axon hillock, axon, myelin sheath, nodes of Ranvier, axon terminals. "Fire a signal" plays a captioned action potential that jumps from node to node (saltatory conduction) and releases neurotransmitter at the terminals.
- **Level 2, inside the cell body.** Nucleus, nucleolus, Nissl bodies, Golgi apparatus, mitochondria. Nissl bodies are deliberately kept out of the hillock side, because they're absent there in real neurons.
- **Level 3, the synapse.** "Add a synapse" grows a second neuron's dendrite onto a terminal, then you can zoom in. 8 parts: presynaptic terminal, vesicles, calcium channels, cleft, neurotransmitters, receptors, postsynaptic membrane, reuptake transporters. "Fire across the synapse" is a 6-step captioned transmission animation.
- **Explore mode.** Tap a part, the camera eases in slowly, and a panel shows a description and a "Did you know?" fact. Prev/Next steps through the parts.
- **Quiz mode.** Topic picker (whole neuron 9, inside the cell body 5, synapse 8, everything 21). Each round mixes "What's this structure?" (multiple choice, same-level distractors) with "Find the ___" (tap the part). Best score is saved in localStorage for each topic.

Key code concepts to keep:
- **Parts.** All content lives in the `PARTS` array: id, name, colour, desc, short, fact, find prompt, level and framing size. Keep content as data, separate from rendering.
- **Levels.** `state.level` (1, 2 or 3) controls visibility and what can be picked.
- **Picking.** Invisible proxy meshes enlarge the tap targets. A priority map (`PRI`) lets small inner parts beat the shells around them.
- **Panel layout.** The camera view offset reserves space for the panel: a bottom sheet in portrait, a right-hand panel on wide screens.
- **Smooth transitions.** Highlights and opacity fade over time (`applyLooks`). Camera moves use a long cubic-bezier ease-out, about 2.4s. Logan asked specifically for slow, soft stops, so keep them.

## Decisions already made

- **Stack:** Vercel for hosting and Supabase for auth and the database. Logan has accounts on both. He has no domain yet, so start on the free `*.vercel.app` URL and add a domain later.
- **Front end:** a client-side 3D app. Suggest Vite + TypeScript with `three` from npm (a current version, not r128). Next.js isn't needed unless there's a good reason.
- **Accounts:** email magic link through Supabase Auth, with no passwords. Every account is also an email subscriber.
- **When to ask for an email:** after the user finishes their **first quiz**, framed as "Save your progress". Explore and the first lesson stay free with no sign-in. Track progress locally before sign-up, then sync it to the account when they sign up.
- **Progress tracking:** store **every answer** (part, question type, right or wrong, topic or lesson, timestamp), not just scores. Returning users should see what they got right and wrong last time and pick up where they left off.
- **Graphics polish comes later.** Get the content and functionality right first.
- **Adaptive or spaced-repetition quizzing comes later.** The per-answer data should support it when it's built.

- **Home screen (28 Dec 2026):** layout 1, "The classic", is built into the app. Layouts 5 ("Down the axon") and 6 ("The index") are Logan's saved alternatives; all eight are in `prototype/home-layouts.html`.

## Planned structure: Module 1, The Neuron

Three lessons. Each one runs **guided tour → explore → quiz**, and passing the quiz unlocks the next lesson.
1. **Anatomy of a neuron.** Levels 1 and 2 already exist.
2. **The action potential.** Not built yet. Cover resting potential, sodium and potassium channels, threshold, depolarisation and repolarisation, the refractory period and the sodium-potassium pump. Show a live voltage-over-time graph synced to the 3D animation.
3. **The synapse.** Level 3 already exists.

**Guided tours** are scripted sequences of camera moves, highlights and captions. If audio is added, it will be an **AI voice**, not Logan's (Logan, 29 Dec 2026), as short clips per step, with captions always on. Scripts: `docs/tour-scripts.md`.

A likely Module 2 is "How psychedelics work in the brain": serotonin, 5-HT2A, the default mode network. That's Logan's niche and what makes this different from generic neuroscience tools.

## Suggested build order

1. Port the prototype into a Vite + TypeScript project and deploy it to Vercel.
2. Add Supabase: magic-link auth, a `profiles` table, an `answers` table, a `lesson_progress` table, and row-level security so users can only read and write their own rows. Prompt for an email after the first quiz, keep local progress until sign-up, then sync it.
3. Build the lesson framework (tour, explore, quiz, unlock) and make Anatomy the first lesson.
4. Turn the synapse into Lesson 3.
5. Build the action potential lesson.
6. Add voice-over support.
7. Connect the email list: sync new sign-ups to Logan's newsletter platform (probably Beehiiv) and set up a welcome email.

## Things to get right

- **Legal.** Logan is in Australia, so email marketing falls under the Spam Act. The sign-up form needs clear consent wording, every email needs an unsubscribe option, and the site needs a privacy policy page.
- **Content accuracy.** The facts were written by Claude and are still unreviewed. Logan's credibility is the whole asset, so flag every fact for expert review before public launch.
- **Performance.** It has to stay smooth on mid-range phones. Watch draw calls (use instancing, as the dendritic spines already do) and cap the pixel ratio at 2.
- **Secrets.** Keep Supabase keys in environment variables. Only the public anon key goes to the client.
