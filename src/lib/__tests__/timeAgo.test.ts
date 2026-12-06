import { describe, expect, it } from "vitest";
import { timeAgo } from "../timeAgo";

describe("timeAgo", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const MIN = 60_000;
  const HOUR = 60 * MIN;

  it("says just now inside the first minute", () => {
    expect(timeAgo(ago(0), now)).toBe("just now");
    expect(timeAgo(ago(59_000), now)).toBe("just now");
  });

  it("counts minutes, then hours, then days", () => {
    expect(timeAgo(ago(MIN), now)).toBe("1m ago");
    expect(timeAgo(ago(59 * MIN), now)).toBe("59m ago");
    expect(timeAgo(ago(HOUR), now)).toBe("1h ago");
    expect(timeAgo(ago(23 * HOUR + 59 * MIN), now)).toBe("23h ago");
    expect(timeAgo(ago(24 * HOUR), now)).toBe("1d ago");
    expect(timeAgo(ago(9 * 24 * HOUR), now)).toBe("9d ago");
  });

  it("treats a time a little in the future as now", () => {
    expect(timeAgo(ago(-30_000), now)).toBe("just now");
  });

  it("returns nothing for a time it can't read", () => {
    expect(timeAgo("not a date", now)).toBe("");
  });
});
