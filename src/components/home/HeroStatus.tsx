"use client";

import { useSyncExternalStore } from "react";
import { guessActivity, homeTime } from "@/lib/status";
import styles from "@/app/page.module.css";

/** Re-render on the minute; the clock only shows minutes. */
function subscribe(onTick: () => void) {
  const id = window.setInterval(onTick, 15_000);
  return () => clearInterval(id);
}

/** The current minute, so the snapshot is stable between ticks. */
const currentMinute = () => Math.floor(Date.now() / 60_000);

/**
 * "● 3:42 pm in los angeles · probably coding". The server can't know the
 * time the page will be read at, so it renders an empty line of the same
 * height and the browser fills it in.
 */
export default function HeroStatus() {
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  const now = minute === null ? null : homeTime(new Date(minute * 60_000));

  return (
    <p
      className={`${styles.heroStatus} mono rise`}
      style={{ "--rise": 2 } as React.CSSProperties}
    >
      {now && (
        <>
          <span className={styles.heroStatusDot} aria-hidden />
          <span>{now.clock} in los angeles</span>
          <span className={styles.heroStatusSep} aria-hidden>
            ·
          </span>
          <span>{guessActivity(now.hour)}</span>
        </>
      )}
    </p>
  );
}
