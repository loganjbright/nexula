# Nexula

Interactive 3D neuroscience learning tool. Vite + TypeScript + three.js, hosted on Vercel.
See `CLAUDE.md` for the project brief and build order.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
```

## Layout

- `src/content/parts.ts` – all learning content (parts, levels, quiz topics, animation captions). Pure data.
- `src/lib/util.ts` – seeded RNG, easing, geometry helpers.
- `src/main.ts` – scene construction, picking, explore/quiz UI, animations, render loop.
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
