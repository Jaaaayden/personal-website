import { describe, expect, it } from "vitest";
import { lastHeard, type Heard } from "../spotify";

const heard = (title: string, at: number): Heard => ({
  track: { id: title, title, artist: "", album: "", albumArt: null, url: "" },
  at,
});

describe("lastHeard", () => {
  it("prefers a song paused after the last one finished", () => {
    expect(lastHeard(heard("paused", 200), heard("finished", 100))?.track.title).toBe("paused");
  });

  it("prefers a song that finished after the player was last paused", () => {
    expect(lastHeard(heard("paused", 100), heard("finished", 200))?.track.title).toBe("finished");
  });

  it("uses whichever one exists", () => {
    expect(lastHeard(null, heard("finished", 100))?.track.title).toBe("finished");
    expect(lastHeard(heard("paused", 100), null)?.track.title).toBe("paused");
    expect(lastHeard(null, null)).toBeNull();
  });
});
