import { describe, expect, it } from "vitest";
import {
  PAN_SCALE,
  approach,
  clampOffset,
  dragGain,
  dragStep,
  panShift,
  releaseSpeed,
  springStep,
  touchRelease,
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

describe("releaseSpeed", () => {
  it("reads the speed over the end of the swipe", () => {
    const samples = [0, 16, 32, 48].map((at) => ({ x: -at * 2, at }));
    expect(releaseSpeed(samples, 50)).toBeCloseTo(-2000, 6);
  });

  it("is 0 when the finger stopped before lifting", () => {
    const samples = [0, 16, 32].map((at) => ({ x: at, at }));
    expect(releaseSpeed(samples, 300)).toBe(0);
    expect(releaseSpeed([], 0)).toBe(0);
  });
});

describe("dragStep", () => {
  it("follows the finger 1:1 inside the strip", () => {
    expect(dragStep(-100, -30, 500, 390)).toBe(-130);
  });

  it("gives less the further past an end it is pulled", () => {
    const first = dragStep(0, 40, 500, 390);
    const second = dragStep(first, 40, 500, 390) - first;
    expect(first).toBeLessThan(40);
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(first);
  });

  it("does not move a strip that fits its viewport", () => {
    expect(dragStep(0, -50, 0, 390)).toBe(0);
  });
});

describe("touchRelease", () => {
  // 22 photos on a phone: one every 174px, 358px on screen
  const lefts = Array.from({ length: 22 }, (_, i) => i * 174);
  const overflow = 22 * 174 - 14 - 358;
  const release = (from: number, offset: number, speed: number) =>
    touchRelease(from, offset, speed, lefts, overflow);

  it("steps one photo on a gentle swipe, either way", () => {
    expect(release(0, -40, -300).target).toBe(-174);
    expect(release(0, -120, -500).target).toBe(-174);
    expect(release(-348, -300, 300).target).toBe(-174);
  });

  it("returns to the nearest photo when set down", () => {
    expect(release(0, -60, 0).target).toBeCloseTo(0, 6);
    expect(release(0, -110, 0).target).toBe(-174);
  });

  it("goes back when the finger changes its mind", () => {
    expect(release(0, -60, 200).target).toBeCloseTo(0, 6);
  });

  it("coasts an iPhone's distance, then further the harder the flick", () => {
    const at = (speed: number) => -release(0, -100, speed).target;
    expect(at(-900)).toBeGreaterThanOrEqual(3 * 174);
    expect(at(-1500)).toBeGreaterThan(at(-900));
    expect(at(-2200)).toBeGreaterThan(at(-1500));
  });

  it("sweeps the whole strip on a hard flick, from either end", () => {
    expect(release(0, -100, -3200).target).toBe(-overflow);
    expect(release(-overflow, -overflow + 100, 3200).target).toBe(0);
  });

  it("stays at an end it can't move past", () => {
    expect(release(-overflow, -overflow - 20, -300).target).toBe(-overflow);
    expect(release(0, 20, 300).target).toBe(0);
  });

  it("only overshoots when flicked into an end", () => {
    const furthest = (offset: number, speed: number) => {
      const { target, smooth } = release(offset, offset, speed);
      let state: [number, number] = [offset, speed];
      let past = 0;
      for (let i = 0; i < 400; i++) {
        state = springStep(state[0], state[1], target, 1 / 60, smooth);
        past = Math.max(past, (state[0] - target) * Math.sign(speed));
      }
      return past;
    };
    expect(furthest(-400, -1500)).toBeLessThan(1);
    expect(furthest(-60, 3000)).toBeGreaterThan(10);
    expect(furthest(-60, 3000)).toBeLessThan(150);
    // already pulled past the start when it lets go
    expect(furthest(60, 3500)).toBeLessThan(180);
  });
});
