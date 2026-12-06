"use client";

import { useEffect, useState } from "react";
import Loader from "./Loader";
import { ACTIVE_LOADER, type LoaderId } from "./loaders";
import styles from "./LoadingScreen.module.css";

/** Never blink: hold at least this long. ~4 beats of the orbit loader. */
const MIN_VISIBLE_MS = 1000;
export const FADE_MS = 400; // must match the transition in the CSS
const MAX_WAIT_MS = 4000; // failsafe: hide even if 'load' never fires

/** The full-viewport cover itself; `leaving` fades it out over FADE_MS. */
export function LoaderOverlay({
  id = ACTIVE_LOADER,
  leaving = false,
}: {
  id?: LoaderId;
  leaving?: boolean;
}) {
  return (
    <div
      className={`${styles.overlay} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-label="loading"
    >
      <Loader id={id} />
    </div>
  );
}

/**
 * Full-viewport loader shown from the first server-rendered paint until the
 * window finishes loading. Rendered in the server HTML so it covers the
 * hydration window; all hiding happens client-side. Without JS it would
 * persist, which is acceptable — the whole site is client-driven anyway.
 *
 * As it starts to fade it sets <html data-ready>, which is the cue for the
 * page's entrance animations (see globals.css).
 */
export default function LoadingScreen() {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const timers: number[] = [];
    let hidden = false;

    const hide = () => {
      if (hidden) return;
      hidden = true;
      const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - start));
      timers.push(
        window.setTimeout(() => {
          document.documentElement.dataset.ready = "";
          setLeaving(true);
          timers.push(window.setTimeout(() => setGone(true), FADE_MS));
        }, wait)
      );
    };

    if (document.readyState === "complete") hide();
    else window.addEventListener("load", hide, { once: true });
    timers.push(window.setTimeout(hide, MAX_WAIT_MS));

    return () => {
      window.removeEventListener("load", hide);
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  if (gone) return null;

  return <LoaderOverlay leaving={leaving} />;
}
