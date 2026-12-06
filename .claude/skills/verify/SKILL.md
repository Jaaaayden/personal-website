---
name: verify
description: Build, run, and drive this Next.js site in a headless browser to verify changes end-to-end.
---

# Verifying personal-website changes

## Build & launch

```
npm run build
npm run start -- -p 3001   # 3000 is often taken by the user's dev server
```

Playwright is a devDependency. Scripts outside the repo can't resolve it by
name — import it by file URL:

```js
import { chromium } from "file:///C:/Users/jayde/Documents/GitHub/personal-website/node_modules/playwright/index.mjs";
```

## Gotchas

- A full-viewport loading overlay (`[role="status"][aria-label="loading"]`)
  covers the page for ~1.4s after load (1s hold + 0.4s fade). Wait ~1800ms
  after `load` before interacting; screenshot ~450ms after `domcontentloaded`
  to capture it. Hero text stays at opacity 0 until the overlay starts to
  fade (`<html data-ready>`).
- `/lab/loaders` shows every loading animation; `▶ play full screen` plays
  one as the real overlay for ~3s.
- There are multiple `<canvas>` elements (the drifting backdrop at z-index -1,
  cosmetics/confetti/click rings on top). The pong board is
  `canvas[class*="pongCanvas"]`.
- The backdrop uses `Math.random`; override it in `addInitScript` with a
  seeded generator when two runs need the same drifters.
- Photo tracks (`[class*="trackViewport"]` on `/?tab=hobbies`) move by
  transform from one rAF loop: read the track's `transform` matrix, not
  `scrollLeft`. They glide for ~1.4s after a drag; a Playwright
  `mouse.move` with no `steps` reads as a very fast fling.
- Every project card's hover picture is portalled to `<body>`
  (`[class*="previewFloat"]`, `data-shown` while visible). With
  `hasTouch`/`isMobile` it renders inside the card instead.
- On desktop windows under 860px tall the first screen (`[class*="fold"]`)
  has CSS `zoom` below 1, so check layout at 1440x900 and 1420x700.
- Backdrop trails: `canvas.getContext("2d").reset()` on
  `canvas[class*="backdrop"]`, wait, and the painted share of the bitmap
  should stay under ~1%.
- The backdrop has two sets: cards and gems everywhere, plus hit circles,
  grass blocks, notes and planets on `/?tab=hobbies` only (it fades over
  ~0.6s when the tab changes). Hit circles burst every few seconds, when
  their ring closes or they touch the bottom or a side. Purple circle
  pixels: `b > 1.3g && b > r && r > g`.
- The shop's osu cursor: seed localStorage `jl-portfolio-v1` with
  `{state:{owned:["cursor-trail"],equipped:{cursorTrail:true,...}},version:3}`;
  `<html data-osu-cursor>` is set on the first mouse move and it draws on
  the z-index 200 canvas.
- Game cards: `div.card:has(h3:text-is("<title>"))`, titles are lowercase
  ("tiến lên", "connect four", "pong"). Click their `play` button; games open
  in a modal (Escape closes).
- Pong: the left paddle follows `pointermove` on the canvas. To sustain a
  rally headlessly, poll `getImageData` for the ball (#f2f2f7 → rgb 242,242,247,
  scan interior x 60–740, y > 70 to skip paddles/score) and dispatch
  `new PointerEvent("pointermove", { clientY, bubbles: true })` at the ball's y.
- Spotify: `/api/spotify/now-playing` returns `{"status":"off"}` when the
  SPOTIFY_* env vars are empty; the hobbies-tab widget renders nothing then.
- Light theme: `addInitScript(() => localStorage.setItem("jl-theme", "light"))`.

## Flows worth driving

- `/` hard load (loading overlay appears, fades, unmounts), footer render.
- `/?tab=hobbies` for the songs section / now-playing widget.
- Games modal: open, play a move, Escape to close.
