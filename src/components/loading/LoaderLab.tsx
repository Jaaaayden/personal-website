"use client";

import { useEffect, useState } from "react";
import Loader from "./Loader";
import { FADE_MS, LoaderOverlay } from "./LoadingScreen";
import { ACTIVE_LOADER, LOADERS, type LoaderId } from "./loaders";
import styles from "./LoaderLab.module.css";

/** How long a full-screen preview holds before fading, like a slow page load. */
const PREVIEW_MS = 2600;

/** Every loading animation side by side, each playable as the real overlay. */
export default function LoaderLab() {
  const [preview, setPreview] = useState<{ id: LoaderId; leaving: boolean } | null>(
    null
  );
  const previewId = preview?.id;

  useEffect(() => {
    if (!previewId) return;
    const fade = window.setTimeout(
      () => setPreview((p) => p && { ...p, leaving: true }),
      PREVIEW_MS
    );
    const done = window.setTimeout(() => setPreview(null), PREVIEW_MS + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [previewId]);

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>loaders</h1>
        <p className="text-dim">
          every loading animation this site has tried on. the live one is set by{" "}
          <code className="mono">ACTIVE_LOADER</code> in{" "}
          <code className="mono">src/components/loading/loaders.ts</code>.
        </p>
      </header>

      <ul className={styles.grid}>
        {LOADERS.map((loader) => (
          <li key={loader.id} className={`card ${styles.tile}`}>
            <div className={styles.stage}>
              <Loader id={loader.id} />
            </div>
            <div className={styles.meta}>
              <h2 className={styles.name}>
                {loader.name}
                {loader.id === ACTIVE_LOADER && (
                  <span className={`${styles.live} mono`}>live</span>
                )}
              </h2>
              <p className={styles.blurb}>{loader.blurb}</p>
              <button
                className="btn"
                onClick={() => setPreview({ id: loader.id, leaving: false })}
              >
                ▶ play full screen
              </button>
            </div>
          </li>
        ))}
      </ul>

      {preview && <LoaderOverlay id={preview.id} leaving={preview.leaving} />}
    </main>
  );
}
