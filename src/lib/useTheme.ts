"use client";

import { useSyncExternalStore } from "react";

export const THEME_KEY = "jl-theme";
export const THEME_EVENT = "jl-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  return () => window.removeEventListener(THEME_EVENT, callback);
}

function getTheme(): "dark" | "light" {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * Set the theme on the page and tell every `useTheme` reader.
 *
 * Transitions are switched off for the moment of the change. Safari's
 * engine (which every iPhone browser uses) can leave an element that is
 * fading a colour stuck on the old theme when the variables behind that
 * colour change, so part of the page stays dark while the rest turns light.
 * With no fade in progress there is nothing to get stuck, and the whole
 * page changes in one step.
 */
export function applyTheme(theme: "dark" | "light"): void {
  const still = document.createElement("style");
  still.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.append(still);
  document.documentElement.dataset.theme = theme;
  // Reading a computed style makes the browser apply the new theme now,
  // while transitions are still off.
  void getComputedStyle(document.body).color;
  setTimeout(() => still.remove(), 1);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * True while the visitor's latest choice could not be saved (storage full,
 * or writes blocked). What storage holds is then older than what the page
 * shows, so the page must not be pulled back to it.
 */
let unsaved = false;

/** The visitor picked a theme: save it, then show it. */
export function chooseTheme(theme: "dark" | "light"): void {
  // Saved first: applySavedTheme would otherwise put the old one back.
  try {
    localStorage.setItem(THEME_KEY, theme);
    unsaved = false;
  } catch {
    unsaved = true;
  }
  applyTheme(theme);
}

/**
 * Bring the page in line with the saved choice, if it has drifted: another
 * browser tab changed the theme, the page came back from the back/forward
 * cache, or something stripped the attribute from <html>. Does nothing when
 * no choice was ever saved or storage is blocked.
 */
export function applySavedTheme(): void {
  if (unsaved) return;
  let saved: string | null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    return;
  }
  if ((saved === "light" || saved === "dark") && saved !== getTheme()) {
    applyTheme(saved);
  }
}

/** Current site theme; re-renders on toggle. Server-renders as "dark". */
export function useTheme(): "dark" | "light" {
  return useSyncExternalStore(subscribe, getTheme, () => "dark");
}
