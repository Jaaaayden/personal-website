"use client";

import { useEffect, useState } from "react";
import type { NowPlayingPayload } from "@/lib/spotify";
import { timeAgo } from "@/lib/timeAgo";
import SpotifyEmbed from "./SpotifyEmbed";

const POLL_MS = 45_000;

/**
 * Live "now playing" embed fed by /api/spotify/now-playing. Renders nothing
 * until the first fetch lands, and nothing at all when Spotify isn't
 * configured — the static songs grid carries the section either way.
 */
export default function NowPlaying() {
  const [payload, setPayload] = useState<NowPlayingPayload | null>(null);
  // Refreshed on every poll, so "last played · 5m ago" keeps counting even
  // while the track (and so the payload object) stays the same.
  const [now, setNow] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let interval: number | undefined;

    const poll = async () => {
      try {
        const res = await fetch("/api/spotify/now-playing");
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data: NowPlayingPayload = await res.json();
        if (!cancelled) {
          setNow(Date.now());
          // Keep the previous object when nothing changed. (A new one with
          // the same track doesn't reload the player either: its address
          // only depends on the track.)
          setPayload((prev) => {
            const playedAt = (p: NowPlayingPayload) =>
              p.status === "recent" ? p.playedAt : undefined;
            if (
              prev?.status === data.status &&
              prev.status !== "off" &&
              data.status !== "off" &&
              prev.track.id === data.track.id &&
              playedAt(prev) === playedAt(data)
            ) {
              return prev;
            }
            return data;
          });
        }
      } catch {
        // One failed check keeps whatever is showing: dropping the player
        // would stop a preview mid-song and rebuild it on the next poll.
        if (!cancelled) setPayload((prev) => prev ?? { status: "off" });
      }
    };

    const start = () => {
      poll();
      interval = window.setInterval(poll, POLL_MS);
    };
    const stop = () => window.clearInterval(interval);

    // No point polling a hidden tab; refresh immediately on return.
    const onVisibility = () => {
      stop();
      if (document.visibilityState === "visible") start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!payload || payload.status === "off") return null;

  const { track } = payload;
  const playing = payload.status === "playing";
  const ago =
    payload.status === "recent" && payload.playedAt
      ? timeAgo(payload.playedAt, now)
      : "";

  return (
    <SpotifyEmbed
      trackId={track.id}
      title={`${track.title} — ${track.artist}`}
      label={
        playing ? "listening to now" : ago ? `last played · ${ago}` : "last played"
      }
    />
  );
}
