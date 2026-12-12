/**
 * Tiny frontmatter + markdown renderer for blog posts. Supports paragraphs,
 * headings, links, ![caption](photo), **bold**, *italic*, `inline code`,
 * fenced code blocks, photos (![above | below](photo 50%), side by side when
 * their lines touch), YouTube links alone on a line (the same, as videos),
 * - / 1. lists (indent to nest), > blockquotes, > [!update 12/11/26] notes and
 * --- rules. Everything else is plain text,
 * and all text is HTML-escaped, so a post can never inject markup.
 */

import {
  parsePhoto,
  parseVideo,
  updateDate,
  type PhotoLine,
} from "./compose";

export type Frontmatter = Record<string, string>;

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Inverse of escapeHtml. */
export function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Normalizes line endings and drops a leading BOM. */
function normalize(source: string): string {
  return source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

/** Splits `---`-fenced `key: value` lines off the top of a file. */
export function parseFrontmatter(source: string): {
  data: Frontmatter;
  body: string;
} {
  const text = normalize(source);
  const match = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  if (!match) return { data: {}, body: text };

  const data: Frontmatter = {};
  for (const line of match[1].split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    if (
      value.length >= 2 &&
      (value[0] === '"' || value[0] === "'") &&
      value.at(-1) === value[0]
    ) {
      value = value.slice(1, -1);
    }
    if (key) data[key] = value;
  }
  return { data, body: text.slice(match[0].length) };
}

/** Only web, mail and same-site links survive; `javascript:` etc. do not. */
function safeHref(raw: string): string | null {
  // Strip whitespace/control chars browsers ignore inside a scheme.
  const url = raw.replace(/[\u0000- ]/g, "");
  if (/^(https?:|mailto:)/i.test(url)) return url;
  // Relative or anchor links: no scheme before the first / ? #.
  const firstDelim = url.search(/[/?#]/);
  const colon = url.indexOf(":");
  if (colon === -1 || (firstDelim !== -1 && firstDelim < colon)) return url;
  return null;
}

function safePhoto(raw: string): string | null {
  const src = safeHref(raw);
  return src === null || /^mailto:/i.test(src) ? null : src;
}

/** Width and height, when the name ends in them (see photos.ts). */
function photoSize(src: string): [w: number, h: number] | null {
  const video = parseVideo(src);
  if (video) return video.short ? [9, 16] : [16, 9];
  const size = /-(\d+)x(\d+)\.\w+$/.exec(src);
  return size && Number(size[2]) ? [Number(size[1]), Number(size[2])] : null;
}

/**
 * One <img>. Knowing its size lets the page hold the space while it loads.
 * `tall` keeps a photo on its own within a screen's height.
 */
function renderImg(alt: string, src: string, tall: boolean): string {
  const size = photoSize(src);
  const box = size ? ` width="${size[0]}" height="${size[1]}"` : "";
  const fit =
    size && tall
      ? ` style="max-width:min(100%,${Math.round((size[0] / size[1]) * 80)}vh)"`
      : "";
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${box}${fit} loading="lazy" />`;
}

/**
 * A YouTube player, or with `stills` a picture of the video: the editor's
 * preview is redrawn as you type, which would reload a player every time.
 */
function renderVideo(title: string, src: string, stills: boolean, tall: boolean): string {
  const { id, start, short } = parseVideo(src)!;
  const [w, h] = short ? [9, 16] : [16, 9];
  const fit = tall ? `;max-width:min(100%,${Math.round((w / h) * 80)}vh)` : "";
  const style = `style="aspect-ratio:${w}/${h}${fit}"`;
  const name = escapeHtml(title || "YouTube video");
  return stills
    ? `<a href="${escapeHtml(src)}" data-video><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="${name}" ${style} /></a>`
    : `<iframe src="https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ""}" title="${name}" ${style} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe>`;
}

/** A video, or a photo that opens full size when clicked, with its text. */
function renderFigure(
  photo: PhotoLine,
  src: string,
  inRow: boolean,
  stills: boolean,
): string {
  const alt = [photo.above, photo.below].filter(Boolean).map(toPlainInline);
  const name = alt.length ? "" : ' aria-label="open photo"';
  const media = parseVideo(src)
    ? renderVideo(alt.join(": "), src, stills, !inRow)
    : `<a href="${escapeHtml(src)}" target="_blank" rel="noreferrer"${name}>${renderImg(alt.join(": "), src, !inRow)}</a>`;
  const above = photo.above ? `<p data-above>${renderInline(photo.above)}</p>` : "";
  const below = photo.below
    ? `<figcaption>${renderInline(photo.below)}</figcaption>`
    : "";
  const size =
    !inRow && photo.size < 100 ? ` style="--size:${photo.size}%"` : "";
  return `<figure${size}>${above}${media}${below}</figure>`;
}

/** Photos and videos whose lines touch: side by side, at the same height. */
function renderPhotos(photos: PhotoLine[], stills: boolean): string {
  const shown = photos.flatMap((photo) => {
    const src = safePhoto(photo.src);
    return src === null ? [] : [{ photo, src }];
  });
  if (!shown.length) {
    const text = photos.flatMap((p) => [p.above, p.below]).filter(Boolean);
    return text.length ? `<p>${renderInline(text.join("\n"))}</p>` : "";
  }
  if (shown.length === 1) {
    return renderFigure(shown[0].photo, shown[0].src, false, stills);
  }
  const columns = shown.map(({ src }) => {
    const [w, h] = photoSize(src) ?? [1, 1];
    return `minmax(0,${(w / h).toFixed(3)}fr)`;
  });
  const size = Math.max(...shown.map(({ photo }) => photo.size));
  const figures = shown.map(({ photo, src }) => renderFigure(photo, src, true, stills));
  return `<div data-row style="--columns:${columns.join(" ")}${size < 100 ? `;--size:${size}%` : ""}">${figures.join("")}</div>`;
}

/** Placeholder delimiters; stripped from input so they can't be forged. */
const PH_OPEN = "\u0000";
const PH_CLOSE = "\u0001";

/** Renders one line/paragraph of inline markdown to escaped HTML. */
export function renderInline(text: string): string {
  const stash: string[] = [];
  const hold = (html: string) => `${PH_OPEN}${stash.push(html) - 1}${PH_CLOSE}`;

  let out = text.replace(/[\u0000\u0001]/g, "");

  // Code spans first: their contents are literal, never formatted.
  out = out.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, _ticks, code: string) =>
    hold(`<code>${escapeHtml(code)}</code>`)
  );

  out = escapeHtml(out);

  // ![caption](photo) in the middle of a line; before links, which it contains.
  out = out.replace(
    /!\[((?:[^[\]]|\[[^[\]]*\])*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+\d{1,3}%)?\)/g,
    (_, alt: string, raw: string) => {
      const src = safePhoto(unescapeHtml(raw));
      return src === null ? alt : hold(renderImg(unescapeHtml(alt), src, true));
    },
  );

  // [text](url) — url was escaped above, which is what an attribute needs.
  // URLs may hold one level of balanced parens, e.g. wiki/Foo_(bar).
  out = out.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_, label: string, href: string) => {
    const safe = safeHref(unescapeHtml(href));
    if (safe === null) return formatEmphasis(label);
    const external = /^https?:/i.test(safe);
    const attrs = external ? ' target="_blank" rel="noreferrer"' : "";
    return hold(`<a href="${escapeHtml(safe)}"${attrs}>${formatEmphasis(label)}</a>`);
  });

  out = formatEmphasis(out);

  // Stash entries can contain earlier placeholders (code inside a link
  // label), so restore until none are left.
  const placeholder = new RegExp(`${PH_OPEN}(\\d+)${PH_CLOSE}`, "g");
  for (let depth = 0; depth <= stash.length && out.includes(PH_OPEN); depth++) {
    out = out.replace(placeholder, (_, i: string) => stash[Number(i)]);
  }
  return out;
}

function formatEmphasis(html: string): string {
  return html
    .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, "$1<strong>$2</strong>")
    .replace(/\*(?=\S)([^*]*?\S)\*/g, "<em>$1</em>")
    .replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, "$1<em>$2</em>");
}

const FENCE = /^\s*(```+|~~~+)\s*([\w+-]*)\s*$/;
const HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const ORDERED = /^\s*(\d+)[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
/** A quote that opens with [!update] is a later note; the date is optional. */
const UPDATE = /^\s*\[!update(?:\s+([^\]]+))?\]\s*(.*)$/i;

/**
 * Renders a markdown body to HTML. Headings shift down one level (`#` → h2)
 * because the post title is the page's only h1. `stills` shows videos as
 * pictures (see renderVideo).
 */
export function renderMarkdown(source: string, stills = false): string {
  const lines = normalize(source).split("\n");
  const html: string[] = [];
  let i = 0;

  const isBlockStart = (line: string) =>
    FENCE.test(line) ||
    HEADING.test(line) ||
    parsePhoto(line) !== null ||
    RULE.test(line) ||
    BULLET.test(line) ||
    // Like CommonMark, only "1." starts a list mid-paragraph, so a wrapped
    // line such as "1999. it was cold" stays prose.
    ORDERED.exec(line)?.[1] === "1" ||
    QUOTE.test(line);

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1];
      const lang = fence[2];
      const code: string[] = [];
      i++;
      // Closing fence: same character, at least as long, nothing else.
      const closing = new RegExp(`^\\s*\\${marker[0]}{${marker.length},}\\s*$`);
      while (i < lines.length && !closing.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // closing fence (or end of file)
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      html.push(`<pre><code${cls}>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = Math.min(heading[1].length + 1, 6);
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    const photos: PhotoLine[] = [];
    for (let p = parsePhoto(line); p; p = parsePhoto(lines[i] ?? "")) {
      photos.push(p);
      i++;
    }
    if (photos.length) {
      html.push(renderPhotos(photos, stills));
      continue;
    }

    if (RULE.test(line)) {
      html.push("<hr />");
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) {
        inner.push(QUOTE.exec(lines[i])![1]);
        i++;
      }
      const update = UPDATE.exec(inner[0]);
      if (update) {
        const when = update[1] ? ` · ${escapeHtml(updateDate(update[1]))}` : "";
        const body = renderMarkdown([update[2], ...inner.slice(1)].join("\n"), stills);
        html.push(`<aside><small>update${when}</small>\n${body}</aside>`);
        continue;
      }
      html.push(`<blockquote>${renderMarkdown(inner.join("\n"), stills)}</blockquote>`);
      continue;
    }

    if (ORDERED.test(line) || BULLET.test(line)) {
      const parsed = parseList(lines, i, stills);
      html.push(parsed.html);
      i = parsed.next;
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !(para.length && isBlockStart(lines[i]))) {
      para.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(para.join("\n"))}</p>`);
  }

  return html.join("\n");
}

const indentOf = (line: string) => /^ */.exec(line.replace(/\t/g, "    "))![0].length;

/**
 * Parses a list starting at lines[start]. Lines indented past the marker
 * belong to the last item: plain text joins its line, and anything from a
 * nested marker on renders inside the item (e.g. a sub-list).
 */
function parseList(
  lines: string[],
  start: number,
  stills: boolean,
): { html: string; next: number } {
  const first = lines[start];
  const ordered = ORDERED.test(first);
  const pattern = ordered ? ORDERED : BULLET;
  const base = indentOf(first);
  const items: { text: string; children: string[] }[] = [];
  let i = start;

  while (i < lines.length) {
    const line = lines[i];
    const indent = indentOf(line);
    const m = indent <= base + 1 ? pattern.exec(line) : null;
    if (m) {
      items.push({ text: ordered ? m[2] : m[1], children: [] });
    } else if (!line.trim()) {
      // A blank line only continues the list if an indented line follows.
      const next = lines.slice(i + 1).find((l) => l.trim());
      if (next === undefined || indentOf(next) <= base) break;
      items.at(-1)!.children.push("");
    } else if (indent > base && items.length) {
      const item = items.at(-1)!;
      const nested = BULLET.test(line) || ORDERED.test(line);
      if (!item.children.length && !nested) item.text += ` ${line.trim()}`;
      else item.children.push(line);
    } else {
      break;
    }
    i++;
  }

  const lis = items.map(({ text, children }) => {
    if (!children.length) return `<li>${renderInline(text)}</li>`;
    const pad = Math.min(...children.filter((l) => l.trim()).map(indentOf));
    const body = children.map((l) => l.replace(/\t/g, "    ").slice(pad)).join("\n");
    return `<li>${renderInline(text)}${renderMarkdown(body, stills)}</li>`;
  });
  const tag = ordered ? "ol" : "ul";
  const startNum = ordered ? Number(ORDERED.exec(first)![1]) : 1;
  const startAttr = startNum !== 1 ? ` start="${startNum}"` : "";
  return { html: `<${tag}${startAttr}>${lis.join("")}</${tag}>`, next: i };
}

/** Inline markdown → plain text, for a photo's alt text. */
function toPlainInline(text: string): string {
  return unescapeHtml(renderInline(text).replace(/<[^>]+>/g, ""));
}

/** Markdown → plain text, for previews and meta descriptions. */
export function toPlainText(source: string): string {
  const text = renderMarkdown(source)
    .replace(/<\/?(?:p|h\d|li|ul|ol|blockquote|pre|hr|div|figure|figcaption|aside|small)\b[^>]*>/g, " ")
    .replace(/<[^>]+>/g, "");
  return unescapeHtml(text).replace(/\s+/g, " ").trim();
}
