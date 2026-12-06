import { describe, expect, it } from "vitest";
import { CURSOR_GLOW_RADIUS, cursorRule, trailStamps } from "../osuCursor";

describe("trailStamps", () => {
  it("spaces stamps evenly along a move", () => {
    const [stamps, carried] = trailStamps({ x: 0, y: 0 }, { x: 30, y: 0 }, 0, 10);
    expect(stamps.map((p) => p.x)).toEqual([10, 20, 30]);
    expect(carried).toBe(0);
  });

  it("carries leftover distance into the next move", () => {
    const [first, carried] = trailStamps({ x: 0, y: 0 }, { x: 14, y: 0 }, 0, 10);
    expect(first.map((p) => p.x)).toEqual([10]);
    expect(carried).toBe(4);
    const [second] = trailStamps({ x: 14, y: 0 }, { x: 28, y: 0 }, carried, 10);
    // 4 already travelled, so the next stamp is 6 further on.
    expect(second.map((p) => p.x)).toEqual([20]);
  });

  it("leaves nothing for a move shorter than the spacing", () => {
    const [stamps, carried] = trailStamps({ x: 0, y: 0 }, { x: 3, y: 4 }, 2, 10);
    expect(stamps).toEqual([]);
    expect(carried).toBe(7);
  });

  it("follows diagonal moves", () => {
    const [stamps] = trailStamps({ x: 0, y: 0 }, { x: 30, y: 40 }, 0, 25);
    expect(stamps).toHaveLength(2);
    expect(stamps[0].x).toBeCloseTo(15, 6);
    expect(stamps[0].y).toBeCloseTo(20, 6);
  });

  it("does not fill in a jump across the screen", () => {
    const [stamps, carried] = trailStamps({ x: 0, y: 0 }, { x: 2000, y: 0 }, 0, 7);
    expect(stamps).toEqual([{ x: 2000, y: 0 }]);
    expect(carried).toBe(0);
  });

  it("ignores a move that goes nowhere", () => {
    expect(trailStamps({ x: 5, y: 5 }, { x: 5, y: 5 }, 3, 10)).toEqual([[], 3]);
  });
});

describe("cursorRule", () => {
  const rule = cursorRule("data:one", "data:two");

  it("points the hotspot at the centre of the image", () => {
    const spot = `${CURSOR_GLOW_RADIUS} ${CURSOR_GLOW_RADIUS}, auto !important`;
    expect(rule).toContain(`url("data:one") ${spot}`);
  });

  it("offers the sharper image to dense screens, after a plain fallback", () => {
    const plain = rule.indexOf('cursor: url("data:one")');
    const set = rule.indexOf('image-set(url("data:one") 1x, url("data:two") 2x)');
    expect(plain).toBeGreaterThan(-1);
    expect(set).toBeGreaterThan(plain);
  });

  it("only applies to mouse users with the cursor equipped", () => {
    expect(rule).toContain("@media (pointer: fine)");
    expect(rule).toContain("html[data-osu-cursor]");
  });

  it("stays within the size browsers show at the window's edge", () => {
    expect(CURSOR_GLOW_RADIUS * 2).toBeLessThanOrEqual(32);
  });
});
