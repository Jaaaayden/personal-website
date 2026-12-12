"use client";

import { useEffect, useState, type RefObject } from "react";
import blog from "@/app/blog/blog.module.css";
import {
  parsePhoto,
  photoName,
  parseVideo,
  photoRowAt,
  resizePhotos,
  toggleSideBySide,
  writeAbove,
  type Edit,
} from "@/lib/blog/compose";
import styles from "./writer.module.css";

const SIZES = [33, 50, 75, 100];

/** Size and layout buttons for the photo or video the cursor is on. */
export default function PhotoBar({
  body,
  box,
  onEdit,
  onRename,
}: {
  body: string;
  box: RefObject<HTMLTextAreaElement | null>;
  onEdit: (edit: Edit) => void;
  onRename: (src: string) => void;
}) {
  const [cursor, setCursor] = useState(0);
  useEffect(() => {
    const read = () => {
      if (document.activeElement === box.current && box.current) {
        setCursor(box.current.selectionStart);
      }
    };
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, [box]);

  const row = photoRowAt(body, cursor);
  if (!row) {
    return (
      <p className={`${styles.photoBar} ${styles.hint}`}>
        {body.split("\n").some((line) => parsePhoto(line)) &&
          "click a photo or video in the preview to resize it"}
      </p>
    );
  }

  const size = Math.max(...row.photos.map((photo) => photo.size));
  const beside = row.photos.length > 1;
  const { src } = row.photos[row.index];
  const kind = parseVideo(src) ? "video" : "photo";
  const pair = toggleSideBySide(body, cursor);
  const button = (
    label: string,
    on: boolean | undefined,
    edit: Edit | null,
    title?: string,
  ) => (
    <button
      key={label}
      type="button"
      className={`${blog.chip} ${on ? blog.chipActive : ""}`}
      aria-pressed={on}
      disabled={!edit}
      title={title}
      // Keep the cursor where it is, in the photo's line.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => edit && onEdit(edit)}
    >
      {label}
    </button>
  );

  return (
    <div
      className={`${styles.photoBar} mono`}
      role="group"
      aria-label={beside ? "This row" : `This ${kind}`}
    >
      <span className={styles.hint}>{beside ? "row" : kind}</span>
      {SIZES.map((s) =>
        button(s === 100 ? "full" : `${s}%`, s === size, resizePhotos(body, cursor, s)),
      )}
      {button(
        "side by side",
        beside,
        pair,
        pair ? undefined : "Needs another photo or video right before or after this one",
      )}
      {button("text above", undefined, writeAbove(body, cursor))}
      {photoName(src) !== null && (
        <button
          type="button"
          className={blog.chip}
          title={src}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onRename(src)}
        >
          rename
        </button>
      )}
    </div>
  );
}
