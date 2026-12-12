/** Renames photos from the blog editor (npm run dev only). */

import fs from "node:fs";
import path from "node:path";
import { PHOTO_PATH, slugify } from "./compose";
import { PostError } from "./files";
import { POSTS_DIR } from "./posts";

export const PHOTOS_DIR = path.join(process.cwd(), "public", PHOTO_PATH);

/**
 * Photos renamed since the dev server started, by file name. An `old` name is
 * removed once no saved post uses it; its bytes are kept so undoing the rename
 * can bring it back. Global because `next dev` can load this file separately
 * for each route.
 */
const shared = globalThis as {
  blogPhotoRenames?: Map<string, { bytes: Buffer; old: boolean }>;
};
const renames = (shared.blogPhotoRenames ??= new Map());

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
  const bytes = fs.readFileSync(from);
  if (fs.existsSync(to) && !fs.readFileSync(to).equals(bytes)) {
    throw new PostError(`another photo is already called ${base}`);
  }
  fs.writeFileSync(to, bytes);
  renames.set(file, { bytes, old: true });
  renames.set(next, { bytes, old: false });
  return `/${PHOTO_PATH}/${next}`;
}

/** After a save: removes old names no post or draft uses, and puts back any
 *  renamed photo one does use. */
export function settleRenames(
  dir: string = PHOTOS_DIR,
  postsDir: string = POSTS_DIR,
): void {
  if (!renames.size) return;
  const posts = fs
    .readdirSync(postsDir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => fs.readFileSync(path.join(postsDir, file), "utf8"))
    .join("\n");
  for (const [file, { bytes, old }] of renames) {
    const full = path.join(dir, file);
    const used = posts.includes(`/${PHOTO_PATH}/${file}`);
    if (used && !fs.existsSync(full)) fs.writeFileSync(full, bytes);
    else if (!used && old) fs.rmSync(full, { force: true });
  }
}
