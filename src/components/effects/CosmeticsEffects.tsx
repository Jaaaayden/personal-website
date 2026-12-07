"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/store/gameStore";
import {
  CURSOR_GLOW_RADIUS,
  TRAIL_GLOW_RADIUS,
  TRAIL_LIFE,
  type Point,
  cursorRule,
  cursorSprite,
  trailSprite,
  trailStamps,
} from "./osuCursor";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
}

/** An expanding ring where the visitor clicked, like a rhythm-game hit. */
interface Ring {
  x: number;
  y: number;
  life: number;
}

/** One glow left behind by the osu! cursor. */
interface Stamp extends Point {
  life: number;
}

const RING_LIFE = 0.42; // seconds
/** Seconds the osu! cursor lingers, fading, after a finger lifts. */
const FINGER_FADE = 0.45;
const MAX_STAMPS = 160;

const CONFETTI_COLORS = ["#7aa2f7", "#f7768e", "#73daca", "#e0af68", "#f2c94c"];

function accentColor(): string {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--accent")
      .trim() || "#7aa2f7"
  );
}

/**
 * Applies the purchased accent theme to <html data-accent> and runs a single
 * overlay canvas for the click rings, the osu! cursor's trail and the win
 * confetti. With a mouse the osu! cursor itself is a real cursor image (see
 * osuCursor.ts); a touch screen has no pointer to restyle, so there the
 * cursor is drawn here, under the finger, and fades once the finger lifts.
 * The canvas is only redrawn while one of those is on screen.
 */
export default function CosmeticsEffects() {
  const accent = useGameStore((s) => s.equipped.accent);
  const cursorTrail = useGameStore((s) => s.equipped.cursorTrail);
  const celebration = useGameStore((s) => s.celebration);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const osuCursorRef = useRef(false);
  const rafRef = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.accent = accent ?? "";
  }, [accent]);

  // While equipped, the pointer is the osu! cursor image wherever
  // <html data-osu-cursor> is set.
  useEffect(() => {
    osuCursorRef.current = cursorTrail;
    if (!cursorTrail) return;
    const style = document.createElement("style");
    style.textContent = cursorRule(
      cursorSprite(1).toDataURL(),
      cursorSprite(2).toDataURL(),
    );
    document.head.append(style);
    document.documentElement.dataset.osuCursor = "";
    return () => {
      style.remove();
      delete document.documentElement.dataset.osuCursor;
    };
  }, [cursorTrail]);

  // One rAF loop drives the cursor's trail, the rings and the confetti.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let trailImg: HTMLCanvasElement | null = null;
    let cursorImg: HTMLCanvasElement | null = null;
    let ratio = 1;
    // Past 2x the extra pixels only cost fill rate on a full-screen layer.
    const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);
    // The canvas's CSS box. It is narrower than the window when the page has
    // a scrollbar; sizing the bitmap from the window instead squeezed it
    // sideways and drew everything a few px left of the pointer.
    let boxWidth = 0;
    let boxHeight = 0;
    const resize = () => {
      ratio = pixelRatio();
      boxWidth = canvas.clientWidth;
      boxHeight = canvas.clientHeight;
      canvas.width = Math.round(boxWidth * ratio);
      canvas.height = Math.round(boxHeight * ratio);
      // Redrawn at the new pixel ratio the next time they're needed.
      trailImg = null;
      cursorImg = null;
    };
    resize();
    window.addEventListener("resize", resize);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The same test the cursor's style rule uses.
    const finePointer = window.matchMedia("(pointer: fine)");
    const stamps: Stamp[] = [];
    /** Where the mouse was last seen, or null while it's off the page. */
    let cursor: Point | null = null;
    let carried = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const next = { x: e.clientX, y: e.clientY };
      const osu = osuCursorRef.current && finePointer.matches;
      if (osu && cursor && !reducedMotion.matches) {
        const [laid, rest] = trailStamps(cursor, next, carried);
        carried = rest;
        for (const point of laid) stamps.push({ ...point, life: TRAIL_LIFE });
        if (stamps.length > MAX_STAMPS) {
          stamps.splice(0, stamps.length - MAX_STAMPS);
        }
      }
      cursor = next;
    };
    // The mouse left the window, or went into an embedded player: when it
    // comes back somewhere else, that isn't a stroke for the trail to fill.
    const onLeave = () => {
      cursor = null;
    };
    const onOver = (e: PointerEvent) => {
      if (e.target instanceof HTMLIFrameElement) cursor = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerover", onOver);

    // Touch screens: the cursor rides under the finger. Touch events and
    // not pointer events, because the browser stops sending pointer moves
    // as soon as a drag turns into a scroll.
    /** Where the finger is or last was; `life` runs down once it lifts. */
    let finger: (Point & { id: number; down: boolean; life: number }) | null =
      null;
    let fingerCarried = 0;
    const onTouch = (e: TouchEvent) => {
      if (!osuCursorRef.current) return;
      // Stay with the finger already being followed. With two fingers down
      // (a pinch), following "the first touch" would jump to the other
      // finger when the first lifted and streak a trail between them.
      const held = finger?.down ? finger.id : null;
      const same = Array.from(e.touches).find((t) => t.identifier === held);
      const touch = same ?? e.touches[0];
      if (!touch) return;
      const next = { x: touch.clientX, y: touch.clientY };
      if (finger && same && !reducedMotion.matches) {
        const [laid, rest] = trailStamps(finger, next, fingerCarried);
        fingerCarried = rest;
        for (const point of laid) stamps.push({ ...point, life: TRAIL_LIFE });
        if (stamps.length > MAX_STAMPS) {
          stamps.splice(0, stamps.length - MAX_STAMPS);
        }
      } else {
        // A new finger: nothing to join it to.
        fingerCarried = 0;
      }
      finger = { ...next, id: touch.identifier, down: true, life: FINGER_FADE };
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!finger) return;
      const id = finger.id;
      // Another finger may still be down; the next move picks it up fresh.
      if (!Array.from(e.touches).some((t) => t.identifier === id)) {
        finger.down = false;
      }
    };
    const quiet = { passive: true } as const;
    window.addEventListener("touchstart", onTouch, quiet);
    window.addEventListener("touchmove", onTouch, quiet);
    window.addEventListener("touchend", onTouchEnd, quiet);
    window.addEventListener("touchcancel", onTouchEnd, quiet);
    document.documentElement.addEventListener("pointerleave", onLeave);

    const ring = (e: MouseEvent) => {
      if (reducedMotion.matches) return;
      // Not inside a game: the boards have their own feedback.
      if (e.target instanceof Element && e.target.closest('[role="dialog"]')) {
        return;
      }
      ringsRef.current.push({ x: e.clientX, y: e.clientY, life: RING_LIFE });
    };
    // A mouse gets its ring on the press, like a rhythm-game hit. A finger
    // or pen gets it on the tap: its press may be the start of a scroll or a
    // drag instead. Right and middle presses aren't clicks.
    let mouseDown = false;
    const onDown = (e: PointerEvent) => {
      mouseDown = e.pointerType === "mouse";
      if (mouseDown && e.button === 0) ring(e);
    };
    const onClick = (e: MouseEvent) => {
      // detail 0 is a keyboard "click", which has no position to mark.
      if (!mouseDown && e.detail > 0) ring(e);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("click", onClick);

    let last = performance.now();
    let painted = false;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      rafRef.current = requestAnimationFrame(tick);
      const particles = particlesRef.current;
      const busy =
        stamps.length > 0 ||
        particles.length > 0 ||
        ringsRef.current.length > 0 ||
        finger !== null;
      // Nothing to draw and nothing left over from the last frame: leave the
      // canvas alone, so an idle page isn't repainting a full-screen layer.
      if (!busy && !painted) return;
      painted = busy;
      // Wipe the whole bitmap and set the scale every frame, in case the
      // browser handed the canvas back with its state reset.
      // Zoomed, moved to another screen, or the scrollbar came or went.
      if (
        pixelRatio() !== ratio ||
        canvas.clientWidth !== boxWidth ||
        canvas.clientHeight !== boxHeight
      ) {
        resize();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      if (stamps.length > 0) {
        trailImg ??= trailSprite(ratio);
        const size = TRAIL_GLOW_RADIUS * 2;
        for (let i = stamps.length - 1; i >= 0; i--) {
          const stamp = stamps[i];
          stamp.life -= dt;
          if (stamp.life <= 0) {
            stamps.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = stamp.life / TRAIL_LIFE;
          ctx.drawImage(
            trailImg,
            stamp.x - TRAIL_GLOW_RADIUS,
            stamp.y - TRAIL_GLOW_RADIUS,
            size,
            size,
          );
        }
      }

      if (finger) {
        if (!finger.down) finger.life -= dt;
        if (finger.life <= 0 || !osuCursorRef.current) {
          finger = null;
        } else {
          cursorImg ??= cursorSprite(ratio);
          const size = CURSOR_GLOW_RADIUS * 2;
          ctx.globalAlpha = finger.life / FINGER_FADE;
          ctx.drawImage(
            cursorImg,
            finger.x - CURSOR_GLOW_RADIUS,
            finger.y - CURSOR_GLOW_RADIUS,
            size,
            size,
          );
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(p.life / p.maxLife, 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      const rings = ringsRef.current;
      if (rings.length > 0) {
        ctx.strokeStyle = accentColor();
        ctx.lineWidth = 1.5;
        for (let i = rings.length - 1; i >= 0; i--) {
          const ring = rings[i];
          ring.life -= dt;
          if (ring.life <= 0) {
            rings.splice(i, 1);
            continue;
          }
          const t = 1 - ring.life / RING_LIFE; // 0 → 1
          // Ease out: quick at first, settling as it fades.
          const radius = 5 + 21 * (1 - (1 - t) * (1 - t));
          ctx.globalAlpha = (1 - t) * 0.75;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("click", onClick);
    };
  }, []);

  // Fire a confetti burst whenever the celebration counter ticks.
  const prevCelebration = useRef<number | null>(null);
  useEffect(() => {
    if (prevCelebration.current === null) {
      prevCelebration.current = celebration;
      return;
    }
    if (celebration === prevCelebration.current) return;
    prevCelebration.current = celebration;
    const cx = window.innerWidth / 2;
    for (let i = 0; i < 120; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 150 + Math.random() * 450;
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * 200,
        y: window.innerHeight * 0.35,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 200,
        life: 1.2 + Math.random() * 0.8,
        maxLife: 2,
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        size: 4 + Math.random() * 4,
        gravity: 500,
      });
    }
  }, [celebration]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        // Display at viewport size; the backing store is scaled by
        // devicePixelRatio in resize(), so without this the canvas element
        // itself would render DPR× larger than the screen.
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 200,
      }}
    />
  );
}
