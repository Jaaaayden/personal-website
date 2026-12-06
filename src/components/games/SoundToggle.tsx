"use client";

import { useSyncExternalStore } from "react";
import { isMuted, playSfx, setMuted, subscribeMuted } from "@/lib/sfx";
import styles from "./games.module.css";

/** Speaker button in a game's title bar: turns the sound effects on or off. */
export default function SoundToggle() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);

  const toggle = () => {
    setMuted(!muted);
    // Turning sound on answers with a sound, so you know it worked.
    if (muted) playSfx("select");
  };

  return (
    <button
      className={styles.soundToggle}
      onClick={toggle}
      aria-pressed={!muted}
      aria-label="Sound effects"
      title={muted ? "sound off" : "sound on"}
    >
      <svg
        viewBox="0 0 24 24"
        width="17"
        height="17"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
        {muted ? (
          <path d="m16 9.5 5 5m0-5-5 5" />
        ) : (
          <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />
        )}
      </svg>
    </button>
  );
}
