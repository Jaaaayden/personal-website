/** Saves photos added in the blog editor (npm run dev only). */

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp, { type OutputInfo } from "sharp";
import { PHOTO_PATH, slugify } from "./compose";
import { PostError } from "./files";
import { PHOTOS_DIR } from "./renames";

/** Twice the post column's width, so photos stay sharp on phones. */
const MAX_SIDE = 1600;

/**
 * Shrinks a photo, turns it upright and saves it as WebP, leaving its
 * metadata (including where it was taken) behind. Returns its address. The
 * name ends in the size, which the renderer reads to reserve the space:
 * /blog-photos/ramen-1a2b3c4d-1600x1200.webp
 */
export async function savePhoto(
  original: Uint8Array,
  name: string,
  dir: string = PHOTOS_DIR,
): Promise<string> {
  let photo: { data: Buffer; info: OutputInfo };
  try {
    photo = await sharp(original, { animated: true })
      .autoOrient()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new PostError(
      `can't read ${name}. Try a JPG or PNG (iPhone HEIC photos need exporting first)`,
    );
  }
  const { data, info } = photo;
  // An animation's frames are stacked, so its full height isn't what's seen.
  const size = `${info.width}x${info.pageHeight ?? info.height}`;
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 8);
  const base = slugify(name.replace(/\.\w+$/, "")) || "photo";
  const file = `${base}-${hash}-${size}.webp`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, file), data);
  return `/${PHOTO_PATH}/${file}`;
}
