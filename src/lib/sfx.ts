/**
 * The arcade's sound effects, synthesized with Web Audio so there are no
 * audio files to load. Each effect is a few short notes. Muting is saved in
 * localStorage and shared by every game.
 */

export type SfxName =
  | "select"
  | "deselect"
  | "play"
  | "pass"
  | "drop"
  | "bounce"
  | "wall"
  | "point"
  | "win"
  | "lose";

export interface SfxNote {
  /** Pitch in Hz, sliding to `to` over the note when that is set. */
  freq: number;
  to?: number;
  /** Seconds after the effect starts. */
  at: number;
  /** Seconds the note lasts. */
  dur: number;
  wave: OscillatorType;
  /** Peak volume, 0 to 1. Kept low: these sit under whatever is playing. */
  gain: number;
}

const arpeggio = (
  freqs: number[],
  step: number,
  dur: number,
  gain: number
): SfxNote[] =>
  freqs.map((freq, i) => ({ freq, at: i * step, dur, wave: "triangle", gain }));

export const SFX: Record<SfxName, SfxNote[]> = {
  // picking a card up, and putting it back
  select: [{ freq: 660, at: 0, dur: 0.05, wave: "triangle", gain: 0.09 }],
  deselect: [{ freq: 440, at: 0, dur: 0.05, wave: "triangle", gain: 0.07 }],
  // cards slapped on the table
  play: [
    { freq: 240, to: 120, at: 0, dur: 0.09, wave: "square", gain: 0.06 },
    { freq: 900, at: 0, dur: 0.03, wave: "triangle", gain: 0.05 },
  ],
  pass: [{ freq: 300, to: 190, at: 0, dur: 0.13, wave: "sine", gain: 0.09 }],
  // a connect four piece landing
  drop: [{ freq: 190, to: 90, at: 0, dur: 0.11, wave: "sine", gain: 0.14 }],
  // pong: paddle, wall, a point scored
  bounce: [{ freq: 480, at: 0, dur: 0.045, wave: "square", gain: 0.06 }],
  wall: [{ freq: 240, at: 0, dur: 0.04, wave: "square", gain: 0.05 }],
  point: [{ freq: 520, to: 260, at: 0, dur: 0.22, wave: "triangle", gain: 0.09 }],
  win: arpeggio([523, 659, 784, 1047], 0.09, 0.16, 0.1),
  lose: arpeggio([392, 330, 262], 0.13, 0.2, 0.09),
};

const STORAGE_KEY = "jl-sound";
const listeners = new Set<() => void>();
let muted: boolean | null = null;
let audio: AudioContext | null = null;

export function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(STORAGE_KEY) === "off";
    } catch {
      muted = false; // storage blocked: sound stays on for this visit
    }
  }
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? "off" : "on");
  } catch {
    // Not saved; it still applies until the page is closed.
  }
  for (const listener of listeners) listener();
}

/** For useSyncExternalStore: re-render when the mute setting changes. */
export function subscribeMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Start the audio engine ahead of the first effect. Opening the sound
 * device can take a moment; doing it when a game opens keeps that pause off
 * the first card or paddle hit. Needs to be called from a click or key press.
 */
export function primeSfx(): void {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    // No sound is fine.
  }
}

/**
 * Play an effect, `delaySeconds` from now. Does nothing when muted or where
 * Web Audio is missing. Browsers only let sound start after the visitor has
 * clicked or pressed something, which every game here needs first anyway.
 */
export function playSfx(name: SfxName, delaySeconds = 0): void {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const start = audio.currentTime + delaySeconds;
    for (const note of SFX[name]) {
      const from = start + note.at;
      const osc = audio.createOscillator();
      const volume = audio.createGain();
      osc.type = note.wave;
      osc.frequency.setValueAtTime(note.freq, from);
      if (note.to) {
        osc.frequency.exponentialRampToValueAtTime(note.to, from + note.dur);
      }
      // A quick fade in and out, so notes don't click.
      volume.gain.setValueAtTime(0.0001, from);
      volume.gain.exponentialRampToValueAtTime(note.gain, from + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, from + note.dur);
      osc.connect(volume).connect(audio.destination);
      osc.start(from);
      osc.stop(from + note.dur + 0.02);
    }
  } catch {
    // No sound is fine; the games don't depend on it.
  }
}
