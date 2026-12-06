import { describe, expect, it } from "vitest";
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
