import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  composePost,
  countTags,
  insertBlock,
  parseTags,
  photoBlock,
  slugify,
  tagHref,
  tidyField,
  updateBlock,
  updateDate,
  type PostFields,
} from "../compose";
import { listPostFiles, savePost } from "../files";
import { parseFrontmatter } from "../markdown";
import { getAllPosts, parsePost } from "../posts";

const ramen: PostFields = {
  slug: "late-night-ramen",
  title: "late night ramen",
  date: "2026-12-12",
  summary: "",
  tags: "",
  body: "it was **good**",
};

describe("slugify", () => {
  it("makes an address out of a title", () => {
    expect(slugify("Late night ramen!")).toBe("late-night-ramen");
    expect(slugify("  don't -- panic  ")).toBe("dont-panic");
    expect(slugify("Phở & tiến lên, Đà Nẵng")).toBe("pho-tien-len-da-nang");
    expect(slugify("🍜")).toBe("");
  });

  it("cuts long titles between words", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug).toMatch(/word$/);
    expect(slugify("a".repeat(100))).toHaveLength(60);
  });
});

describe("composePost", () => {
  it("round-trips titles with colons, quotes and line breaks", () => {
    for (const title of ['ramen: a review', '"quoted"', "'tis", 'say "hi"', '"']) {
      const { data } = parseFrontmatter(composePost({ ...ramen, title }));
      expect(data.title).toBe(title);
    }
    const { data } = parseFrontmatter(
      composePost({ ...ramen, title: "two\nlines", summary: "a\ndate: 1" }),
    );
    expect(data).toEqual({
      title: "two lines",
      date: "2026-12-12",
      summary: "a date: 1",
    });
  });

  it("keeps a body that contains its own --- rules", () => {
    const body = "---\nx: y\n---\n\nend\n";
    expect(parseFrontmatter(composePost({ ...ramen, body })).body).toBe(body);
  });
});

describe("savePost", () => {
  let dir: string;
  const files = () => fs.readdirSync(dir).sort();
  /** What the editor sends back about the file it has open. */
  const opened = (file: string) => ({
    file,
    version: listPostFiles(dir).find((p) => p.file === file)?.version ?? 0,
  });
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-files-"));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("writes a post the site can load", () => {
    expect(savePost(ramen, false, null, dir)).toBe("late-night-ramen.md");
    const source = fs.readFileSync(path.join(dir, "late-night-ramen.md"), "utf8");
    expect(parsePost("late-night-ramen", source).title).toBe("late night ramen");
    expect(getAllPosts(dir)).toHaveLength(1);
  });

  it("keeps drafts off the site, then publishes by renaming", () => {
    savePost(ramen, true, null, dir);
    expect(files()).toEqual(["_late-night-ramen.md"]);
    savePost({ ...ramen, body: "v2" }, false, opened("_late-night-ramen.md"), dir);
    expect(files()).toEqual(["late-night-ramen.md"]);
    expect(listPostFiles(dir)[0]).toMatchObject({ draft: false, body: "v2" });
  });

  it("never writes over a different post", () => {
    savePost(ramen, false, null, dir);
    savePost({ ...ramen, slug: "other" }, false, null, dir);
    expect(() => savePost(ramen, false, null, dir)).toThrow(/already exists/);
    expect(() => savePost(ramen, false, opened("other.md"), dir)).toThrow(/already exists/);
    expect(files()).toEqual(["late-night-ramen.md", "other.md"]);
  });

  it("won't save over changes made outside the editor", () => {
    savePost(ramen, true, null, dir);
    const tab = opened("_late-night-ramen.md");
    const file = path.join(dir, "_late-night-ramen.md");
    fs.writeFileSync(file, composePost({ ...ramen, body: "edited elsewhere" }));
    fs.utimesSync(file, new Date(), new Date(Date.now() + 5000));
    expect(() => savePost(ramen, true, tab, dir)).toThrow(/changed outside/);
    // a tab from before this check sends no version at all
    expect(() =>
      savePost(ramen, true, { ...tab, version: NaN }, dir),
    ).toThrow(/changed outside/);
    expect(listPostFiles(dir)[0].body).toBe("edited elsewhere");
    expect(savePost(ramen, true, opened(tab.file), dir)).toBe(tab.file);
  });

  it("leaves the draft alone when a save fails part way", () => {
    savePost(ramen, true, null, dir);
    const before = fs.readFileSync(path.join(dir, "_late-night-ramen.md"), "utf8");
    // a folder where the temporary file goes makes the write fail
    fs.mkdirSync(path.join(dir, "late-night-ramen.md.tmp", "x"), { recursive: true });
    const tab = opened("_late-night-ramen.md");
    expect(() => savePost({ ...ramen, body: "v2" }, false, tab, dir)).toThrow();
    fs.rmSync(path.join(dir, "late-night-ramen.md.tmp"), { recursive: true });
    expect(files()).toEqual(["_late-night-ramen.md"]);
    expect(fs.readFileSync(path.join(dir, "_late-night-ramen.md"), "utf8")).toBe(before);
    expect(savePost(ramen, false, tab, dir)).toBe("late-night-ramen.md");
    expect(files()).toEqual(["late-night-ramen.md"]);
  });

  it("stays inside the blog folder", () => {
    const outside = path.join(dir, "..", `${path.basename(dir)}-outside.md`);
    fs.writeFileSync(outside, "keep me");
    const from = `../${path.basename(outside)}`;
    expect(() => savePost(ramen, false, opened(from), dir)).toThrow(/isn't there/);
    expect(() => savePost({ ...ramen, slug: "../x" }, false, null, dir)).toThrow(/address/);
    expect(fs.readFileSync(outside, "utf8")).toBe("keep me");
    fs.rmSync(outside);
  });

  it("says what's missing", () => {
    expect(() => savePost({ ...ramen, title: " " }, true, null, dir)).toThrow(/title/);
    expect(() => savePost({ ...ramen, date: "2026-02-30" }, true, null, dir)).toThrow(/date/);
    expect(() => savePost({ ...ramen, body: "\n" }, false, null, dir)).toThrow(/empty/);
    expect(files()).toEqual([]);
  });

  it("lists drafts first and skips the README", () => {
    fs.writeFileSync(path.join(dir, "README.md"), "# how to");
    fs.writeFileSync(path.join(dir, "_ideas.md"), "no frontmatter yet");
    savePost(ramen, false, null, dir);
    expect(listPostFiles(dir).map((p) => p.file)).toEqual([
      "_ideas.md",
      "late-night-ramen.md",
    ]);
  });
});

describe("insertBlock", () => {
  const insert = (body: string, cursor: number, srcs = ["/a.webp"]) => {
    const { block, caret } = photoBlock(srcs);
    const added = insertBlock(body, cursor, block, caret);
    const text = body.slice(0, added.at) + added.text + body.slice(added.at);
    return { text, caption: text.slice(added.cursor - 2, added.cursor + 1) };
  };

  it("goes after the cursor's line, never through a sentence", () => {
    const { text, caption } = insert("one two\n\nthree", 3);
    expect(text).toBe("one two\n\n![](/a.webp)\n\nthree");
    expect(caption).toBe("![]");
  });

  it("starts an empty post and takes several at once", () => {
    expect(insert("", 0).text).toBe("![](/a.webp)\n");
    expect(insert("hi", 2, ["/a.webp", "/b.webp"])).toEqual({
      text: "hi\n\n![](/a.webp)\n\n![](/b.webp)\n",
      caption: "![]",
    });
  });
});

describe("tags", () => {
  it("tidies what was typed", () => {
    expect(parseTags("Fun, #Sci  Fi,, fun ,food")).toEqual(["fun", "sci fi", "food"]);
    expect(parseTags('["fun", "food"]')).toEqual(["fun", "food"]);
    expect(parseTags(" , ")).toEqual([]);
  });

  it("survives a save, and is left out when empty", () => {
    const source = composePost({ ...ramen, tags: "Food, fun" });
    expect(source).toContain("\ntags: food, fun\n");
    expect(parsePost("x", source).tags).toEqual(["food", "fun"]);
    expect(composePost(ramen)).not.toContain("tags");
    expect(parsePost("x", composePost(ramen)).tags).toEqual([]);
  });

  it("counts posts per tag, most used first", () => {
    const posts = [["fun"], ["food", "fun"], ["art"], []].map((tags) => ({ tags }));
    expect(countTags(posts)).toEqual([
      { tag: "fun", count: 2 },
      { tag: "art", count: 1 },
      { tag: "food", count: 1 },
    ]);
  });

  it("makes links that hold any tag", () => {
    const { searchParams } = new URL(tagHref("r&b + soul"), "http://x");
    expect(searchParams.get("tag")).toBe("r&b + soul");
  });

  it("doesn't call tidying a change", () => {
    expect(tidyField("tags", "Fun,food, ")).toBe("fun, food");
    expect(tidyField("title", " a  b ")).toBe("a b");
    expect(tidyField("body", "a  b\n\n")).toBe("a  b");
  });
});

describe("updates", () => {
  it("starts one with today's date, ready to type", () => {
    const block = updateBlock("2026-12-05");
    expect(block).toBe("> [!update 12/5/26] ");
    const added = insertBlock("hi", 2, block);
    expect(`hi${added.text}`.slice(0, added.cursor)).toBe(`hi\n\n${block}`);
  });

  it("writes dates the site's way and leaves the rest alone", () => {
    expect(updateDate("12/5/26")).toBe("dec 5, 2026");
    expect(updateDate("12/05/2026")).toBe("dec 5, 2026");
    expect(updateDate("2026-12-05")).toBe("dec 5, 2026");
    expect(updateDate("a week later")).toBe("a week later");
    expect(updateDate("13/40/26")).toBe("13/40/26");
  });
});
