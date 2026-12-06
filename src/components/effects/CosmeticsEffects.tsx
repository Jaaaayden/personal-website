"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/store/gameStore";
import {
  CURSOR_GLOW_RADIUS,
  TRAIL_GLOW_RADIUS,
  TRAIL_LIFE,
  type Point,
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
 * overlay canvas for the click rings, the osu! cursor (which replaces the
 * mouse pointer while equipped) and the win confetti.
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

  // globals.css hides the real pointer while <html data-osu-cursor> is set.
  // The loop below sets it on the first mouse move, once it knows where to
  // draw the replacement; this clears it when the cursor is unequipped.
  useEffect(() => {
    osuCursorRef.current = cursorTrail;
    return () => {
      delete document.documentElement.dataset.osuCursor;
    };
  }, [cursorTrail]);

  // One rAF loop drives the cursor, its trail, the rings and the confetti.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cursorImg: HTMLCanvasElement | null = null;
    let trailImg: HTMLCanvasElement | null = null;
    const resize = () => {
      canvas.width = window.innerWidth * devicePixelRatio;
      canvas.height = window.innerHeight * devicePixelRatio;
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      // Redrawn at the new pixel ratio the next time they're needed.
      cursorImg = null;
      trailImg = null;
    };
    resize();
    window.addEventListener("resize", resize);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // The same test globals.css uses to hide the real pointer.
    const finePointer = window.matchMedia("(pointer: fine)");
    const stamps: Stamp[] = [];
    /** Where the mouse is, or null while it's off the page. */
    let cursor: Point | null = null;
    let carried = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const next = { x: e.clientX, y: e.clientY };
      const osu = osuCursorRef.current && finePointer.matches;
      if (osu) document.documentElement.dataset.osuCursor = "";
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
    // The mouse left the window, or went into an embedded player that keeps
    // its own pointer: don't leave a cursor stuck where it was last seen.
    const onLeave = () => {
      cursor = null;
    };
    const onOver = (e: PointerEvent) => {
      if (e.target instanceof HTMLIFrameElement) cursor = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerover", onOver);
    document.documentElement.addEventListener("pointerleave", onLeave);

    const onDown = (e: PointerEvent) => {
      if (reducedMotion.matches) return;
      // Not inside a game: the boards have their own feedback.
      if (e.target instanceof Element && e.target.closest('[role="dialog"]')) {
        return;
      }
      ringsRef.current.push({ x: e.clientX, y: e.clientY, life: RING_LIFE });
    };
    window.addEventListener("pointerdown", onDown);

    let last = performance.now();
    let painted = false;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      rafRef.current = requestAnimationFrame(tick);
      const particles = particlesRef.current;
      const showCursor =
        osuCursorRef.current && finePointer.matches && cursor !== null;
      const busy =
        showCursor ||
        stamps.length > 0 ||
        particles.length > 0 ||
        ringsRef.current.length > 0;
      // Nothing to draw and nothing left over from the last frame: leave the
      // canvas alone, so an idle page isn't repainting a full-screen layer.
      if (!busy && !painted) return;
      painted = busy;
      // Wipe the whole bitmap and set the scale every frame, in case the
      // browser handed the canvas back with its state reset.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

      if (stamps.length > 0) {
        trailImg ??= trailSprite(devicePixelRatio);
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
      // Last, so the cursor sits over everything else on the canvas.
      if (showCursor && cursor) {
        cursorImg ??= cursorSprite(devicePixelRatio);
        const size = CURSOR_GLOW_RADIUS * 2;
        ctx.drawImage(
          cursorImg,
          cursor.x - CURSOR_GLOW_RADIUS,
          cursor.y - CURSOR_GLOW_RADIUS,
          size,
          size,
        );
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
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
