/** What the blog pages and the editor share. No file access, so browser-safe. */

export type PostFields = {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  summary: string;
  /** As typed: "fun, food" */
  tags: string;
  body: string;
};

/** A file in src/content/blog, as the editor shows it. */
export type PostFile = PostFields & {
  file: string;
  draft: boolean;
  /** When the file last changed, to notice edits made outside the editor. */
  version: number;
};

/** Where the editor puts photos: this folder of public/, and of the site. */
export const PHOTO_PATH = "blog-photos";

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MAX = 60;

/** "Phở, at 2am!" -> "pho-at-2am" */
export function slugify(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length <= SLUG_MAX) return slug;
  const cut = slug.slice(0, SLUG_MAX + 1);
  return cut.slice(0, cut.includes("-") ? cut.lastIndexOf("-") : SLUG_MAX);
}

/** "Fun, #Sci  Fi, fun" -> ["fun", "sci fi"] */
export function parseTags(text: string): string[] {
  const tags = text
    .replace(/[#[\]"]/g, "")
    .split(",")
    .map((tag) => tag.replace(/\s+/g, " ").trim().toLowerCase());
  return [...new Set(tags.filter(Boolean))];
}

/** Every tag in use with its number of posts, most used first. */
export function countTags(
  posts: { tags: string[] }[],
): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const tag of posts.flatMap((post) => post.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** The blog list showing one tag. */
export function tagHref(tag: string): string {
  return `/blog?tag=${encodeURIComponent(tag)}`;
}

/** Drafts start with "_", which keeps them off the site (see posts.ts). */
export function fileName(slug: string, draft: boolean): string {
  return `${draft ? "_" : ""}${slug}.md`;
}

/** A field as it ends up in the file, so edits can be told from tidying. */
export function tidyField(key: keyof PostFields, text: string): string {
  if (key === "tags") return parseTags(text).join(", ");
  if (key === "body") return text.replace(/\r\n?/g, "\n").trimEnd();
  return text.replace(/\s+/g, " ").trim();
}

/** One frontmatter value. The parser drops one pair of wrapping quotes, so a
 *  value that really is wrapped in quotes gets a second pair. */
function quoted(line: string): string {
  return /^(["']).*\1$/.test(line) && line.length > 1 ? `"${line}"` : line;
}

export function composePost(fields: Omit<PostFields, "slug">): string {
  const line = (key: "title" | "date" | "summary" | "tags") => {
    const text = tidyField(key, fields[key]);
    return text ? [`${key}: ${quoted(text)}`] : [];
  };
  return [
    "---",
    ...line("title"),
    ...line("date"),
    ...line("summary"),
    ...line("tags"),
    "---",
    `${tidyField("body", fields.body)}\n`,
  ].join("\n");
}

/**
 * Adds a block on lines of its own after the line the cursor is on, so it
 * never splits a sentence. `caret` is where in the block typing continues.
 */
export function insertBlock(
  body: string,
  cursor: number,
  block: string,
  caret: number = block.length,
): { at: number; text: string; cursor: number } {
  const lineEnd = body.indexOf("\n", cursor);
  const at = lineEnd === -1 ? body.length : lineEnd;
  const before = body.slice(0, at);
  const lead = !before.trim() ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const tail = /^\n\n/.test(body.slice(at)) ? "" : "\n";
  return {
    at,
    text: `${lead}${block}${tail}`,
    cursor: at + lead.length + caret,
  };
}

/** Photos as markdown, the first one's empty [] ready for a caption. */
export function photoBlock(srcs: string[]): { block: string; caret: number } {
  return {
    block: srcs.map((src) => `![](${src})`).join("\n\n"),
    caret: "![".length,
  };
}

/* ---- photo and video lines: ![above | below](address 50%) ---- */

export interface Video {
  id: string;
  /** Seconds in. */
  start: number;
  /** A Short, which is upright. */
  short: boolean;
}

/** Reads a YouTube link of any kind; null for every other address. */
export function parseVideo(address: string): Video | null {
  if (!/^https?:\/\//i.test(address) || !URL.canParse(address)) return null;
  const url = new URL(address);
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const [, first, second] = url.pathname.split("/");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = first;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = /^(shorts|live|embed)$/.test(first)
      ? second
      : first === "watch"
        ? url.searchParams.get("v")
        : null;
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  // t=90, t=90s or t=1h2m3s
  const t = url.searchParams.get("t") ?? url.searchParams.get("start") ?? "";
  const [, h, m, s] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t) ?? [];
  return {
    id,
    start: Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0),
    short: first === "shorts",
  };
}

export interface PhotoLine {
  above: string;
  below: string;
  src: string;
  /** Percent of the post's width. */
  size: number;
}

const PHOTO_LINE =
  /^\s*!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+(\d{1,3})%)?\)\s*$/;

/** A bare link, or one whose label is just the link: [x](x) */
const LINK_LINE =
  /^\s*(?:(https?:\/\/[^\s()[\]]+)|\[([^\]]+)\]\(([^()\s]+))(?:\s+(\d{1,3})%)?\)?\s*$/;

/** A YouTube link alone on its line is a video. A link with a label of its
 *  own stays a link. */
function parseVideoLink(line: string): string[] | null {
  const match = LINK_LINE.exec(line);
  if (!match) return null;
  const [, bare, label, linked, size] = match;
  const src = bare ?? (label === linked ? linked : "");
  return parseVideo(src) ? [line, "", src, size] : null;
}

/** Reads a line that holds one photo or video and nothing else. */
export function parsePhoto(line: string): PhotoLine | null {
  const match = PHOTO_LINE.exec(line) ?? parseVideoLink(line);
  if (!match) return null;
  const [, text, src, size] = match;
  const bar = text.indexOf("|");
  return {
    above: bar === -1 ? "" : text.slice(0, bar).trim(),
    below: text.slice(bar + 1).trim(),
    src,
    size: Math.min(100, Math.max(10, Number(size ?? 100))),
  };
}

function writePhoto({ above, below, src, size }: PhotoLine): string {
  const text = above ? `${above} | ${below}`.trimEnd() : below;
  return `![${text}](${src}${size < 100 ? ` ${size}%` : ""})`;
}

/** Replace `from`..`to` of the post with `text`, then put the cursor at `cursor`. */
export interface Edit {
  from: number;
  to: number;
  text: string;
  cursor: number;
}

interface PhotoRow {
  /** Photos on lines that touch, which show side by side. */
  photos: PhotoLine[];
  /** Which one the cursor is on. */
  index: number;
  from: number;
  to: number;
}

/** The photo the cursor is on, with the ones beside it. */
export function photoRowAt(body: string, cursor: number): PhotoRow | null {
  const lines = body.split("\n");
  const starts: number[] = [];
  let start = 0;
  for (const line of lines) {
    starts.push(start);
    start += line.length + 1;
  }
  const at = starts.findLastIndex((s) => s <= cursor);
  const photos = lines.map(parsePhoto);
  if (!photos[at]) return null;
  let first = at;
  let last = at;
  while (photos[first - 1]) first--;
  while (photos[last + 1]) last++;
  return {
    photos: photos.slice(first, last + 1) as PhotoLine[],
    index: at - first,
    from: starts[first],
    to: starts[last] + lines[last].length,
  };
}

/** Writes photos back over `from`..`to`, leaving the cursor in one's text. */
function rewrite(
  photos: PhotoLine[],
  index: number,
  gap: string,
  from: number,
  to: number,
): Edit {
  const lines = photos.map(writePhoto);
  const before = lines.slice(0, index).map((line) => line + gap).join("");
  return {
    from,
    to,
    text: lines.join(gap),
    cursor: from + before.length + "![".length,
  };
}

/** Sets the width of the cursor's photo, or of its whole row. */
export function resizePhotos(
  body: string,
  cursor: number,
  size: number,
): Edit | null {
  const row = photoRowAt(body, cursor);
  if (!row) return null;
  const photos = row.photos.map((photo) => ({ ...photo, size }));
  return rewrite(photos, row.index, "\n", row.from, row.to);
}

/** Puts the cursor's photo beside the next one (or the one before), or
 *  splits its row up again. Null when there's no photo to pair it with. */
export function toggleSideBySide(body: string, cursor: number): Edit | null {
  const row = photoRowAt(body, cursor);
  if (!row) return null;
  if (row.photos.length > 1) {
    return rewrite(row.photos, row.index, "\n\n", row.from, row.to);
  }
  const gapAfter = /^\s*\n/.exec(body.slice(row.to))?.[0].length ?? 0;
  const next = gapAfter ? photoRowAt(body, row.to + gapAfter) : null;
  if (next) {
    return rewrite([...row.photos, ...next.photos], 0, "\n", row.from, next.to);
  }
  const before = body.slice(0, row.from).trimEnd().length;
  const last = before ? photoRowAt(body, before) : null;
  if (last) {
    const photos = [...last.photos, ...row.photos];
    return rewrite(photos, photos.length - 1, "\n", last.from, row.to);
  }
  return null;
}

/** Makes room for text above the cursor's photo and puts the cursor there. */
export function writeAbove(body: string, cursor: number): Edit | null {
  const row = photoRowAt(body, cursor);
  if (!row) return null;
  const photo = row.photos[row.index];
  const lineStart = body.lastIndexOf("\n", cursor - 1) + 1;
  const lineEnd = body.indexOf("\n", cursor);
  const to = lineEnd === -1 ? body.length : lineEnd;
  const line = writePhoto(photo);
  const text = photo.above ? line : `![ | ${line.slice("![".length)}`.replace("| ]", "|]");
  return {
    from: lineStart,
    to,
    text,
    cursor: lineStart + "![".length + photo.above.length,
  };
}

/** Points every use of one photo at its new address. */
export function swapPhoto(body: string, from: string, to: string): Edit | null {
  const first = body.indexOf(from);
  if (first === -1) return null;
  const end = body.lastIndexOf(from) + from.length;
  const text = body.slice(first, end).replaceAll(from, to);
  const after = body.slice(0, first) + text + body.slice(end);
  const line = findPhoto(after, to, 0);
  return { from: first, to: end, text, cursor: line === -1 ? first : line };
}

/** "/blog-photos/old-lb-1600x740.webp" -> "old-lb"; null for other addresses. */
export function photoName(src: string): string | null {
  const file = src.startsWith(`/${PHOTO_PATH}/`) && src.split("/").pop();
  return file ? file.replace(/(-[0-9a-f]{8})?(-\d+x\d+)?\.\w+$/, "") : null;
}

/** Where the `nth` photo with this address is in the post, or -1. */
export function findPhoto(body: string, src: string, nth: number): number {
  let start = 0;
  let seen = 0;
  for (const line of body.split("\n")) {
    if (parsePhoto(line)?.src === src && seen++ === nth) {
      const text = line.indexOf("![");
      return text === -1 ? start : start + text + "![".length;
    }
    start += line.length + 1;
  }
  return -1;
}

/** "2026-12-11" -> "> [!update 12/11/26] ", ready to type after. */
export function updateBlock(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `> [!update ${m}/${d}/${String(y).slice(-2)}] `;
}

/** An update's date as the site writes dates, or as typed if it isn't one. */
export function updateDate(typed: string): string {
  const us = /^(\d{1,2})\/(\d{1,2})\/(?:20)?(\d{2})$/.exec(typed.trim());
  const iso = us
    ? `20${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`
    : typed.trim();
  return /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(iso) ? formatDate(iso) : typed.trim();
}

/** "2026-11-13" -> "nov 13, 2026", without timezone drift. */
export function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const month = [
    "jan", "feb", "mar", "apr", "may", "jun",
    "jul", "aug", "sep", "oct", "nov", "dec",
  ][m - 1];
  return `${month} ${d}, ${y}`;
}
