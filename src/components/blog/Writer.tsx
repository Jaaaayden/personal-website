"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import blog from "@/app/blog/blog.module.css";
import { STARTER_TAGS } from "@/content/blogTags";
import {
  countTags,
  findPhoto,
  formatDate,
  insertBlock,
  parseTags,
  PHOTO_PATH,
  photoBlock,
  photoName,
  slugify,
  swapPhoto,
  tidyField,
  updateBlock,
  type Edit,
  type PostFields,
  type PostFile,
} from "@/lib/blog/compose";
import { renderMarkdown } from "@/lib/blog/markdown";
import PhotoBar from "./PhotoBar";
import styles from "./writer.module.css";

interface WriterProps {
  initialFiles: PostFile[];
  /** The file to open; a new post when null or missing. */
  initialFile: string | null;
  today: string;
}

/** POSTs to the editor's API; throws an error worth showing. */
async function send(url: string, type: string, body: BodyInit) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": type },
    body,
  }).catch(() => {
    throw new Error("can't reach the dev server; is npm run dev still running?");
  });
  // A crash answers with a web page instead of JSON.
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(
      data?.error ?? "the dev server hit an error; restarting it may help",
    );
  }
  return data;
}

const FIELDS = ["slug", "title", "date", "summary", "tags", "body"] as const;

/** Write a post, see it as it will look, save it into src/content/blog. */
export default function Writer({
  initialFiles,
  initialFile,
  today,
}: WriterProps) {
  const blank: PostFields = {
    slug: "",
    title: "",
    date: today,
    summary: "",
    tags: "",
    body: "",
  };
  const [files, setFiles] = useState(initialFiles);
  const [open, setOpen] = useState<PostFile | null>(
    () => initialFiles.find((f) => f.file === initialFile) ?? null,
  );
  const [fields, setFields] = useState<PostFields>(open ?? blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [adding, setAdding] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  /** Until the post has been clicked into, photos go at its end. */
  const placedCursor = useRef(false);

  // A new post's address follows its title until it's typed by hand.
  const slug = fields.slug || (open ? "" : slugify(fields.title));
  const saved = open ?? blank;
  const dirty = FIELDS.some((key) => tidyField(key, fields[key]) !== saved[key]);
  const tags = parseTags(fields.tags);
  const knownTags = countTags(files.map((f) => ({ tags: parseTags(f.tags) })));
  const offeredTags = [
    ...new Set([...knownTags.map((t) => t.tag), ...STARTER_TAGS]),
  ];
  const published = open !== null && !open.draft;
  const html = useMemo(() => renderMarkdown(fields.body, true), [fields.body]);

  const edit = (key: keyof PostFields, value: string) => {
    setFields((now) => ({ ...now, [key]: value }));
    setJustSaved(false);
    setError(null);
  };

  const show = (file: string) => {
    if (dirty && !window.confirm("Leave without saving your changes?")) return;
    const next = files.find((f) => f.file === file) ?? null;
    setOpen(next);
    setFields(next ?? blank);
    setJustSaved(false);
    setError(null);
    placedCursor.current = false;
  };

  const apply = ({ from, to, text, cursor }: Edit) => {
    const box = bodyRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(from, to);
    // Deprecated, but the only way to insert that Ctrl+Z can undo. It fires
    // the textarea's change event, which updates the fields.
    document.execCommand("insertText", false, text);
    box.setSelectionRange(cursor, cursor);
  };

  const insert = (block: string, caret?: number) => {
    const box = bodyRef.current;
    if (!box) return;
    const cursor = placedCursor.current ? box.selectionEnd : box.value.length;
    const added = insertBlock(box.value, cursor, block, caret);
    apply({ ...added, from: added.at, to: added.at });
  };

  const rename = async (src: string) => {
    const was = photoName(src) ?? "";
    const name = window.prompt("Name this photo, like old-lb", was);
    if (!name || name === was) return;
    setError(null);
    try {
      const renamed = await send(
        "/api/posts/photos/rename",
        "application/json",
        JSON.stringify({ src, name }),
      );
      const edit = swapPhoto(bodyRef.current?.value ?? "", src, renamed.src);
      if (edit) apply(edit);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  /** Clicking a photo or video in the preview puts the cursor on its line. */
  const pickPhoto = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    const link = target.closest("figure > a");
    const box = bodyRef.current;
    if (!link || !box) return;
    e.preventDefault(); // it leads to the full photo, or to YouTube
    const src = link.getAttribute("href")!;
    const same = [...e.currentTarget.querySelectorAll("figure > a")].filter(
      (other) => other.getAttribute("href") === src,
    );
    const at = findPhoto(box.value, src, same.indexOf(link));
    if (at === -1) return;
    // Focusing scrolls the textarea to the cursor, so place it first.
    box.blur();
    box.setSelectionRange(at, at);
    box.focus();
  };

  const addPhotos = async (picked: FileList | File[]) => {
    const photos = Array.from(picked);
    if (!photos.length || adding) return;
    setAdding(true);
    setError(null);
    const srcs: string[] = [];
    let problem: string | null = null;
    for (const photo of photos) {
      try {
        const { src } = await send(
          `/api/posts/photos?name=${encodeURIComponent(photo.name)}`,
          // Windows doesn't know some photo types; the server looks inside.
          photo.type || "image/unknown",
          photo,
        );
        srcs.push(src);
      } catch (err) {
        problem = (err as Error).message;
      }
    }
    if (srcs.length) {
      const { block, caret } = photoBlock(srcs);
      insert(block, caret);
    }
    setError(problem);
    setAdding(false);
  };

  const save = async (draft: boolean) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const data = await send(
        "/api/posts",
        "application/json",
        JSON.stringify({ ...fields, slug, draft, from: open?.file, version: open?.version }),
      );
      const now = (data.files as PostFile[]).find((f) => f.file === data.file)!;
      setFiles(data.files);
      setOpen(now);
      // The address is settled now; the rest stays as typed, so the cursor
      // and anything typed during the save are left alone.
      setFields((typed) => ({ ...typed, slug: now.slug }));
      setJustSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // Ctrl/Cmd+S saves without changing whether the post is a draft.
  const saveRef = useRef(() => {});
  useEffect(() => {
    saveRef.current = () => void save(!published);
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      saveRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    // Links inside the site swap the page without a beforeunload.
    const ask = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a");
      if (!link || link.target === "_blank" || link.origin !== location.origin) {
        return;
      }
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (window.confirm("Leave without saving your changes?")) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("click", ask, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("click", ask, true);
    };
  }, [dirty]);

  const option = (f: PostFile) => (
    <option key={f.file} value={f.file}>
      {f.title || f.slug}
    </option>
  );
  const drafts = files.filter((f) => f.draft);
  const posts = files.filter((f) => !f.draft);

  return (
    <main
      className={styles.main}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        void addPhotos(e.dataTransfer.files);
      }}
    >
      <header className={styles.header}>
        <h1 className={blog.title}>write</h1>
        <select
          className={`${styles.input} ${styles.picker}`}
          aria-label="Post to edit"
          value={open?.file ?? ""}
          // What's being saved or added belongs to the post that's open.
          disabled={saving || adding}
          onChange={(e) => show(e.target.value)}
        >
          <option value="">+ new post</option>
          {drafts.length > 0 && (
            <optgroup label="drafts">{drafts.map(option)}</optgroup>
          )}
          {posts.length > 0 && (
            <optgroup label="posts">{posts.map(option)}</optgroup>
          )}
        </select>
      </header>

      <div className={styles.columns}>
        <form
          className={styles.form}
          // Enter in a field must not publish; only the button does.
          onSubmit={(e) => e.preventDefault()}
        >
          <label className={styles.field}>
            <span className={styles.label}>title</span>
            <input
              className={styles.input}
              value={fields.title}
              onChange={(e) => edit("title", e.target.value)}
              placeholder="late night ramen"
            />
          </label>
          <div className={styles.row}>
            <label className={styles.field}>
              <span className={styles.label}>address: /blog/…</span>
              <input
                className={`${styles.input} mono`}
                value={slug}
                onChange={(e) => edit("slug", e.target.value)}
                placeholder="late-night-ramen"
                spellCheck={false}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>date</span>
              <input
                type="date"
                className={styles.input}
                value={fields.date}
                onChange={(e) => edit("date", e.target.value)}
              />
            </label>
          </div>
          <label className={styles.field}>
            <span className={styles.label}>
              summary (optional, shown in the list)
            </span>
            <input
              className={styles.input}
              value={fields.summary}
              onChange={(e) => edit("summary", e.target.value)}
            />
          </label>
          <div className={styles.field}>
            <label className={styles.field}>
              <span className={styles.label}>
                tags (optional, the filters on /blog)
              </span>
              <input
                className={styles.input}
                value={fields.tags}
                onChange={(e) => edit("tags", e.target.value)}
                placeholder="fun, random thoughts"
              />
            </label>
            <div className={`${blog.chips} mono`} role="group" aria-label="Tags">
              {offeredTags.map((tag) => {
                const on = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={on}
                    className={`${blog.chip} ${on ? blog.chipActive : ""}`}
                    onClick={() =>
                      edit(
                        "tags",
                        (on
                          ? tags.filter((t) => t !== tag)
                          : [...tags, tag]
                        ).join(", "),
                      )
                    }
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <label className={styles.field}>
            <span className={styles.label}>post</span>
            <textarea
              ref={bodyRef}
              className={`${styles.input} ${styles.body} mono`}
              onFocus={() => {
                placedCursor.current = true;
              }}
              onPaste={(e) => {
                // Word and Excel put a picture of copied text alongside it.
                const { files: pasted, types } = e.clipboardData;
                if (!pasted.length || types.includes("text/plain")) return;
                e.preventDefault();
                void addPhotos(pasted);
              }}
              value={fields.body}
              onChange={(e) => edit("body", e.target.value)}
            />
          </label>
          <PhotoBar body={fields.body} box={bodyRef} onEdit={apply} onRename={rename} />
          <p className={`${styles.hint} mono`}>
            **bold** *italic* [link](https://…) ## heading - list &gt; quote
            `code` · a youtube link on its own line = the video
          </p>

          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-accent"
              disabled={saving}
              onClick={() => void save(false)}
            >
              {published ? "save" : "publish"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={() => void save(true)}
            >
              {published ? "move to drafts" : "save draft"}
            </button>
            <button
              type="button"
              className="btn"
              title="A dated note: > [!update 12/11/26] …"
              onClick={() => insert(updateBlock(today))}
            >
              + update
            </button>
            <button
              type="button"
              className="btn"
              title="A line across the post: ---"
              onClick={() => insert("---\n\n")}
            >
              + line
            </button>
            <label className={`btn ${styles.photoButton}`}>
              {adding ? "adding…" : "+ photos"}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={adding}
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  e.target.value = ""; // so the same photo can be picked again
                  void addPhotos(picked);
                }}
              />
            </label>
            <span className={styles.hint}>or paste / drop photos</span>
            {dirty && <span className={styles.hint}>unsaved changes</span>}
          </div>
          <p className={styles.status} role="status">
            {error && <span className={styles.error}>{error}</span>}
            {justSaved && open && (
              <>
                saved <code>src/content/blog/{open.file}</code>.{" "}
                {open.draft ? (
                  "drafts stay off the site."
                ) : (
                  <>
                    commit it
                    {open.body.includes(`(/${PHOTO_PATH}/`) && (
                      <>
                        {" "}
                        with <code>public/{PHOTO_PATH}</code>
                      </>
                    )}
                    , and it goes live once it reaches main.{" "}
                    <Link href={`/blog/${open.slug}`}>view it</Link>
                  </>
                )}
              </>
            )}
          </p>
        </form>

        <section className={`card ${styles.preview}`} aria-label="Preview">
          <header className={blog.postHeader}>
            <h2 className={blog.title}>{fields.title || "untitled"}</h2>
            <time className={`${blog.date} mono`}>
              {fields.date && formatDate(fields.date)}
            </time>
            {tags.length > 0 && (
              <div className={`${blog.chips} mono`}>
                {tags.map((tag) => (
                  <span key={tag} className={blog.chip}>
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </header>
          {/* renderMarkdown escapes all post text */}
          <div
            className={blog.prose}
            onClick={pickPhoto}
            dangerouslySetInnerHTML={{
              __html: html || "<p>the preview shows up here.</p>",
            }}
          />
        </section>
      </div>
    </main>
  );
}
