"use client";

import Image from "next/image";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Project } from "@/content/projects";
import { approach } from "./trackMotion";
import styles from "./tabs.module.css";

type Preview = NonNullable<Project["preview"]>;

/** Gap between the cursor and the photo's nearest corner. */
const OFFSET = 22;
/** Keeps the photo this far from the viewport's edges. */
const EDGE = 12;
const FOLLOW_TAU = 0.1;
const TILT_TAU = 0.16;
const MAX_TILT_DEG = 7;
/** Degrees of lean per px/s of sideways travel. */
const TILT_PER_SPEED = 0.012;

const subscribeNever = () => () => {};

/**
 * A project's picture. With a mouse it floats beside the cursor while the
 * card (this component's closest link) is hovered, trailing a little and
 * leaning into the direction of travel; keyboard focus parks it above the
 * card. Touch screens can't hover, so there a banner-shaped crop of it sits
 * inside the card.
 */
export default function ProjectPreview({ preview }: { preview: Preview }) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  // The floating copy lives in <body>, which only exists in the browser.
  const inBrowser = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  useEffect(() => {
    const card = anchorRef.current?.closest<HTMLElement>("a");
    const float = floatRef.current;
    if (!card || !float) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let tilt = 0;
    let shown = false;
    let raf = 0;
    let lastTick = 0;

    const paint = () => {
      float.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`;
    };

    /** Put the photo's corner by the point, flipping sides at the edges. */
    const aimAt = (pointX: number, pointY: number) => {
      const width = float.offsetWidth;
      const height = float.offsetHeight;
      const right = pointX + OFFSET + width <= window.innerWidth - EDGE;
      const below = pointY + OFFSET + height <= window.innerHeight - EDGE;
      targetX = right ? pointX + OFFSET : pointX - OFFSET - width;
      targetY = below ? pointY + OFFSET : pointY - OFFSET - height;
      targetX = Math.max(EDGE, Math.min(targetX, window.innerWidth - EDGE - width));
      targetY = Math.max(EDGE, Math.min(targetY, window.innerHeight - EDGE - height));
    };

    const tick = (now: number) => {
      const dt = Math.min(Math.max(now - lastTick, 0) / 1000, 0.05);
      lastTick = now;
      const still = reducedMotion.matches;
      const beforeX = x;
      x = approach(x, targetX, dt, still ? 0 : FOLLOW_TAU);
      y = approach(y, targetY, dt, still ? 0 : FOLLOW_TAU);
      const speed = dt > 0 ? (x - beforeX) / dt : 0;
      const lean = Math.max(
        -MAX_TILT_DEG,
        Math.min(MAX_TILT_DEG, speed * TILT_PER_SPEED),
      );
      tilt = still ? 0 : approach(tilt, lean, dt, TILT_TAU);
      paint();
      const settled =
        Math.abs(targetX - x) < 0.1 &&
        Math.abs(targetY - y) < 0.1 &&
        Math.abs(tilt) < 0.05;
      raf = shown && !settled ? requestAnimationFrame(tick) : 0;
    };

    const follow = () => {
      if (raf) return;
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const reveal = () => {
      if (!shown) {
        // Appear in place rather than flying in from wherever it last was.
        x = targetX;
        y = targetY;
        tilt = 0;
        paint();
        shown = true;
        float.dataset.shown = "";
      }
      follow();
    };

    const hide = () => {
      shown = false;
      delete float.dataset.shown;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      aimAt(e.clientX, e.clientY);
      reveal();
    };
    // Keyboard focus: centred above the card, or below it without room.
    const onFocus = () => {
      if (!card.matches(":focus-visible")) return;
      const box = card.getBoundingClientRect();
      const above = box.top - EDGE - float.offsetHeight;
      targetX = Math.max(
        EDGE,
        Math.min(
          box.left + (box.width - float.offsetWidth) / 2,
          window.innerWidth - EDGE - float.offsetWidth,
        ),
      );
      targetY = above >= EDGE ? above : box.bottom + EDGE;
      reveal();
    };

    // Focusing a card can scroll it into view: keep the photo with the card
    // then. Any other scroll leaves the cursor over something else.
    const onScroll = () => {
      if (shown && card.matches(":focus-visible")) onFocus();
      else hide();
    };

    card.addEventListener("pointerenter", onPointerMove);
    card.addEventListener("pointermove", onPointerMove);
    card.addEventListener("pointerleave", hide);
    card.addEventListener("focus", onFocus);
    card.addEventListener("blur", hide);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      card.removeEventListener("pointerenter", onPointerMove);
      card.removeEventListener("pointermove", onPointerMove);
      card.removeEventListener("pointerleave", hide);
      card.removeEventListener("focus", onFocus);
      card.removeEventListener("blur", hide);
      window.removeEventListener("scroll", onScroll);
    };
  }, [inBrowser]);

  const shape = { "--preview-aspect": preview.aspect } as React.CSSProperties;

  return (
    <>
      <span ref={anchorRef} className={styles.previewInline}>
        <span className={styles.previewPhoto} style={shape}>
          <Image
            src={preview.src}
            alt={preview.alt}
            fill
            sizes="(max-width: 640px) 92vw, 460px"
            className={styles.previewImg}
          />
        </span>
        <span className={`${styles.previewCaption} mono`}>
          {preview.caption}
        </span>
      </span>
      {inBrowser &&
        createPortal(
          <div ref={floatRef} className={styles.previewFloat} aria-hidden>
            <span className={styles.previewFigure}>
              <span className={styles.previewPhoto} style={shape}>
                <Image
                  src={preview.src}
                  alt=""
                  fill
                  sizes="280px"
                  className={styles.previewImg}
                />
              </span>
              <span className={`${styles.previewCaption} mono`}>
                {preview.caption}
              </span>
            </span>
          </div>,
          document.body,
        )}
    </>
  );
}
