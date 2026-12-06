"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  type BackdropMode,
  type Drifter,
  type Palette,
  HIT_SECONDS,
  circleRadius,
  drawDrifter,
  fitFleet,
  hitCircle,
  kindFor,
  makeDrifter,
  nextCircle,
  stepDrifter,
} from "./drifters";
import styles from "./backdrop.module.css";

/** One drifter per this many CSS pixels of viewport, within the clamp. */
const AREA_PER_DRIFTER = 72000;
const MIN_DRIFTERS = 5;
const MAX_DRIFTERS = 24;
/** Cursor "wind": how far it reaches (px) and how hard it shoves. */
const PUSH_RADIUS = 130;
const PUSH_FORCE = 0.55;
/** Off-screen band (px) a drifter crosses before wrapping to the other edge. */
const MARGIN = 70;
/** Everything is drawn a little under its natural size, to stay background. */
const DESKTOP_SCALE = 0.85;
/** Below this viewport width, text spans the screen, so drifters shrink. */
const PHONE_WIDTH = 640;
const PHONE_SCALE = 0.62;
/** Slow drifting shapes look the same at 30 frames a second, and drawing
    half as often halves what the page costs to keep on screen. */
const FRAME_MS = 1000 / 30;
/** Most device pixels drawn per CSS pixel: the shapes are soft and faint, so
    sharper than this only costs fill rate. */
const MAX_PIXEL_RATIO = 1.5;
/** A hit circle this close (px) to the bottom or a side of the screen bursts. */
const EDGE_INSET = 6;
/** Seconds the drifters take to fade out, and back in, when the set changes. */
const SWAP_SECONDS = 0.3;
/** The centered column the pages put their text in (see page.module.css). */
const CONTENT_WIDTH = 1080;
/** Drifters behind that column fade to this much, so text stays easy to read. */
const BEHIND_TEXT_FADE = 0.72;
/** Width (px) of the ramp between full strength and faded at the column edge. */
const FADE_RAMP = 90;

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  return {
    ink: v("--text", "#f2f2f7"),
    dim: v("--text-dim", "#98989f"),
    accent: v("--accent", "#93b4ff"),
    red: v("--card-red", "#f7768e"),
    paper: v("--bg-raised", "#1a1a1d"),
    edge: v("--border", "#2e2e32"),
    light: document.documentElement.dataset.theme === "light",
  };
}

/** Positive modulo, so wrapping works for negative positions too. */
function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

/**
 * The site's wallpaper: things drifting down behind the content, the way
 * leaves fall on charltonshih.com. Everywhere it's plain symbols: eighth
 * notes, point gems, suit pips and sparks. The hobbies tab swaps in playing
 * cards, osu! hit circles, grass blocks and twin orbiting planets, alongside
 * the notes and gems. Nearer drifters are bigger, brighter and
 * faster, and slide further when the page scrolls. The cursor pushes nearby
 * ones aside. A hit circle bursts when its approach ring closes, or when it
 * reaches the bottom or a side of the screen.
 *
 * Sits at z-index -1, below the nav, so cards and other filled surfaces
 * cover it. Redraws 30 times a second. With
 * prefers-reduced-motion it draws one still frame and never animates, and it
 * holds still while a dialog is open (<html data-modal>, set by Modal). Reads
 * the search params, so it needs a <Suspense> boundary around it.
 */
export default function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const mode: BackdropMode =
    pathname === "/" && tab === "hobbies" ? "hobbies" : "general";
  const modeRef = useRef(mode);
  /** Set by the effect below: swaps the drifters over to `modeRef`'s set. */
  const syncModeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    syncModeRef.current?.();
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let palette = readPalette();
    // The canvas's own size and distance from the top of the window, and the
    // window size they were measured at.
    let width = 0;
    let height = 0;
    let top = 0;
    let windowWidth = 0;
    let windowHeight = 0;
    let dpr = 1;
    /** Read once per frame; reading it per drifter would be 24 layout checks. */
    let scrollY = 0;
    const drifters: Drifter[] = [];
    let raf = 0;
    let last = 0;
    let time = 0;
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, at: 0 };
    /** The set on screen, and how visible it is (dips to 0 for a swap). */
    let shownMode = modeRef.current;
    let visible = 1;

    /** Parallax: near drifters travel further per pixel scrolled. */
    const parallaxOf = (d: Drifter) => scrollY * (0.03 + 0.12 * d.depth);
    const showMode = (next: BackdropMode) => {
      shownMode = next;
      for (const d of drifters) d.kind = kindFor(d.slot, next);
    };

    const draw = () => {
      // Each frame wipes the whole bitmap and sets its own scale. A browser
      // can hand back a canvas with its state reset (after a GPU hiccup or
      // sleep); relying on a scale set once at resize then cleared only the
      // top-left of the bitmap and left trails everywhere else.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scrollY = window.scrollY;
      const scale = drawScale();
      const gutter = Math.max(0, (width - CONTENT_WIDTH) / 2);
      const spanX = width + MARGIN * 2;
      const spanY = height + MARGIN * 2;
      for (const d of drifters) {
        d.screenX = wrap(d.x + MARGIN, spanX) - MARGIN;
        d.screenY = wrap(d.y - parallaxOf(d) + MARGIN, spanY) - MARGIN;
        // 0 out in the gutters, 1 once well inside the text column.
        const intoColumn = Math.min(d.screenX, width - d.screenX) - gutter;
        const inside = Math.max(0, Math.min(1, intoColumn / FADE_RAMP + 0.5));
        const fade = 1 - (1 - BEHIND_TEXT_FADE) * inside;
        drawDrifter(ctx, d, palette, time, scale, fade * visible);
      }
    };

    const pixelRatio = () =>
      Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const drawScale = () => (width < PHONE_WIDTH ? PHONE_SCALE : DESKTOP_SCALE);

    const resize = () => {
      dpr = pixelRatio();
      windowWidth = window.innerWidth;
      windowHeight = window.innerHeight;
      const box = canvas.getBoundingClientRect();
      width = box.width;
      height = box.height;
      top = box.top;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const target = Math.max(
        MIN_DRIFTERS,
        Math.min(MAX_DRIFTERS, Math.round((width * height) / AREA_PER_DRIFTER))
      );
      fitFleet(drifters, target, (slot) =>
        makeDrifter(width, height, slot, undefined, shownMode)
      );
      // Far ones first, so near ones overlap them.
      drifters.sort((a, b) => a.depth - b.depth);
      draw();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // Skip display frames until a 30th of a second has passed (the slack
      // keeps every second frame of a 60Hz screen from just missing).
      if (now - last < FRAME_MS - 4) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;

      // Zooming or moving to another screen can change the pixel ratio
      // without a resize event.
      if (
        window.innerWidth !== windowWidth ||
        window.innerHeight !== windowHeight ||
        pixelRatio() !== dpr
      ) {
        resize();
      }

      // A pointer that stopped moving stops pushing.
      const pushing = now - pointer.at < 120;
      for (const d of drifters) {
        if (pushing) {
          const dx = d.screenX - pointer.x;
          const dy = d.screenY - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < PUSH_RADIUS) {
            const strength = (1 - dist / PUSH_RADIUS) * PUSH_FORCE;
            // Mostly carried along with the cursor, a little pushed away.
            d.pushX += (pointer.vx * 0.25 + (dx / (dist || 1)) * 90) * strength * dt * 6;
            d.pushY += (pointer.vy * 0.25 + (dy / (dist || 1)) * 90) * strength * dt * 6;
            d.spin += (pointer.vx > 0 ? 1 : -1) * strength * dt * 5;
          }
        }
        stepDrifter(d, dt, time);
        if (d.kind !== "circle") continue;
        if (d.hitAge >= HIT_SECONDS) {
          // The next note appears somewhere new, in the upper part of the
          // screen so it has room to fall.
          nextCircle(d);
          d.x = width * (0.05 + 0.9 * Math.random());
          d.y = height * (0.04 + 0.66 * Math.random()) + parallaxOf(d);
          continue;
        }
        // Touching the bottom or a side of the screen is a hit too.
        const reach = circleRadius(d) * drawScale() + EDGE_INSET;
        if (
          d.screenY >= height - reach ||
          d.screenX <= reach ||
          d.screenX >= width - reach
        ) {
          hitCircle(d);
        }
      }

      // The page asked for the other set: fade out, swap, fade back in.
      if (shownMode !== modeRef.current) {
        visible = Math.max(0, visible - dt / SWAP_SECONDS);
        if (visible === 0) showMode(modeRef.current);
      } else if (visible < 1) {
        visible = Math.min(1, visible + dt / SWAP_SECONDS);
      }
      draw();
    };

    const start = () => {
      cancelAnimationFrame(raf);
      // While a dialog is open the game in it gets the whole frame budget.
      const dialogOpen = "modal" in document.documentElement.dataset;
      if (reducedMotion.matches || document.hidden || dialogOpen) return;
      // One frame back, so the first tick draws instead of being skipped.
      last = performance.now() - FRAME_MS;
      raf = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const now = performance.now();
      const elapsed = Math.max(now - pointer.at, 8) / 1000;
      // Cap the speed so a fast flick can't fling cards off-screen. The first
      // move has nowhere to have come from, so it carries no speed.
      const cap = (v: number) => Math.max(-900, Math.min(900, v));
      const first = pointer.at === 0;
      pointer.vx = first ? 0 : cap((e.clientX - pointer.x) / elapsed);
      pointer.vy = first ? 0 : cap((e.clientY - top - pointer.y) / elapsed);
      pointer.x = e.clientX;
      pointer.y = e.clientY - top; // into the canvas's own coordinates
      pointer.at = now;
    };

    const onScroll = () => {
      // The animation loop redraws by itself; a still frame needs a nudge.
      if (reducedMotion.matches) draw();
    };

    // Theme toggle, shop accents and an open dialog all land as attributes
    // on <html>.
    const themeWatcher = new MutationObserver(() => {
      palette = readPalette();
      draw();
      start();
    });
    themeWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent", "data-modal"],
    });

    // With no animation running there is nothing to fade: swap on the spot.
    syncModeRef.current = () => {
      if (!reducedMotion.matches || shownMode === modeRef.current) return;
      showMode(modeRef.current);
      draw();
    };

    resize();
    start();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", start);
    reducedMotion.addEventListener("change", start);

    return () => {
      syncModeRef.current = null;
      cancelAnimationFrame(raf);
      themeWatcher.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", start);
      reducedMotion.removeEventListener("change", start);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.backdrop} aria-hidden />;
}
