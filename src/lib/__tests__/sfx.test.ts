import { afterEach, describe, expect, it, vi } from "vitest";
import { SFX, type SfxName } from "../sfx";

describe("SFX", () => {
  const names = Object.keys(SFX) as SfxName[];

  it("gives every effect at least one note", () => {
    for (const name of names) expect(SFX[name].length).toBeGreaterThan(0);
  });

  it("keeps every effect short and quiet", () => {
    for (const name of names) {
      const length = Math.max(...SFX[name].map((n) => n.at + n.dur));
      expect(length).toBeLessThan(0.7);
      for (const note of SFX[name]) {
        expect(note.gain).toBeGreaterThan(0);
        expect(note.gain).toBeLessThanOrEqual(0.15);
        expect(note.dur).toBeGreaterThan(0.008); // longer than the fade in
        expect(note.freq).toBeGreaterThan(40);
      }
    }
  });

  it("rises for a win and falls for a loss", () => {
    const pitches = (name: SfxName) => SFX[name].map((n) => n.freq);
    expect(pitches("win")).toEqual([...pitches("win")].sort((a, b) => a - b));
    expect(pitches("lose")).toEqual([...pitches("lose")].sort((a, b) => b - a));
  });
});

/** A stand-in for the browser's audio engine that records what was asked. */
function fakeBrowser(state: string, name = "AudioContext") {
  const made: Array<{ state: string; resumes: number; oscillators: number }> =
    [];
  const taps = new Map<string, () => void>();
  class FakeEngine {
    state = state;
    currentTime = 0;
    destination = {};
    resumes = 0;
    oscillators = 0;
    constructor() {
      made.push(this);
    }
    resume() {
      this.resumes++;
      this.state = "running";
      return Promise.resolve();
    }
    createOscillator() {
      this.oscillators++;
      const param = {
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return {
        type: "sine",
        frequency: param,
        connect: <T>(node: T) => node,
        start() {},
        stop() {},
      };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect: <T>(node: T) => node,
      };
    }
    createBuffer() {
      return {};
    }
    createBufferSource() {
      return { buffer: null, connect() {}, start() {} };
    }
  }
  vi.stubGlobal("window", {
    [name]: FakeEngine,
    addEventListener: (type: string, listener: () => void) =>
      taps.set(type, listener),
  });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  return { made, taps };
}

describe("the audio engine", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("wakes an engine the phone interrupted before playing", async () => {
    const { made } = fakeBrowser("interrupted");
    const { playSfx } = await import("../sfx");
    playSfx("select");
    expect(made).toHaveLength(1);
    expect(made[0].resumes).toBe(1);
    expect(made[0].oscillators).toBe(1);
  });

  it("wakes a sleeping engine on the next tap or key press", async () => {
    const { made, taps } = fakeBrowser("running");
    const { primeSfx } = await import("../sfx");
    primeSfx();
    expect([...taps.keys()].sort()).toEqual(["keydown", "pointerup", "touchend"]);
    expect(made[0].resumes).toBe(0);
    made[0].state = "interrupted"; // the page was hidden and came back
    taps.get("touchend")?.();
    expect(made[0].resumes).toBe(1);
  });

  it("uses the prefixed engine on old iPhones", async () => {
    const { made } = fakeBrowser("suspended", "webkitAudioContext");
    const { playSfx } = await import("../sfx");
    playSfx("drop");
    expect(made).toHaveLength(1);
    expect(made[0].oscillators).toBe(2);
  });

  it("stays silent, without starting an engine, when muted", async () => {
    const { made } = fakeBrowser("suspended");
    vi.stubGlobal("localStorage", { getItem: () => "off", setItem() {} });
    const { playSfx, primeSfx } = await import("../sfx");
    primeSfx();
    playSfx("win");
    expect(made).toHaveLength(0);
  });
});
