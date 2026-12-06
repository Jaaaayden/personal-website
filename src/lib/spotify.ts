const TOKEN_URL = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_URL =
  "https://api.spotify.com/v1/me/player/currently-playing";
const RECENTLY_PLAYED_URL =
  "https://api.spotify.com/v1/me/player/recently-played?limit=1";

export interface SpotifyTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArt: string | null;
  url: string;
}

export type NowPlayingPayload =
  | { status: "playing"; track: SpotifyTrack }
  /** `playedAt` is when the track finished or was paused, as an ISO time. */
  | { status: "recent"; track: SpotifyTrack; playedAt?: string }
  | { status: "off" };

/** Access token cached per warm server instance ('use cache' can't live in a
 *  route handler, and a module variable is all this needs anyway). */
let tokenCache: { token: string; expiresAt: number } | null = null;

function isConfigured(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID &&
      process.env.SPOTIFY_CLIENT_SECRET &&
      process.env.SPOTIFY_REFRESH_TOKEN
  );
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now()) {
    return tokenCache.token;
  }

  const basic = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: process.env.SPOTIFY_REFRESH_TOKEN!,
    }),
  });
  if (!res.ok) {
    throw new Error(`spotify token request failed: ${res.status}`);
  }

  const data: { access_token: string; expires_in: number } = await res.json();
  tokenCache = {
    token: data.access_token,
    // Refresh a minute early so we never send an expiring token.
    expiresAt: Date.now() + data.expires_in * 1000 - 60_000,
  };
  return tokenCache.token;
}

/* Just the fields we read from Spotify's track object. */
interface TrackJson {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string; width: number }[] };
  external_urls: { spotify: string };
}

function toTrack(item: TrackJson): SpotifyTrack {
  // Smallest image that's still >= 64px, else whatever is last (smallest).
  const images = [...item.album.images].sort((a, b) => a.width - b.width);
  const art = images.find((img) => img.width >= 64) ?? images[images.length - 1];
  return {
    id: item.id,
    title: item.name,
    artist: item.artists.map((a) => a.name).join(", "),
    album: item.album.name,
    albumArt: art?.url ?? null,
    url: item.external_urls.spotify,
  };
}

/** A track and when it was last heard, in ms since the epoch. */
export interface Heard {
  track: SpotifyTrack;
  at: number;
}

/**
 * The last thing listened to. Spotify only adds a song to "recently played"
 * once it finishes, so a song paused halfway is in neither list: it is the
 * player's current item, not playing. Whichever of the two is newer wins.
 */
export function lastHeard(paused: Heard | null, finished: Heard | null): Heard | null {
  if (!paused) return finished;
  if (!finished) return paused;
  return finished.at > paused.at ? finished : paused;
}

async function apiGet(url: string, token: string): Promise<Response> {
  return fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

/** Every open tab polls, and nothing in front of the app caches responses,
 *  so share one lookup per window. Caching the promise (not the result) also
 *  folds concurrent requests into a single upstream call. */
const NOW_PLAYING_TTL_MS = 25_000;
let nowPlayingCache: {
  payload: Promise<NowPlayingPayload>;
  expiresAt: number;
} | null = null;

export function getNowPlaying(): Promise<NowPlayingPayload> {
  if (!isConfigured()) return Promise.resolve({ status: "off" });

  if (!nowPlayingCache || nowPlayingCache.expiresAt <= Date.now()) {
    // fetchNowPlaying never rejects, so a cached promise can't poison the cache.
    nowPlayingCache = {
      payload: fetchNowPlaying(),
      expiresAt: Date.now() + NOW_PLAYING_TTL_MS,
    };
  }
  return nowPlayingCache.payload;
}

async function fetchNowPlaying(): Promise<NowPlayingPayload> {
  try {
    let token = await getAccessToken();

    let res = await apiGet(NOW_PLAYING_URL, token);
    if (res.status === 401) {
      // Stale token (e.g. revoked mid-cache) — refresh once and retry.
      tokenCache = null;
      token = await getAccessToken();
      res = await apiGet(NOW_PLAYING_URL, token);
    }

    let paused: Heard | null = null;
    if (res.ok && res.status !== 204) {
      const data: {
        is_playing: boolean;
        currently_playing_type: string;
        item: TrackJson | null;
        /** When playback last changed state (played, paused, skipped), ms. */
        timestamp?: number;
      } = await res.json();
      if (data.currently_playing_type === "track" && data.item) {
        if (data.is_playing) {
          return { status: "playing", track: toTrack(data.item) };
        }
        if (data.timestamp) {
          paused = { track: toTrack(data.item), at: data.timestamp };
        }
      }
    }

    // Nothing playing (204, paused, or a podcast) — fall back to last heard.
    let finished: Heard | null = null;
    const recent = await apiGet(RECENTLY_PLAYED_URL, token);
    if (recent.ok) {
      const data: { items: { track: TrackJson; played_at?: string }[] } =
        await recent.json();
      if (data.items.length > 0) {
        const [last] = data.items;
        // An unreadable time sorts as oldest, so a paused track still wins.
        finished = {
          track: toTrack(last.track),
          at: Date.parse(last.played_at ?? "") || 0,
        };
      }
    }
    const last = lastHeard(paused, finished);
    if (last) {
      return {
        status: "recent",
        track: last.track,
        playedAt: last.at > 0 ? new Date(last.at).toISOString() : undefined,
      };
    }
  } catch (error) {
    console.error("spotify now-playing lookup failed:", error);
  }

  return { status: "off" };
}
