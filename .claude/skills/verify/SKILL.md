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
- The orbit loader's planets move by one animation on `[class*="orbitArm"]`
  (2.7s loop). To check their path, pause it, set `currentTime`, and read
  the planets' boxes. iPhones run stepped (`steps()`, `step-end`)
  animations off the GPU, so never pair one with a smooth animation that
  has to stay in step with it.
- There are multiple `<canvas>` elements (the drifting backdrop at z-index -1,
  cosmetics/confetti/click rings on top). The pong board is
  `canvas[class*="pongCanvas"]`.
- The backdrop uses `Math.random`; override it in `addInitScript` with a
  seeded generator when two runs need the same drifters.
- Photo tracks (`[class*="trackViewport"]` on `/?tab=hobbies`) move by
  transform from one rAF loop: read the track's `transform` matrix, not
  `scrollLeft`. They glide for ~1.4s after a drag; a Playwright
  `mouse.move` with no `steps` reads as a very fast fling.
- Touch on the tracks has its own physics (`touchRelease`): send CDP
  `Input.dispatchTouchEvent` with explicit `timestamp`s, or late calls make
  the flick speed random. ~400px/s steps one photo, 2400px/s+ reaches the end.
- The blog editor (`/write`, `/api/posts`) exists under `npm run dev` only and
  writes real files to `src/content/blog` and `public/blog-photos`; delete
  what a test run saves.
- Embeds (Spotify, YouTube) also need their host in the Caddyfile's
  `frame-src`; `npm run dev`/`start` don't send that header, so they can't
  show it missing.
- Every project card's hover picture is portalled to `<body>`
  (`[class*="previewFloat"]`, `data-shown` while visible). With
  `hasTouch`/`isMobile` it renders inside the card instead.
- On desktop windows under 860px tall the first screen (`[class*="fold"]`)
  has CSS `zoom` below 1, so check layout at 1440x900 and 1420x700.
- Backdrop trails: `canvas.getContext("2d").reset()` on
  `canvas[class*="backdrop"]`, wait, and the painted share of the bitmap
  should stay under ~1%.
- The backdrop has two sets: notes, gems, suit pips and sparks everywhere;
  cards, hit circles, grass blocks and planets join on `/?tab=hobbies` only
  (it fades over ~0.6s when the tab changes). It starts below the nav,
  redraws at 30fps, and holds still while a dialog is open
  (`<html data-modal>`): compare two `toDataURL()` reads 500ms apart.
  Hit circles burst every few seconds. Purple circle pixels:
  `b > 1.3g && b > r && r > g`.
- Sound effects are Web Audio oscillators (`src/lib/sfx.ts`), so count them
  by wrapping `AudioContext.prototype.createOscillator` in `addInitScript`.
  The speaker button in a game's title bar saves `jl-sound` = `off`/`on`.
- Tiến lên: the turn pill is `[class*="tlTurn"][role="status"]`; scope the
  play button to `[role="dialog"]` (the arcade cards have "play" buttons
  too). Who leads is random, so reopen the game until the felt says
  "lead with".
- "last played · 2h ago": mock `**/api/spotify/now-playing` with
  `{status:"recent", track:{...}, playedAt:<ISO>}`.
- The shop's osu cursor: seed localStorage `jl-portfolio-v1` with
  `{state:{owned:["cursor-trail"],equipped:{cursorTrail:true,...}},version:3}`.
  It is a real cursor image (computed `cursor` starts `image-set(url("data:`),
  so screenshots don't show it; only its trail is on the z-index 200 canvas.
- Smoothness: headless Chromium can't tell. Use the debug Chrome over CDP,
  and to make problems show, emulate `deviceScaleFactor: 3` and sample rAF
  gaps. No `backdrop-filter` may sit over anything that redraws every frame.
- Tiến lên cards select on mouse press (`mouse.down()`), on click for touch
  and keyboard.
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
  The theme is `data-theme` on `<html>` (absent = dark) and follows
  `localStorage` across tabs: two pages in one context stay in step, and a
  removed attribute is put back. The page colour is on `<html>`, the glows
  on `body::before`.
- iPhone browsers all run Safari's engine. Playwright's WebKit is installed
  (`webkit.launch()`, `devices["iPhone 14"]`, `tap()` not `click()`); it is
  the closest available, but a clean run there does not prove real iOS.
  Android Chrome's "dark theme for sites": launch Chromium with
  `--enable-features=WebContentsForceDark --blink-settings=forceDarkModeEnabled=true`.
- A theme change turns transitions off for one tick (`applyTheme`), so
  nothing fades; read colours ~300ms after a toggle.
- Spotify players: the 152px layout needs the frame to pass a
  `min-height: 152px` media query, else an 80px strip with blank below. To
  measure, find the tallest element with a background inside each
  `open.spotify.com/embed` frame (`page.frames()`). The first screen's
  `zoom` (windows under 860px tall, e.g. `devices["iPad Pro 11 landscape"]`
  in WebKit) is what broke it; `.embedClip` undoes the zoom.
- In `npm run dev` the song frames load before the page hydrates, so three
  of them never fade in. Check songs on `npm run build` + `npm run start`.
- Phones (768px and under): the desk ducks stand above the footer line.
  The osu! cursor is drawn under the finger: send real touches with CDP
  `Input.dispatchTouchEvent` and count yellow pixels on the z-index 200
  canvas.
- Sound needs the real device: an iPhone with its ringer on silent plays no
  Web Audio. `src/lib/__tests__/sfx.test.ts` fakes the engine instead.
- The secret page counts 3 new visitor IDs per IP per hour; a sweep that
  opens it in many fresh contexts will see 429s from `/api/secret-visitors`.

## Flows worth driving

- `/` hard load (loading overlay appears, fades, unmounts), footer render.
- `/?tab=hobbies` for the songs section / now-playing widget.
- Games modal: open, play a move, Escape to close.
