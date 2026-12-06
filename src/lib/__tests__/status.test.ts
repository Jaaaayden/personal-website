import { describe, expect, it } from "vitest";
import { guessActivity, homeTime } from "../status";

describe("homeTime", () => {
  it("reads the clock in Los Angeles, not the visitor's zone", () => {
    // 2026-12-05 23:42 UTC is 3:42 pm PST
    expect(homeTime(new Date("2026-12-05T23:42:00Z"))).toEqual({
      clock: "3:42 pm",
      hour: 15,
    });
  });

  it("follows daylight saving time", () => {
    // 2026-07-01 19:05 UTC is 12:05 pm PDT
    expect(homeTime(new Date("2026-07-01T19:05:00Z"))).toEqual({
      clock: "12:05 pm",
      hour: 12,
    });
  });

  it("calls midnight 12 am, hour 0", () => {
    expect(homeTime(new Date("2026-12-05T08:00:00Z"))).toEqual({
      clock: "12:00 am",
      hour: 0,
    });
  });
});

describe("guessActivity", () => {
  it("has a guess for every hour of the day", () => {
    for (let hour = 0; hour < 24; hour++) {
      // Most start "probably"; the small hours are "(hopefully) asleep".
      expect(guessActivity(hour)).toMatch(/^(probably|\(hopefully\)) \S/);
    }
  });

  it("switches guesses on the hour boundaries", () => {
    expect(guessActivity(0)).toBe("probably doomscrolling");
    expect(guessActivity(2)).toBe("probably doomscrolling");
    expect(guessActivity(3)).toBe("(hopefully) asleep");
    expect(guessActivity(8)).toBe("(hopefully) asleep");
    expect(guessActivity(9)).toBe("probably thinking about my next meal");
    expect(guessActivity(20)).toBe("probably thinking about my next meal");
    expect(guessActivity(21)).toBe("probably playing cards");
    expect(guessActivity(23)).toBe("probably playing cards");
  });
});
