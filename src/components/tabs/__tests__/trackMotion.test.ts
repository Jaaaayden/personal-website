import { describe, expect, it } from "vitest";
import {
  PAN_SCALE,
  approach,
  clampOffset,
  dragGain,
  panShift,
  springStep,
} from "../trackMotion";

describe("clampOffset", () => {
  it("keeps the track between its start and its end", () => {
    expect(clampOffset(40, 500)).toBe(0);
    expect(clampOffset(-120, 500)).toBe(-120);
    expect(clampOffset(-900, 500)).toBe(-500);
  });

  it("pins a track that fits its viewport", () => {
    expect(clampOffset(-30, 0)).toBe(0);
  });
});

describe("approach", () => {
  it("closes about 63% of the gap in one time constant", () => {
    expect(approach(0, 100, 0.3, 0.3)).toBeCloseTo(63.21, 1);
  });

  it("has settled after four time constants", () => {
    expect(approach(0, 100, 1.2, 0.3)).toBeGreaterThan(98);
  });

  it("lands in the same place at 60 and 144 frames a second", () => {
    const run = (fps: number) => {
      let x = 0;
      for (let i = 0; i < fps; i++) x = approach(x, 100, 1 / fps, 0.3);
      return x;
    };
    expect(run(60)).toBeCloseTo(run(144), 6);
  });

  it("jumps straight to the target with no time constant", () => {
    expect(approach(0, 100, 0.016, 0)).toBe(100);
  });
});

describe("springStep", () => {
  const run = (fps: number, seconds: number, smooth = 0.36) => {
    let state: [number, number] = [0, 0];
    for (let i = 0; i < fps * seconds; i++) {
      state = springStep(state[0], state[1], 100, 1 / fps, smooth);
    }
    return state;
  };

  it("starts gently instead of jumping toward the target", () => {
    const [afterOneFrame] = springStep(0, 0, 100, 1 / 60, 0.36);
    expect(afterOneFrame).toBeLessThan(1);
  });

  it("settles on the target in about three smoothing times", () => {
    const [position, velocity] = run(60, 1.2);
    expect(position).toBeGreaterThan(98);
    expect(Math.abs(velocity)).toBeLessThan(10);
  });

  it("never overshoots from rest", () => {
    let state: [number, number] = [0, 0];
    for (let i = 0; i < 600; i++) {
      state = springStep(state[0], state[1], 100, 1 / 60, 0.36);
      expect(state[0]).toBeLessThanOrEqual(100);
    }
  });

  it("lands in the same place at 60 and 144 frames a second", () => {
    expect(run(60, 1)[0]).toBeCloseTo(run(144, 1)[0], 6);
  });

  it("jumps straight to the target with no smoothing time", () => {
    expect(springStep(0, 50, 100, 0.016, 0)).toEqual([100, 0]);
  });
});

describe("panShift", () => {
  const frame = 200;
  const viewport = 1000;
  const spare = (PAN_SCALE - 1) * frame;

  it("uses the full spare width as a frame enters on the right", () => {
    expect(panShift(viewport, frame, viewport)).toBeCloseTo(-spare, 6);
  });

  it("uses none of it as the frame leaves on the left", () => {
    expect(panShift(-frame, frame, viewport)).toBeCloseTo(0, 6);
  });

  it("is halfway for a frame centred in the viewport", () => {
    const centred = (viewport - frame) / 2;
    expect(panShift(centred, frame, viewport)).toBeCloseTo(-spare / 2, 6);
  });

  it("holds still once the frame is off screen", () => {
    expect(panShift(5000, frame, viewport)).toBeCloseTo(-spare, 6);
    expect(panShift(-5000, frame, viewport)).toBeCloseTo(0, 6);
  });

  it("moves the photo slower than its frame", () => {
    const moved = panShift(300, frame, viewport) - panShift(400, frame, viewport);
    expect(moved).toBeGreaterThan(0); // photo slides right as the frame goes left
    expect(moved).toBeLessThan(100);
  });
});

describe("dragGain", () => {
  it("sweeps the whole track in 60% of the viewport", () => {
    expect(dragGain(1500, 1000)).toBeCloseTo(2.5, 6);
  });

  it("stays between 1.25 and 4", () => {
    expect(dragGain(100, 1000)).toBe(1.25);
    expect(dragGain(9000, 1000)).toBe(4);
  });

  it("is 1 before the viewport has been measured", () => {
    expect(dragGain(500, 0)).toBe(1);
  });
});
