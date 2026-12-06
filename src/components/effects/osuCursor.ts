/**
 * The shop's osu! cursor: a white dot in a yellow ring with a soft yellow
 * glow, leaving a short comet trail of glow stamps. The shapes and colours
 * follow the cursor of the Moonshine skin I play with, drawn here in code.
 *
 * The cursor itself is handed to the browser as a real cursor image, so it
 * moves with the mouse exactly like the system pointer. (Drawn on a canvas
 * it trailed a frame or two behind, which made every click feel late.)
 * Only the trail is drawn on the effects canvas.
 */

/** Logical px. The dot is what you aim with; the glow is decoration. */
export const CURSOR_DOT_RADIUS = 5.5;
export const CURSOR_RING_RADIUS = 7.5;
/** 16 keeps the image at 32px, the largest a browser shows right up to the
    window's edge; bigger cursors fall back to the arrow there. */
export const CURSOR_GLOW_RADIUS = 16;
export const TRAIL_GLOW_RADIUS = 15;
/** Distance between trail stamps along the cursor's path. */
export const TRAIL_SPACING = 7;
/** Seconds a stamp takes to fade out. */
export const TRAIL_LIFE = 0.3;
/** Most stamps laid down by one pointer move, however far it jumped. */
const MAX_STAMPS_PER_MOVE = 40;

const YELLOW = "255, 236, 20";

export interface Point {
  x: number;
  y: number;
}

/**
 * Where to stamp the trail for a move from `from` to `to`: evenly spaced
 * along the segment, so a fast flick leaves a line and not scattered dots.
 * `carried` is the distance already travelled since the last stamp; the
 * second value returned is what to carry into the next move.
 */
export function trailStamps(
  from: Point,
  to: Point,
  carried: number,
  spacing = TRAIL_SPACING,
): [stamps: Point[], carried: number] {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return [[], carried];
  const stamps: Point[] = [];
  let along = spacing - carried;
  // A jump across the screen (alt-tab, touch) isn't a stroke to fill in.
  if (length / spacing > MAX_STAMPS_PER_MOVE) return [[{ ...to }], 0];
  while (along <= length) {
    const t = along / length;
    stamps.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    });
    along += spacing;
  }
  return [stamps, length - (along - spacing)];
}

function sprite(
  radius: number,
  pixelRatio: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const size = Math.ceil(radius * 2 * pixelRatio);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(pixelRatio, pixelRatio);
    ctx.translate(radius, radius);
    draw(ctx);
  }
  return canvas;
}

function glow(ctx: CanvasRenderingContext2D, radius: number, strength: number) {
  const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  fill.addColorStop(0, `rgba(${YELLOW}, ${strength})`);
  fill.addColorStop(0.45, `rgba(${YELLOW}, ${strength * 0.38})`);
  fill.addColorStop(1, `rgba(${YELLOW}, 0)`);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** The cursor image, at `pixelRatio` device pixels per CSS pixel. */
export function cursorSprite(pixelRatio: number): HTMLCanvasElement {
  return sprite(CURSOR_GLOW_RADIUS, pixelRatio, (ctx) => {
    glow(ctx, CURSOR_GLOW_RADIUS, 0.7);
    // A faint dark rim keeps the yellow ring readable on the light theme.
    ctx.beginPath();
    ctx.arc(0, 0, CURSOR_RING_RADIUS + 0.75, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(60, 48, 0, 0.35)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, CURSOR_RING_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${YELLOW})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, CURSOR_DOT_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  });
}

/** One stamp of the trail. */
export function trailSprite(pixelRatio: number): HTMLCanvasElement {
  return sprite(TRAIL_GLOW_RADIUS, pixelRatio, (ctx) => {
    glow(ctx, TRAIL_GLOW_RADIUS, 0.5);
  });
}

/**
 * The style rule that swaps the pointer for the cursor image wherever
 * <html data-osu-cursor> is set. Mouse users only. The first `cursor` line
 * is for browsers without image-set(); the second picks the sharper image
 * on dense screens. The hotspot is the image's centre.
 */
export function cursorRule(image1x: string, image2x: string): string {
  const spot = `${CURSOR_GLOW_RADIUS} ${CURSOR_GLOW_RADIUS}`;
  return [
    "@media (pointer: fine) {",
    "  html[data-osu-cursor], html[data-osu-cursor] * {",
    `    cursor: url("${image1x}") ${spot}, auto !important;`,
    `    cursor: image-set(url("${image1x}") 1x, url("${image2x}") 2x) ${spot}, auto !important;`,
    "  }",
    "}",
  ].join("\n");
}
