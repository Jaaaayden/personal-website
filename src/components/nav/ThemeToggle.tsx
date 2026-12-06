"use client";

import { useEffect } from "react";
import {
  THEME_KEY,
  applySavedTheme,
  applyTheme,
  useTheme,
} from "@/lib/useTheme";
import styles from "./Nav.module.css";

export default function ThemeToggle() {
  const theme = useTheme();

  // Keep this page on the saved theme when it changes somewhere else.
  useEffect(() => {
    // The theme was toggled in another tab of the site.
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) applySavedTheme();
    };
    // Something removed or rewrote the attribute on <html>.
    const watcher = new MutationObserver(applySavedTheme);
    watcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    window.addEventListener("storage", onStorage);
    // Back from the back/forward cache, or the tab was in the background.
    window.addEventListener("pageshow", applySavedTheme);
    document.addEventListener("visibilitychange", applySavedTheme);
    return () => {
      watcher.disconnect();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", applySavedTheme);
      document.removeEventListener("visibilitychange", applySavedTheme);
    };
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    // Saved first: the watcher above would otherwise put the old one back.
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    applyTheme(next);
  };

  return (
    <button
      className={styles.themeToggle}
      onClick={toggle}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    >
      <svg
        viewBox="0 0 24 24"
        width="19"
        height="19"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </>
        ) : (
          <path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7Z" />
        )}
      </svg>
    </button>
  );
}
