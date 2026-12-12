import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { savePhoto } from "../photos";
import { settleRenames, renamePhoto } from "../renames";

describe("savePhoto", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-photos-"));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // From a buffer: sharp keeps files it opens by path locked on Windows.
  const saved = (src: string) =>
    sharp(fs.readFileSync(path.join(dir, path.basename(src)))).metadata();

  const solid = (width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: "#c84" } });

  it("shrinks, turns upright and drops where it was taken", async () => {
    // A phone's portrait shot: stored sideways, with a "rotate me" tag and GPS
    const phone = await solid(4000, 3000)
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "37/1 46/1 0/1" },
      })
      .jpeg()
      .toBuffer();
    const before = await sharp(phone).metadata();
    expect(before.orientation).toBe(6);
    expect(before.exif).toBeDefined();

    const src = await savePhoto(phone, "IMG 1234.JPG", dir);
    expect(src).toMatch(/^\/blog-photos\/img-1234-[0-9a-f]{8}-1200x1600\.webp$/);
    const after = await saved(src);
    expect(after).toMatchObject({ format: "webp", width: 1200, height: 1600 });
    expect(after.exif).toBeUndefined();
    expect(after.orientation).toBeUndefined();
  });

  it("doesn't enlarge small ones, and saves the same photo once", async () => {
    const small = await solid(300, 200).png().toBuffer();
    const src = await savePhoto(small, "a.png", dir);
    expect(src).toMatch(/-300x200\.webp$/);
    expect(await savePhoto(small, "a.png", dir)).toBe(src);
    expect(fs.readdirSync(dir)).toHaveLength(1);
  });

  it("keeps a GIF moving, at its frame's size", async () => {
    const frames = [0, 90].map((v) =>
      Buffer.alloc(40 * 30 * 3, v),
    );
    const gif = await sharp(Buffer.concat(frames), {
      raw: { width: 40, height: 60, channels: 3, pageHeight: 30 },
    })
      .gif()
      .toBuffer();
    const src = await savePhoto(gif, "dance.gif", dir);
    expect(src).toMatch(/-40x30\.webp$/);
    expect((await saved(src)).pages).toBe(2);
  });

  it("stays in its folder and says so when it can't read a file", async () => {
    const small = await solid(10, 10).png().toBuffer();
    expect(await savePhoto(small, "../../evil.png", dir)).toMatch(
      /^\/blog-photos\/evil-/,
    );
    await expect(savePhoto(Buffer.from("nope"), "x.heic", dir)).rejects.toThrow(
      /can't read x\.heic/,
    );
  });

  it("renames, keeping the old file until no post uses it", async () => {
    const posts = fs.mkdtempSync(path.join(os.tmpdir(), "blog-posts-"));
    const files = () => fs.readdirSync(dir).sort();
    const src = await savePhoto(await solid(80, 40).png().toBuffer(), "IMG_5655.png", dir);
    const draft = path.join(posts, "_draft.md");
    fs.writeFileSync(draft, `![](${src})`);

    const next = renamePhoto(src, "Old LB", dir);
    expect(next).toBe("/blog-photos/old-lb-80x40.webp");
    settleRenames(dir, posts);
    expect(files()).toHaveLength(2);

    fs.writeFileSync(draft, `![](${next})`);
    settleRenames(dir, posts);
    expect(files()).toEqual(["old-lb-80x40.webp"]);
    expect(renamePhoto(next, "old lb", dir)).toBe(next);

    // undone after the save: the old file comes back
    fs.writeFileSync(draft, `![](${src})`);
    settleRenames(dir, posts);
    expect(files()).toContain(path.basename(src));
    fs.writeFileSync(draft, `![](${next})`);
    settleRenames(dir, posts);
    expect(files()).toEqual(["old-lb-80x40.webp"]);
    fs.rmSync(posts, { recursive: true });
  });

  it("won't take another photo's name, or leave the folder", async () => {
    const a = await savePhoto(await solid(80, 40).png().toBuffer(), "a.png", dir);
    const other = sharp({ create: { width: 80, height: 40, channels: 3, background: "#123" } });
    const b = renamePhoto(await savePhoto(await other.png().toBuffer(), "b.png", dir), "new lb", dir);
    expect(() => renamePhoto(a, "new lb", dir)).toThrow(/already called new-lb/);
    expect(() => renamePhoto("/blog-photos/../x.webp", "y", dir)).toThrow(/isn't in/);
    expect(() => renamePhoto(b, "🍜", dir)).toThrow(/letters/);
    expect(renamePhoto(b, "../../evil", dir)).toBe("/blog-photos/evil-80x40.webp");
  });
});
