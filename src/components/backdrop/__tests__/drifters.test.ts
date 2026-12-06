import { describe, expect, it } from "vitest";
import {
  HIT_SECONDS,
  approachRadius,
  circleRadius,
  fitFleet,
  hitCircle,
  kindFor,
  makeDrifter,
  nextCircle,
  sized,
  stepDrifter,
} from "../drifters";

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

describe("makeDrifter", () => {
  it("places drifters inside the viewport with a depth from 0 to 1", () => {
    const random = seeded(7);
    for (let i = 0; i < 200; i++) {
      const d = makeDrifter(1440, 900, i, random);
      expect(d.x).toBeGreaterThanOrEqual(0);
      expect(d.x).toBeLessThanOrEqual(1440);
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(d.y).toBeLessThanOrEqual(900);
      expect(d.depth).toBeGreaterThanOrEqual(0);
      expect(d.depth).toBeLessThanOrEqual(1);
      expect(d.rank).toBeTruthy();
      expect(d.suit).toBeTruthy();
    }
  });

  it("keeps to plain symbols on the general pages", () => {
    const kinds = Array.from({ length: 24 }, (_, i) =>
      makeDrifter(800, 600, i, seeded(3), "general").kind
    );
    expect(new Set(kinds)).toEqual(new Set(["note", "gem", "pip", "spark"]));
    expect(kinds.filter((k) => k === "note")).toHaveLength(6);
  });

  it("switches a drifter's kind with the page's mode", () => {
    const d = makeDrifter(800, 600, 1, seeded(3), "general");
    expect(d.kind).toBe("gem");
    expect(kindFor(d.slot, "hobbies")).toBe("circle");
    expect(kindFor(d.slot, "general")).toBe("gem");
  });

  it("makes a third of the hobbies drifters cards, with every kind present", () => {
    const kinds = Array.from({ length: 12 }, (_, i) =>
      makeDrifter(800, 600, i, seeded(3)).kind
    );
    expect(kinds.filter((k) => k === "card")).toHaveLength(4);
    expect(kinds.filter((k) => k === "circle")).toHaveLength(2);
    expect(kinds.filter((k) => k === "block")).toHaveLength(2);
    expect(new Set(kinds)).toEqual(
      new Set(["card", "note", "orbs", "gem", "circle", "block"])
    );
  });

  it("numbers hit circles 1 to 9 and starts them unhit", () => {
    const random = seeded(13);
    for (let i = 0; i < 200; i++) {
      const d = makeDrifter(1440, 900, i, random);
      expect(d.combo).toBeGreaterThanOrEqual(1);
      expect(d.combo).toBeLessThanOrEqual(9);
      expect(d.hitAge).toBe(-1);
    }
  });

  it("gives nearer drifters a faster fall", () => {
    const random = seeded(11);
    const drifters = Array.from({ length: 300 }, (_, i) =>
      makeDrifter(1000, 1000, i, random)
    );
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const far = drifters.filter((d) => d.depth < 0.25).map((d) => d.fall);
    const near = drifters.filter((d) => d.depth > 0.75).map((d) => d.fall);
    expect(mean(near)).toBeGreaterThan(mean(far) + 8);
  });
});

describe("sized", () => {
  it("keeps the nearest drifter within about a third of the farthest", () => {
    const near = makeDrifter(1000, 1000, 0, seeded(5));
    const far = makeDrifter(1000, 1000, 0, seeded(5));
    near.depth = 1;
    far.depth = 0;
    expect(sized(near, 20)).toBeGreaterThan(sized(far, 20));
    expect(sized(near, 20) / sized(far, 20)).toBeLessThan(1.4);
  });

  it("gives the typical size in the middle distance", () => {
    const d = makeDrifter(1000, 1000, 0, seeded(5));
    d.depth = 0.5;
    expect(sized(d, 20)).toBeCloseTo(20, 6);
  });
});

describe("stepDrifter", () => {
  it("falls downward by its fall speed", () => {
    const d = makeDrifter(1000, 1000, 0, seeded(5));
    const startY = d.y;
    for (let i = 0; i < 60; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(d.y - startY).toBeCloseTo(d.fall, 5);
  });

  it("lets a cursor shove die away instead of carrying the drifter off", () => {
    const d = makeDrifter(1000, 1000, 0, seeded(5));
    d.pushX = 200;
    d.pushY = -150;
    for (let i = 0; i < 300; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(Math.abs(d.pushX)).toBeLessThan(0.01);
    expect(Math.abs(d.pushY)).toBeLessThan(0.01);
  });

  it("caps how fast a shove can move a drifter", () => {
    const d = makeDrifter(1000, 1000, 0, seeded(5));
    d.drift = 0;
    d.swayAmp = 0;
    d.pushX = 5000;
    const startX = d.x;
    stepDrifter(d, 0.01, 0);
    // 110 px/s is the cap, so one 10ms step moves 1.1px, not 50.
    expect(d.x - startX).toBeCloseTo(1.1, 5);
  });

  it("returns its spin to the resting rate after being knocked", () => {
    const d = makeDrifter(1000, 1000, 0, seeded(5));
    d.spin = d.baseSpin + 6;
    for (let i = 0; i < 600; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(d.spin).toBeCloseTo(d.baseSpin, 3);
  });
});

describe("hit circles", () => {
  const circle = () => {
    const d = makeDrifter(1000, 1000, 1, seeded(5));
    expect(d.kind).toBe("circle");
    d.age = 0;
    d.approachTime = 3;
    return d;
  };

  it("closes the approach ring onto the circle as the approach completes", () => {
    expect(approachRadius(10, 1)).toBe(10);
    expect(approachRadius(10, 0)).toBeGreaterThan(30);
    expect(approachRadius(10, 0.5)).toBeGreaterThan(approachRadius(10, 0.8));
  });

  it("is hit when its approach time is up, wherever it is", () => {
    const d = circle();
    for (let i = 0; i < 60 * 2.9; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(d.hitAge).toBe(-1);
    expect(d.approach).toBeGreaterThan(0.95);
    for (let i = 0; i < 12; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(d.hitAge).toBeGreaterThanOrEqual(0);
  });

  it("falls faster than a card of the same depth", () => {
    const d = circle();
    const card = makeDrifter(1000, 1000, 0, seeded(5));
    card.depth = d.depth;
    card.fall = d.fall;
    const [circleY, cardY] = [d.y, card.y];
    stepDrifter(d, 0.5, 0);
    stepDrifter(card, 0.5, 0);
    expect(d.y - circleY).toBeGreaterThan((card.y - cardY) * 1.5);
  });

  it("holds still while its burst plays", () => {
    const d = circle();
    hitCircle(d);
    const { x, y } = d;
    for (let i = 0; i < 30; i++) stepDrifter(d, 1 / 60, i / 60);
    expect(d.x).toBe(x);
    expect(d.y).toBe(y);
    expect(d.hitAge).toBeCloseTo(0.5, 6);
    expect(d.hitAge).toBeLessThan(HIT_SECONDS);
  });

  it("can only be hit while it's showing, and only once", () => {
    const d = circle();
    d.age = -1;
    hitCircle(d);
    expect(d.hitAge).toBe(-1);
    d.age = 1;
    hitCircle(d);
    d.hitAge = 0.2;
    hitCircle(d);
    expect(d.hitAge).toBe(0.2);
    const card = makeDrifter(1000, 1000, 0, seeded(5));
    hitCircle(card);
    expect(card.hitAge).toBe(-1);
  });

  it("comes back, after a pause, as the next number in the other colour", () => {
    const d = circle();
    d.combo = 9;
    d.hitAge = HIT_SECONDS;
    const tint = d.tint;
    nextCircle(d, seeded(9));
    expect(d.combo).toBe(1);
    expect(d.tint).not.toBe(tint);
    expect(d.hitAge).toBe(-1);
    expect(d.age).toBeLessThan(0);
    const { x, y } = d;
    stepDrifter(d, 0.1, 0);
    // Still waiting to appear: it hasn't moved.
    expect([d.x, d.y]).toEqual([x, y]);
  });

  it("makes nearer circles bigger", () => {
    const near = makeDrifter(1000, 1000, 1, seeded(5));
    const far = makeDrifter(1000, 1000, 1, seeded(5));
    near.depth = 1;
    far.depth = 0;
    expect(circleRadius(near)).toBeGreaterThan(circleRadius(far));
  });
});

describe("fitFleet", () => {
  const make = (slot: number) => makeDrifter(1000, 1000, slot, seeded(slot + 1));
  const slots = (fleet: ReturnType<typeof make>[]) =>
    fleet.map((d) => d.slot).sort((a, b) => a - b);

  it("fills an empty fleet with slots 0 to target-1", () => {
    const fleet: ReturnType<typeof make>[] = [];
    fitFleet(fleet, 5, make);
    expect(slots(fleet)).toEqual([0, 1, 2, 3, 4]);
  });

  it("drops the highest slots when shrinking, however the fleet is sorted", () => {
    const fleet: ReturnType<typeof make>[] = [];
    fitFleet(fleet, 8, make);
    fleet.sort((a, b) => a.depth - b.depth); // how the backdrop keeps it
    const kept = fleet.filter((d) => d.slot < 5);
    fitFleet(fleet, 5, make);
    expect(slots(fleet)).toEqual([0, 1, 2, 3, 4]);
    // The survivors are the same drifters, not new ones.
    for (const d of kept) expect(fleet).toContain(d);
  });

  it("never duplicates a slot across a shrink and a grow", () => {
    const fleet: ReturnType<typeof make>[] = [];
    fitFleet(fleet, 17, make);
    fleet.sort((a, b) => a.depth - b.depth);
    fitFleet(fleet, 12, make);
    fleet.sort((a, b) => a.depth - b.depth);
    fitFleet(fleet, 17, make);
    expect(slots(fleet)).toEqual(Array.from({ length: 17 }, (_, i) => i));
  });
});
