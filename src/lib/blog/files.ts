/** Reads and writes the post files for the blog editor (npm run dev only). */

import fs from "node:fs";
import path from "node:path";
import {
  composePost,
  fileName,
  parseTags,
  SLUG,
  type PostFields,
  type PostFile,
} from "./compose";
import { parseFrontmatter } from "./markdown";
import { isRealDate, POSTS_DIR } from "./posts";

/** A problem the writer can fix; the message is shown to them. */
export class PostError extends Error {}

function readPostFile(dir: string, file: string): PostFile {
  const full = path.join(dir, file);
  const { data, body } = parseFrontmatter(fs.readFileSync(full, "utf8"));
  const draft = file.startsWith("_");
  return {
    file,
    draft,
    version: fs.statSync(full).mtimeMs,
    slug: file.slice(draft ? 1 : 0, -3),
    title: data.title ?? "",
    date: data.date ?? "",
    summary: data.summary ?? "",
    tags: parseTags(data.tags ?? "").join(", "),
    body: body.trimEnd(),
  };
}

/** Every post and draft: drafts first, then newest first. */
export function listPostFiles(dir: string = POSTS_DIR): PostFile[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => /\.md$/i.test(file) && !/^readme\.md$/i.test(file))
    .map((file) => readPostFile(dir, file))
    .sort(
      (a, b) =>
        Number(b.draft) - Number(a.draft) ||
        b.date.localeCompare(a.date) ||
        a.file.localeCompare(b.file),
    );
}

/**
 * Saves a post or draft and returns its file name. `from` is the file being
 * edited, if any: it is renamed when its address or draft state changed.
 * Never writes over a different post, or over changes made to this one since
 * the editor read it.
 */
export function savePost(
  fields: PostFields,
  draft: boolean,
  from: { file: string; version: number } | null,
  dir: string = POSTS_DIR,
): string {
  if (!fields.title.trim()) throw new PostError("give it a title first");
  if (!SLUG.test(fields.slug)) {
    throw new PostError("the address can only be lowercase-words-with-dashes");
  }
  if (!isRealDate(fields.date)) throw new PostError("pick a date");
  if (!draft && !fields.body.trim()) throw new PostError("the post is empty");

  // Only a file the editor listed can be renamed, never an arbitrary path.
  if (from) {
    const now = listPostFiles(dir).find((p) => p.file === from.file);
    if (!now) {
      throw new PostError(`${from.file} isn't there any more. Reload the page`);
    }
    if (now.version !== from.version) {
      throw new PostError(
        `${from.file} was changed outside this tab. Copy anything you want to keep, then reload the page`,
      );
    }
  }

  const file = fileName(fields.slug, draft);
  const target = path.join(dir, file);
  // Windows and macOS treat _Idea.md and _idea.md as the same file.
  const same = from?.file.toLowerCase() === file.toLowerCase();
  if (!same && fs.existsSync(target)) {
    throw new PostError(`${file} already exists. Change the address`);
  }
  fs.mkdirSync(dir, { recursive: true });
  // Write it all before touching the post: a save that fails part way leaves
  // the old file as it was, and never a half-written or half-published one.
  const temp = `${target}.tmp`;
  try {
    fs.writeFileSync(temp, composePost(fields), "utf8");
    if (from && same && from.file !== file) {
      fs.renameSync(path.join(dir, from.file), target); // only its case changed
    }
    fs.renameSync(temp, target);
  } catch (err) {
    fs.rmSync(temp, { force: true });
    throw err;
  }
  if (from && !same) fs.rmSync(path.join(dir, from.file));
  return file;
}
