import { describe, expect, it } from "vitest";
import {
  findPhoto,
  parsePhoto,
  parseVideo,
  photoName,
  photoRowAt,
  resizePhotos,
  swapPhoto,
  toggleSideBySide,
  writeAbove,
  type Edit,
} from "../compose";

/** The post after an edit, with the cursor shown as "¦". */
function after(body: string, edit: Edit | null): string | null {
  if (!edit) return null;
  const text = body.slice(0, edit.from) + edit.text + body.slice(edit.to);
  return `${text.slice(0, edit.cursor)}¦${text.slice(edit.cursor)}`;
}

describe("parsePhoto", () => {
  it("reads text above, text below and size", () => {
    expect(parsePhoto("![#37 | dec 1](/a.webp 50%)")).toEqual({
      above: "#37",
      below: "dec 1",
      src: "/a.webp",
      size: 50,
    });
    expect(parsePhoto("![just below](/a.webp)")).toMatchObject({
      above: "",
      below: "just below",
      size: 100,
    });
    expect(parsePhoto("![](/a.webp 1%)")?.size).toBe(10);
    expect(parsePhoto("see ![](/a.webp)")).toBeNull();
  });
});

describe("resizePhotos", () => {
  it("sets, changes and clears the size", () => {
    const body = "hi\n\n![x](/a.webp)\n\nbye";
    expect(after(body, resizePhotos(body, 6, 50))).toBe(
      "hi\n\n![¦x](/a.webp 50%)\n\nbye",
    );
    const small = "![a | b](/a.webp 50%)";
    expect(after(small, resizePhotos(small, 0, 100))).toBe("![¦a | b](/a.webp)");
  });

  it("sizes a whole row together", () => {
    const body = "![](/a.webp)\n![](/b.webp 33%)";
    expect(after(body, resizePhotos(body, body.length, 75))).toBe(
      "![](/a.webp 75%)\n![¦](/b.webp 75%)",
    );
  });

  it("does nothing off a photo", () => {
    expect(resizePhotos("hi\n\n![](/a.webp)", 1, 50)).toBeNull();
  });
});

describe("toggleSideBySide", () => {
  const apart = "one\n\n![](/a.webp)\n\n![](/b.webp)\n\ntwo";
  const beside = "one\n\n![](/a.webp)\n![](/b.webp)\n\ntwo";
  const plain = (body: string, edit: Edit | null) =>
    after(body, edit)?.replace("¦", "");

  it("joins with the next photo, or else the one before", () => {
    expect(plain(apart, toggleSideBySide(apart, apart.indexOf("/a")))).toBe(beside);
    expect(plain(apart, toggleSideBySide(apart, apart.indexOf("/b")))).toBe(beside);
  });

  it("splits them up again", () => {
    expect(plain(beside, toggleSideBySide(beside, beside.indexOf("/b")))).toBe(apart);
  });

  it("needs a photo with nothing but blank lines between", () => {
    const body = "![](/a.webp)\n\ntext\n\n![](/b.webp)";
    expect(toggleSideBySide(body, 0)).toBeNull();
    expect(toggleSideBySide(body, body.length)).toBeNull();
    expect(toggleSideBySide("![](/a.webp)", 0)).toBeNull();
  });
});

describe("writeAbove", () => {
  it("puts the cursor where the text goes", () => {
    const run = (body: string) => after(body, writeAbove(body, body.length));
    expect(run("![](/a.webp 50%)")).toBe("![¦ |](/a.webp 50%)");
    expect(run("hi\n![below](/a.webp)")).toBe("hi\n![¦ | below](/a.webp)");
    expect(run("![#37 | below](/a.webp)")).toBe("![#37¦ | below](/a.webp)");
  });

  it("only touches its own line", () => {
    const body = "![](/a.webp)\n![](/b.webp)\nend";
    expect(after(body, writeAbove(body, 3))).toBe("![¦ |](/a.webp)\n![](/b.webp)\nend");
  });
});

describe("photoRowAt and findPhoto", () => {
  it("finds the right copy of a photo used twice", () => {
    const body = "![](/a.webp)\n\ntext\n\n![](/a.webp)";
    expect(findPhoto(body, "/a.webp", 1)).toBe(body.lastIndexOf("![") + 2);
    expect(findPhoto(body, "/zzz.webp", 0)).toBe(-1);
    expect(photoRowAt(body, findPhoto(body, "/a.webp", 1))?.photos).toHaveLength(1);
  });
});

describe("parseVideo", () => {
  const ID = "1A15sdip4hE";
  it("reads every kind of YouTube link", () => {
    for (const url of [
      `https://youtu.be/${ID}?si=cvqceYd_UcZHyRD5`,
      `https://www.youtube.com/watch?v=${ID}&list=x`,
      `https://m.youtube.com/watch?app=desktop&v=${ID}`,
      `https://www.youtube.com/live/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
    ]) {
      expect(parseVideo(url)).toEqual({ id: ID, start: 0, short: false });
    }
    expect(parseVideo(`https://youtube.com/shorts/${ID}`)?.short).toBe(true);
  });

  it("keeps the start time", () => {
    const start = (t: string) => parseVideo(`https://youtu.be/${ID}?t=${t}`)?.start;
    expect([start("90"), start("90s"), start("1m30s"), start("1h2m3s"), start("x")]).toEqual(
      [90, 90, 90, 3723, 0],
    );
  });

  it("ignores everything else", () => {
    for (const url of [
      "https://www.youtube.com/@someone",
      "https://youtu.be/short",
      "https://notyoutube.com/watch?v=" + ID,
      "https://youtube.com.evil.com/watch?v=" + ID,
      "/blog-photos/a.webp",
      "https://",
    ]) {
      expect(parseVideo(url)).toBeNull();
    }
  });
});

describe("videos work like photos", () => {
  const A = "https://youtu.be/EAHPgzrgq1Q?si=a_b";
  const B = "https://youtu.be/aEHss3SGE14?si=c-d";

  it("reads a link alone on its line, but not one with its own label", () => {
    const video = { above: "", below: "", src: A, size: 100 };
    expect(parsePhoto(A)).toEqual(video);
    expect(parsePhoto(`[${A}](${A})`)).toEqual(video);
    expect(parsePhoto(`${A} 50%`)).toEqual({ ...video, size: 50 });
    expect(parsePhoto(`[my run](${A})`)).toBeNull();
    expect(parsePhoto(`watch ${A}`)).toBeNull();
    expect(parsePhoto("https://example.com")).toBeNull();
  });

  it("resizes, pairs up and takes text", () => {
    const body = `[${A}](${A})\n\n${B}`;
    expect(after(body, resizePhotos(body, 0, 50))).toBe(`![¦](${A} 50%)\n\n${B}`);
    expect(after(body, toggleSideBySide(body, 0))).toBe(`![¦](${A})\n![](${B})`);
    expect(after(B, writeAbove(B, 0))).toBe(`![¦ |](${B})`);
    expect(findPhoto(body, B, 0)).toBe(body.lastIndexOf(B));
  });
});

describe("renaming", () => {
  it("swaps every use and leaves the cursor on the photo", () => {
    const body = "a\n\n![x](/p/1.webp 50%)\n\nb\n\n![](/p/1.webp)\n\nc";
    expect(after(body, swapPhoto(body, "/p/1.webp", "/p/old-lb.webp"))).toBe(
      "a\n\n![¦x](/p/old-lb.webp 50%)\n\nb\n\n![](/p/old-lb.webp)\n\nc",
    );
    expect(swapPhoto(body, "/p/2.webp", "/p/3.webp")).toBeNull();
  });

  it("shows the name without its code and size", () => {
    expect(photoName("/blog-photos/img-5655-d6f2ff8a-1600x740.webp")).toBe("img-5655");
    expect(photoName("/blog-photos/old-lb-1600x740.webp")).toBe("old-lb");
    expect(photoName("https://youtu.be/1A15sdip4hE")).toBeNull();
  });
});

describe("photos inside other blocks", () => {
  it("keeps quote marks and indents", () => {
    const quoted = "> hi\n>\n> ![](/a.webp)\n>\n> ![](/b.webp)";
    const joined = "> hi\n>\n> ![¦](/a.webp)\n> ![](/b.webp)";
    const at = quoted.indexOf("/a");
    expect(after(quoted, resizePhotos(quoted, at, 50))).toBe(
      "> hi\n>\n> ![¦](/a.webp 50%)\n>\n> ![](/b.webp)",
    );
    expect(after(quoted, toggleSideBySide(quoted, at))).toBe(joined);
    const row = joined.replace("¦", "");
    expect(after(row, toggleSideBySide(row, at))).toBe(
      "> hi\n>\n> ![¦](/a.webp)\n>\n> ![](/b.webp)",
    );
    const list = "- one\n  ![](/a.webp)\n- two";
    expect(after(list, resizePhotos(list, 8, 50))).toBe(
      "- one\n  ![¦](/a.webp 50%)\n- two",
    );
    expect(after(list, writeAbove(list, 8))).toBe("- one\n  ![¦ |](/a.webp)\n- two");
  });

  it("doesn't pair a photo in a quote with one outside it", () => {
    const body = "> ![](/a.webp)\n\n![](/b.webp)";
    expect(toggleSideBySide(body, 4)).toBeNull();
    expect(toggleSideBySide(body, body.length)).toBeNull();
    expect(photoRowAt("> ![](/a.webp)\n![](/b.webp)", 4)?.photos).toHaveLength(1);
  });

  it("finds the copy that was clicked, skipping code", () => {
    const body = "```\n![](/a.webp)\n```\n> ![](/a.webp)\n\n![](/a.webp)\n> [!update] ![](/a.webp)";
    const found = [0, 1, 2, 3].map((n) => findPhoto(body, "/a.webp", n));
    expect(found).toEqual([
      body.indexOf("> ![") + 4,
      body.indexOf("\n\n![") + 4,
      body.lastIndexOf("![") + 2,
      -1,
    ]);
  });

  it("allows brackets and links in a photo's text", () => {
    expect(parsePhoto("![from [this](https://x.com) post](/a.webp)")).toMatchObject({
      below: "from [this](https://x.com) post",
      src: "/a.webp",
    });
    expect(parsePhoto("![see [1] | x](/a.webp 50%)")).toMatchObject({
      above: "see [1]",
      size: 50,
    });
  });
});
