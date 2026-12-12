"use client";

import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import type { GalleryItem } from "@/content/gallery";
import {
  PAN_SCALE,
  clampOffset,
  dragGain,
  dragStep,
  panShift,
  releaseSpeed,
  springStep,
  touchRelease,
  type TouchSample,
} from "./trackMotion";
import styles from "./tabs.module.css";

const PLACEHOLDER_COUNT = 8;
/** Spring smoothing time: settles in about 1.2s, a long unhurried glide. */
const GLIDE_SMOOTH = 0.36;
/** A trackpad swipe expects the strip to keep up with it. */
const WHEEL_SMOOTH = 0.1;
/** Seconds of the release speed a mouse drag keeps travelling for. */
const FLING_MOUSE = 0.12;
/** A mouse that stopped this long before letting go isn't a fling. */
const FLING_STALE_MS = 80;
/** The furthest one mouse fling carries the track, in viewport widths. */
const FLING_MAX_VIEWPORTS = 0.6;
const MIN_SAMPLE_MS = 8;
const EDGE_FADE_PX = 48;
const CLICK_DRAG_THRESHOLD_PX = 6;
const WHEEL_LINE_PX = 32;

interface GalleryTrackProps {
  items: GalleryItem[];
  emptyHint: string;
}

interface Frame {
  left: number;
  width: number;
  pan: HTMLElement;
}

/**
 * Draggable photo strip. Dragging (or a sideways swipe / shift+wheel) sets a
 * target the strip eases toward, and every photo slides inside its frame
 * according to where the frame sits on screen. Both moves are transforms
 * driven from one animation frame loop that stops once the strip is at rest.
 *
 * Touch moves like an iPhone scroll view instead: the strip sticks to the
 * finger, a gentle swipe steps one photo, a quick flick sweeps the strip,
 * and the ends give and spring back (touchRelease in trackMotion.ts).
 */
export default function GalleryTrack({ items, emptyHint }: GalleryTrackProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = 0;
    let speed = 0; // px/s the strip is travelling at
    let target = 0;
    let smooth = GLIDE_SMOOTH;
    let fadeLeft = -1;
    let fadeRight = -1;
    let overflow = 0;
    let viewportWidth = 0;
    let frames: Frame[] = [];
    let raf = 0;
    let lastTick = 0;
    let dragged = false;
    /** Moved by touch: may travel past its ends and spring back. */
    let elastic = false;
    /** The fold's CSS zoom: screen px per px of the strip's own layout. */
    let zoom = 1;
    /** Detaches the drag in progress, if any. */
    let endDrag: (() => void) | null = null;

    const paint = () => {
      track.style.transform = `translate3d(${current}px, 0, 0)`;
      for (const frame of frames) {
        const shift = panShift(frame.left + current, frame.width, viewportWidth);
        frame.pan.style.transform = `translate3d(${shift}px, 0, 0)`;
      }
      // Fade whichever edge still has photos beyond it. Mid-track neither
      // changes, and writing them anyway would restyle the strip each frame.
      const left = Math.round(Math.max(0, Math.min(EDGE_FADE_PX, -current)));
      const right = Math.round(
        Math.max(0, Math.min(EDGE_FADE_PX, overflow + current)),
      );
      if (left !== fadeLeft) {
        fadeLeft = left;
        viewport.style.setProperty("--fade-left", `${left}px`);
      }
      if (right !== fadeRight) {
        fadeRight = right;
        viewport.style.setProperty("--fade-right", `${right}px`);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(Math.max(now - lastTick, 0) / 1000, 0.05);
      lastTick = now;
      [current, speed] = springStep(
        current,
        speed,
        target,
        dt,
        reducedMotion.matches ? 0 : smooth,
      );
      // A mouse fling can carry the spring a hair past an end of the track.
      const inBounds = clampOffset(current, overflow);
      if (!elastic && inBounds !== current) {
        current = inBounds;
        speed = 0;
      }
      if (Math.abs(target - current) < 0.05 && Math.abs(speed) < 2) {
        current = target;
        speed = 0;
      }
      paint();
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };

    const run = () => {
      if (raf) return;
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const moveTo = (next: number, nextSmooth: number) => {
      target = clampOffset(next, overflow);
      smooth = nextSmooth;
      if (target !== current) run();
    };

    const measure = () => {
      viewportWidth = viewport.clientWidth;
      zoom =
        viewport.offsetWidth > 0
          ? viewport.getBoundingClientRect().width / viewport.offsetWidth || 1
          : 1;
      overflow = Math.max(track.offsetWidth - viewportWidth, 0);
      frames = Array.from(
        track.querySelectorAll<HTMLElement>("[data-pan]"),
        (pan) => {
          const tile = pan.parentElement as HTMLElement;
          return { left: tile.offsetLeft, width: tile.offsetWidth, pan };
        },
      );
      target = clampOffset(target, overflow);
      current = clampOffset(current, overflow);
      paint();
    };

    const onPointerDown = (down: PointerEvent) => {
      if (down.pointerType === "mouse" && down.button !== 0) return;
      // A second finger takes the strip over, wherever the first left it.
      const takenOver = endDrag !== null;
      endDrag?.();
      // Pressing a strip that is still gliding stops it where it is. That
      // press was a catch, not a click on the photo under it.
      const caught = Math.abs(target - current) > 1;
      if (caught) {
        target = current;
        speed = 0;
      }
      dragged = caught || takenOver;
      elastic = down.pointerType !== "mouse";
      if (elastic) trackTouch(down);
      else trackMouse(down);
    };

    /** Calls back for one pointer until it lifts or the browser takes it. */
    const follow = (
      down: PointerEvent,
      onMove: (move: PointerEvent) => void,
      onEnd: (up: PointerEvent) => void,
    ) => {
      const move = (e: PointerEvent) => {
        if (e.pointerId === down.pointerId) onMove(e);
      };
      const end = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        endDrag?.();
        onEnd(e);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      endDrag = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        endDrag = null;
      };
    };

    const trackTouch = (down: PointerEvent) => {
      const from = current;
      const samples: TouchSample[] = [];

      const onMove = (move: PointerEvent) => {
        const x = move.clientX / zoom;
        // The first move can arrive several px late, after the browser has
        // decided this isn't a page scroll. Start from it, so nothing jumps.
        const last = samples.at(-1);
        samples.push({ x, at: move.timeStamp });
        if (Math.abs(x - down.clientX / zoom) > CLICK_DRAG_THRESHOLD_PX) {
          dragged = true;
        }
        if (!last) return;
        target = dragStep(target, x - last.x, overflow, viewportWidth);
        smooth = 0;
        run();
      };
      const onEnd = (up: PointerEvent) => {
        if (!dragged && target === from) return; // a tap
        // A cancel means the browser took the gesture over to scroll the page.
        const swiped = dragged && up.type === "pointerup";
        const lifted = swiped ? releaseSpeed(samples, up.timeStamp) : 0;
        const release = touchRelease(
          from,
          target,
          lifted,
          frames.map((frame) => frame.left),
          overflow,
        );
        current = target;
        speed = lifted;
        target = release.target;
        smooth = release.smooth;
        run();
      };
      follow(down, onMove, onEnd);
    };

    const trackMouse = (down: PointerEvent) => {
      const gain = dragGain(overflow, viewportWidth);
      const from = current;
      let velocity = 0;
      let lastX = down.clientX;
      let lastAt = down.timeStamp;

      const onMove = (move: PointerEvent) => {
        // Pointer positions are in screen px; the strip moves in its own.
        const delta = (move.clientX - down.clientX) / zoom;
        if (Math.abs(delta) > CLICK_DRAG_THRESHOLD_PX) dragged = true;
        // Two events a hair apart would read as an absurd speed.
        const dt = Math.max(move.timeStamp - lastAt, MIN_SAMPLE_MS) / 1000;
        velocity += ((move.clientX - lastX) / zoom / dt - velocity) * 0.35;
        lastX = move.clientX;
        lastAt = move.timeStamp;
        moveTo(from + delta * gain, GLIDE_SMOOTH);
      };
      const onEnd = (up: PointerEvent) => {
        const flung = dragged && up.timeStamp - lastAt < FLING_STALE_MS;
        const reach = viewportWidth * FLING_MAX_VIEWPORTS;
        const carry = flung
          ? Math.max(
              -reach,
              Math.min(reach, velocity * gain * FLING_MOUSE),
            )
          : 0;
        moveTo(target + carry, GLIDE_SMOOTH);
      };
      follow(down, onMove, onEnd);
    };

    // A real drag shouldn't open the photo the pointer happened to land on.
    // Only the click that ends that drag, though: not a later Enter key
    // (a click with no pointer behind it, `detail` 0).
    const onClick = (e: MouseEvent) => {
      if (dragged && e.detail !== 0) e.preventDefault();
      dragged = false;
    };

    // Sideways trackpad swipes and shift+wheel move the strip; plain
    // vertical scrolling is left to the page.
    const onWheel = (e: WheelEvent) => {
      const sideways = e.deltaX !== 0 ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      const vertical = e.shiftKey ? 0 : e.deltaY;
      if (Math.abs(sideways) <= Math.abs(vertical)) return;
      const px = e.deltaMode === 1 ? sideways * WHEEL_LINE_PX : sideways;
      const next = clampOffset(target - px / zoom, overflow);
      if (next === target) return; // at an end: let the browser have it
      e.preventDefault();
      moveTo(next, WHEEL_SMOOTH);
    };

    // Tabbing to a photo that is off screen brings it into view.
    const onFocusIn = (e: FocusEvent) => {
      const item = (e.target as HTMLElement).closest<HTMLElement>("a");
      if (!item || !item.matches(":focus-visible")) return;
      const left = item.offsetLeft;
      const right = left + item.offsetWidth;
      if (left + target < 0) moveTo(-left, GLIDE_SMOOTH);
      else if (right + target > viewportWidth) {
        moveTo(viewportWidth - right, GLIDE_SMOOTH);
      }
    };
    // Browsers without `overflow: clip` scroll the box to a focused photo.
    const onScroll = () => {
      viewport.scrollLeft = 0;
    };

    // Photos further along the strip load lazily; fetch them all once the
    // strip is nearly on screen, so none pops in halfway through a drag.
    const nearby = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        nearby.disconnect();
        for (const img of track.querySelectorAll("img")) img.loading = "eager";
      },
      { rootMargin: "300px 0px" },
    );
    nearby.observe(viewport);

    measure();
    const resizes = new ResizeObserver(measure);
    resizes.observe(viewport);
    resizes.observe(track);
    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("click", onClick, true);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("focusin", onFocusIn);
    viewport.addEventListener("scroll", onScroll);

    return () => {
      cancelAnimationFrame(raf);
      endDrag?.();
      nearby.disconnect();
      resizes.disconnect();
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("click", onClick, true);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("focusin", onFocusIn);
      viewport.removeEventListener("scroll", onScroll);
    };
  }, [items]);

  return (
    <div ref={viewportRef} className={styles.trackViewport}>
      <div
        ref={trackRef}
        className={styles.track}
        style={{ "--pan-scale": PAN_SCALE } as React.CSSProperties}
      >
        {items.map((item) => (
          <a
            key={item.src}
            href={item.src}
            target="_blank"
            rel="noreferrer"
            draggable={false}
            className={`${styles.galleryItem} ${styles.trackItem} ${
              item.wide ? styles.trackItemWide : ""
            }`}
          >
            <span className={`card ${styles.trackTile}`}>
              <span data-pan className={styles.trackPan}>
                <Image
                  src={item.src}
                  alt={item.caption}
                  fill
                  sizes={
                    item.wide
                      ? "(max-width: 640px) 90vw, 520px"
                      : "(max-width: 640px) 56vw, 325px"
                  }
                  draggable={false}
                  className={styles.trackImg}
                />
              </span>
            </span>
            <span className={`${styles.galleryCaption} mono text-dim`}>
              {item.caption}
            </span>
          </a>
        ))}
        {items.length === 0 &&
          Array.from({ length: PLACEHOLDER_COUNT }, (_, i) => (
            <div key={i} className={`${styles.galleryItem} ${styles.trackItem}`}>
              <span
                className={`card ${styles.trackTile} ${styles.galleryEmpty}`}
              >
                <span aria-hidden>{emptyHint}</span>
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
