/** Renames photos from the blog editor (npm run dev only). */

import fs from "node:fs";
import path from "node:path";
import { PHOTO_PATH, slugify } from "./compose";
import { PostError } from "./files";
import { POSTS_DIR } from "./posts";

export const PHOTOS_DIR = path.join(process.cwd(), "public", PHOTO_PATH);

/** Old names of renamed photos, removed once no saved post uses them. Global
 *  because `next dev` can load this file separately for each route. */
const shared = globalThis as { renamedBlogPhotos?: Set<string> };
const renamed = (shared.renamedBlogPhotos ??= new Set());

/**
 * Gives a photo a new name and returns its new address. The old file stays
 * until the post is saved: until then the saved post still points at it, and
 * so does the text after a Ctrl+Z.
 */
export function renamePhoto(
  src: string,
  name: string,
  dir: string = PHOTOS_DIR,
): string {
  const file = new RegExp(`^/${PHOTO_PATH}/([\\w-]+\\.webp)$`).exec(src)?.[1];
  if (!file || !fs.existsSync(path.join(dir, file))) {
    throw new PostError("that photo isn't in the blog's folder");
  }
  const base = slugify(name);
  if (!base) throw new PostError("a photo's name needs letters or numbers");
  const size = /-\d+x\d+(?=\.webp$)/.exec(file)?.[0] ?? "";
  const next = `${base}${size}.webp`;
  if (next === file) return src;
  const from = path.join(dir, file);
  const to = path.join(dir, next);
  if (fs.existsSync(to) && !fs.readFileSync(to).equals(fs.readFileSync(from))) {
    throw new PostError(`another photo is already called ${base}`);
  }
  fs.copyFileSync(from, to);
  renamed.add(file);
  renamed.delete(next);
  return `/${PHOTO_PATH}/${next}`;
}

/** Removes the old copies of renamed photos that no saved post or draft uses. */
export function clearRenamed(
  dir: string = PHOTOS_DIR,
  postsDir: string = POSTS_DIR,
): void {
  if (!renamed.size) return;
  const posts = fs
    .readdirSync(postsDir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => fs.readFileSync(path.join(postsDir, file), "utf8"))
    .join("\n");
  for (const file of renamed) {
    if (posts.includes(`/${PHOTO_PATH}/${file}`)) continue;
    fs.rmSync(path.join(dir, file), { force: true });
    renamed.delete(file);
  }
}
