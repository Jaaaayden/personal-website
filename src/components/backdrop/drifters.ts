/**
 * The things that drift down the page background, and how each one moves and
 * is drawn. No DOM access here beyond the 2D context passed in, so the motion
 * can be unit-tested.
 */

export type DrifterKind =
  | "card"
  | "orbs"
  | "note"
  | "gem"
  | "circle"
  | "block"
  | "pip"
  | "spark";
export type Suit = "spade" | "heart" | "club" | "diamond";
/** Which set of drifters a page gets: see `KIND_CYCLES`. */
export type BackdropMode = "general" | "hobbies";

export interface Palette {
  ink: string;
  dim: string;
  accent: string;
  red: string;
  paper: string;
  edge: string;
  light: boolean;
}

export interface Drifter {
  kind: DrifterKind;
  /** World position; the backdrop wraps it onto the screen. */
  x: number;
  y: number;
  /** Where it was last drawn (after wrapping and scroll parallax). */
  screenX: number;
  screenY: number;
  /** 0 = far (small, faint, slow) … 1 = near. */
  depth: number;
  fall: number;
  drift: number;
  swayAmp: number;
  swayRate: number;
  phase: number;
  rot: number;
  spin: number;
  baseSpin: number;
  /** Tumble angle; cards show their back when cos(flip) < 0. */
  flip: number;
  flipRate: number;
  /** Extra velocity from the cursor, decaying back to zero. */
  pushX: number;
  pushY: number;
  suit: Suit;
  rank: string;
  /** Notes: a beamed pair instead of a single eighth note. */
  beamed: boolean;
  /** Hit circles: the combo number inside, and which combo colour. */
  combo: number;
  tint: number;
  /** Hit circles: 0 when the approach ring appears … 1 as it closes. */
  approach: number;
  /** Hit circles: seconds the ring takes to close. */
  approachTime: number;
  /** Hit circles: seconds since it appeared; negative while waiting to. */
  age: number;
  /** Hit circles: seconds into the hit burst, or -1 before the hit. */
  hitAge: number;
  /** Its place in the kind cycle, so the kind can follow the page's mode. */
  slot: number;
}

/**
 * What falls where. Most pages get plain symbols: music notes, the arcade's
 * gems, bare suit pips and four-point sparks. The hobbies tab swaps in the
 * things I do for fun: playing cards, osu! hit circles, grass blocks and the
 * twin planets.
 */
const KIND_CYCLES: Record<BackdropMode, DrifterKind[]> = {
  general: ["note", "gem", "pip", "spark", "note", "pip", "gem", "spark"],
  hobbies: [
    "card", "circle", "note", "block", "card", "orbs",
    "card", "gem", "circle", "card", "block", "note",
  ],
};

export function kindFor(slot: number, mode: BackdropMode): DrifterKind {
  const cycle = KIND_CYCLES[mode];
  return cycle[slot % cycle.length];
}
/** The two combo colours of the osu! skin I play with. */
const COMBO_COLORS = ["#9173e5", "#5ccccc"];
/** How long a hit circle's burst lasts. */
export const HIT_SECONDS = 0.55;
/** How many circle radii out the approach ring starts. */
const APPROACH_REACH = 3.6;
/** Seconds a hit circle takes to fade in. */
const CIRCLE_FADE_IN = 0.3;
const SUITS: Suit[] = ["spade", "heart", "club", "diamond"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
/** Top speed (px/s) a cursor shove can add: a nudge of ~50px, not a launch. */
const MAX_PUSH = 110;
const TAU = Math.PI * 2;

export function makeDrifter(
  width: number,
  height: number,
  index: number,
  random: () => number = Math.random,
  mode: BackdropMode = "hobbies"
): Drifter {
  const between = (lo: number, hi: number) => lo + (hi - lo) * random();
  // Skewed toward the distance, so near (large) drifters stay rare.
  const depth = Math.pow(random(), 1.25);
  const baseSpin = between(0.08, 0.45) * (random() < 0.5 ? -1 : 1);
  const x = between(0, width);
  const y = between(0, height);
  return {
    kind: kindFor(index, mode),
    slot: index,
    x,
    y,
    screenX: x,
    screenY: y,
    depth,
    fall: 9 + 24 * depth + between(0, 6),
    drift: between(-6, 6),
    swayAmp: between(8, 22),
    swayRate: between(0.3, 0.8),
    phase: between(0, TAU),
    rot: between(0, TAU),
    spin: baseSpin,
    baseSpin,
    flip: between(0, TAU),
    flipRate: between(0.35, 1.1) * (random() < 0.5 ? -1 : 1),
    pushX: 0,
    pushY: 0,
    suit: SUITS[Math.floor(random() * SUITS.length) % SUITS.length],
    rank: RANKS[Math.floor(random() * RANKS.length) % RANKS.length],
    beamed: random() < 0.4,
    combo: 1 + (Math.floor(random() * 9) % 9),
    tint: index % COMBO_COLORS.length,
    approach: 0,
    hitAge: -1,
    // Circles start partway through their approach, so they don't all
    // burst together a few seconds after the page loads.
    approachTime: between(2.6, 4.4),
    age: between(0, 2.4),
  };
}

/**
 * Bring the fleet to `target` drifters, in place. A drifter's slot decides
 * its kind, so the fleet always holds exactly slots 0 to target-1: shrinking
 * drops the highest slots (not whichever happen to sort last) and growing
 * fills the missing ones, which keeps the mix of kinds right through any
 * run of resizes.
 */
export function fitFleet(
  drifters: Drifter[],
  target: number,
  make: (slot: number) => Drifter
): void {
  for (let i = drifters.length - 1; i >= 0; i--) {
    if (drifters[i].slot >= target) drifters.splice(i, 1);
  }
  const taken = new Set(drifters.map((d) => d.slot));
  for (let slot = 0; slot < target; slot++) {
    if (!taken.has(slot)) drifters.push(make(slot));
  }
}

/**
 * A drifter's size: `typical` for one in the middle distance, 15% smaller
 * for the farthest and 15% bigger for the nearest. Depth shows mostly in
 * brightness and speed; a wide spread of sizes read as mismatched shapes
 * rather than as distance.
 */
export function sized(d: Drifter, typical: number): number {
  return typical * (0.85 + 0.3 * d.depth);
}

/** Radius of a hit circle before the backdrop's own scaling. */
export function circleRadius(d: Drifter): number {
  return sized(d, 9);
}

/**
 * Radius of the approach ring: `APPROACH_REACH` circle radii out when the
 * circle appears, closing onto it exactly as the approach completes.
 */
export function approachRadius(radius: number, progress: number): number {
  return radius * (1 + (APPROACH_REACH - 1) * (1 - progress));
}

/** Burst a hit circle where it is, if it's showing and hasn't been hit. */
export function hitCircle(d: Drifter): void {
  if (d.kind === "circle" && d.age >= 0 && d.hitAge < 0) d.hitAge = 0;
}

/**
 * Reset a burst hit circle as the next note of the combo. It waits out of
 * sight for a moment before appearing; the backdrop picks where.
 */
export function nextCircle(
  d: Drifter,
  random: () => number = Math.random
): void {
  d.combo = (d.combo % 9) + 1;
  d.tint = (d.tint + 1) % COMBO_COLORS.length;
  d.hitAge = -1;
  d.approach = 0;
  d.approachTime = 2.6 + 1.8 * random();
  d.age = -(0.5 + 2 * random());
  d.pushX = 0;
  d.pushY = 0;
}

/** Advance one drifter by `dt` seconds. `time` is the running clock. */
export function stepDrifter(d: Drifter, dt: number, time: number): void {
  let fall = d.fall;
  let drift = d.drift;
  if (d.kind === "circle") {
    // A circle that has been hit stays put while its burst plays.
    if (d.hitAge >= 0) {
      d.hitAge += dt;
      return;
    }
    d.age += dt;
    // Not showing yet.
    if (d.age < 0) return;
    d.approach = Math.min(1, d.age / d.approachTime);
    // The ring has closed: that's the hit, wherever the circle has got to.
    if (d.approach >= 1) d.hitAge = 0;
    // Circles cross the screen quicker than the rest, and more diagonally.
    fall = 34 + d.fall * 1.6;
    drift = d.drift * 5;
  }
  const pushSpeed = Math.hypot(d.pushX, d.pushY);
  if (pushSpeed > MAX_PUSH) {
    d.pushX *= MAX_PUSH / pushSpeed;
    d.pushY *= MAX_PUSH / pushSpeed;
  }
  const sway = Math.sin(time * d.swayRate + d.phase) * d.swayAmp;
  d.x += (drift + sway + d.pushX) * dt;
  d.y += (fall + d.pushY) * dt;

  const settle = Math.exp(-dt * 2.2);
  d.pushX *= settle;
  d.pushY *= settle;
  d.spin += (d.baseSpin - d.spin) * Math.min(1, dt * 1.5);
  d.rot += d.spin * dt;
  d.flip += d.flipRate * dt;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A suit pip centered on the origin, about `s` tall. Drawn as paths because
    the ♥♦ glyphs turn into emoji on some phones. */
function suitPath(ctx: CanvasRenderingContext2D, suit: Suit, s: number) {
  ctx.beginPath();
  if (suit === "heart") {
    ctx.moveTo(0, s * 0.42);
    ctx.bezierCurveTo(-s * 0.66, -s * 0.04, -s * 0.3, -s * 0.56, 0, -s * 0.2);
    ctx.bezierCurveTo(s * 0.3, -s * 0.56, s * 0.66, -s * 0.04, 0, s * 0.42);
  } else if (suit === "diamond") {
    ctx.moveTo(0, -s * 0.5);
    ctx.lineTo(s * 0.36, 0);
    ctx.lineTo(0, s * 0.5);
    ctx.lineTo(-s * 0.36, 0);
  } else if (suit === "spade") {
    ctx.moveTo(0, -s * 0.5);
    ctx.bezierCurveTo(-s * 0.66, -s * 0.04, -s * 0.32, s * 0.46, 0, s * 0.12);
    ctx.bezierCurveTo(s * 0.32, s * 0.46, s * 0.66, -s * 0.04, 0, -s * 0.5);
    ctx.moveTo(0, s * 0.08);
    ctx.lineTo(s * 0.15, s * 0.5);
    ctx.lineTo(-s * 0.15, s * 0.5);
  } else {
    const r = s * 0.21;
    ctx.arc(0, -s * 0.22, r, 0, TAU);
    ctx.moveTo(-s * 0.23 + r, s * 0.08);
    ctx.arc(-s * 0.23, s * 0.08, r, 0, TAU);
    ctx.moveTo(s * 0.23 + r, s * 0.08);
    ctx.arc(s * 0.23, s * 0.08, r, 0, TAU);
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.15, s * 0.5);
    ctx.lineTo(-s * 0.15, s * 0.5);
  }
  ctx.closePath();
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette
) {
  const w = sized(d, 24);
  const h = w * 1.4;
  const turn = Math.cos(d.flip);
  // Edge-on: too thin to draw anything sensible.
  if (Math.abs(turn) < 0.06) return;
  ctx.scale(turn, 1);

  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.16);
  ctx.fillStyle = palette.paper;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = palette.dim;
  ctx.stroke();

  if (turn < 0) {
    // The back: an inset frame and a gem, in the accent color.
    const inset = w * 0.16;
    roundRect(ctx, -w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, w * 0.08);
    ctx.strokeStyle = palette.accent;
    ctx.stroke();
    suitPath(ctx, "diamond", w * 0.36);
    ctx.fillStyle = palette.accent;
    ctx.fill();
    return;
  }

  const isRed = d.suit === "heart" || d.suit === "diamond";
  ctx.fillStyle = isRed ? palette.red : palette.ink;
  if (w >= 20) {
    ctx.font = `600 ${Math.round(w * 0.3)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(d.rank, -w / 2 + w * 0.12, -h / 2 + w * 0.1);
    ctx.translate(0, h * 0.1);
  }
  suitPath(ctx, d.suit, w * 0.46);
  ctx.fill();
}

/** Two planets circling each other, one in the accent color and one red. */
function drawOrbs(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette,
  time: number
) {
  const orbit = sized(d, 13.5);
  const planet = sized(d, 3.7);
  const angle = time * (1.6 + d.swayRate) * Math.sign(d.baseSpin) + d.phase;
  const ox = Math.cos(angle) * orbit;
  const oy = Math.sin(angle) * orbit;

  ctx.beginPath();
  ctx.arc(0, 0, orbit, 0, TAU);
  ctx.lineWidth = 1;
  ctx.strokeStyle = palette.dim;
  ctx.save();
  ctx.globalAlpha *= 0.3;
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(ox, oy, planet, 0, TAU);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-ox, -oy, planet, 0, TAU);
  ctx.fillStyle = palette.red;
  ctx.fill();
}

function drawNote(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette
) {
  const s = sized(d, 20);
  // Notes rock gently instead of tumbling end over end.
  ctx.rotate(Math.sin(d.rot) * 0.35 - d.rot);
  ctx.fillStyle = palette.dim;
  ctx.strokeStyle = palette.dim;
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.lineCap = "round";

  const head = (cx: number, cy: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.2, s * 0.145, -0.4, 0, TAU);
    ctx.fill();
  };

  if (d.beamed) {
    head(-s * 0.3, s * 0.36);
    head(s * 0.26, s * 0.26);
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, s * 0.34);
    ctx.lineTo(-s * 0.12, -s * 0.36);
    ctx.lineTo(s * 0.44, -s * 0.46);
    ctx.lineTo(s * 0.44, s * 0.24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.24);
    ctx.lineTo(s * 0.44, -s * 0.34);
    ctx.stroke();
  } else {
    head(-s * 0.1, s * 0.34);
    ctx.beginPath();
    ctx.moveTo(s * 0.08, s * 0.32);
    ctx.lineTo(s * 0.08, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.14, -s * 0.16, s * 0.38, -s * 0.06);
    ctx.stroke();
  }
}

/** The ◆ the arcade pays out in. */
function drawGem(ctx: CanvasRenderingContext2D, d: Drifter, palette: Palette) {
  const s = sized(d, 13);
  ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(d.flip)), 1);
  suitPath(ctx, "diamond", s);
  ctx.fillStyle = palette.accent;
  ctx.fill();
}

/** A bare suit symbol: a heart, a spade or a club (the gem is the diamond). */
function drawPip(ctx: CanvasRenderingContext2D, d: Drifter, palette: Palette) {
  const suit: Suit = d.suit === "diamond" ? "spade" : d.suit;
  suitPath(ctx, suit, sized(d, 13));
  ctx.fillStyle = suit === "heart" ? palette.red : palette.dim;
  ctx.fill();
}

/** A four-point spark that slowly twinkles. */
function drawSpark(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette,
  time: number
) {
  const twinkle = 0.78 + 0.22 * Math.sin(time * (1.2 + d.swayRate) + d.phase);
  const long = sized(d, 7.5) * twinkle;
  const waist = long * 0.22;
  ctx.beginPath();
  ctx.moveTo(0, -long);
  ctx.quadraticCurveTo(waist, -waist, long, 0);
  ctx.quadraticCurveTo(waist, waist, 0, long);
  ctx.quadraticCurveTo(-waist, waist, -long, 0);
  ctx.quadraticCurveTo(-waist, -waist, 0, -long);
  ctx.closePath();
  ctx.fillStyle = palette.light ? palette.accent : palette.ink;
  ctx.fill();
}

/**
 * An osu! hit circle: a combo-coloured disc with a ring and its number, and
 * an approach ring that closes in on it. When the ring lands, or the circle
 * touches the bottom or a side of the screen, it swells and fades while a
 * shockwave and a few sparks fly outward.
 */
function drawCircle(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette
) {
  if (d.age < 0) return; // between notes
  const r = circleRadius(d);
  const color = COMBO_COLORS[d.tint % COMBO_COLORS.length];
  const alpha = ctx.globalAlpha * Math.min(1, d.age / CIRCLE_FADE_IN);
  let swell = 1;
  let fade = 1;

  if (d.hitAge >= 0) {
    const t = Math.min(1, d.hitAge / HIT_SECONDS);
    const out = 1 - (1 - t) * (1 - t);
    swell = 1 + 0.5 * out;
    fade = 1 - t;
    ctx.strokeStyle = color;
    // The burst flashes brighter than the circle was while falling.
    ctx.globalAlpha = Math.min(1, alpha * 1.6) * fade;
    ctx.lineWidth = Math.max(0.75, r * 0.16 * fade);
    ctx.beginPath();
    ctx.arc(0, 0, r * (1 + 1.7 * out), 0, TAU);
    ctx.stroke();
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * TAU + d.phase;
      const from = r * (1.25 + 1.1 * out);
      const to = from + r * 0.4 * fade;
      ctx.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
      ctx.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
    }
    ctx.stroke();
  } else {
    // The approach ring: drawn bolder than the circle so the eye catches
    // it closing, and brighter the nearer it gets.
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.min(1, alpha * 1.7) * (0.55 + 0.45 * d.approach);
    ctx.lineWidth = Math.max(1.4, r * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, approachRadius(r, d.approach), 0, TAU);
    ctx.stroke();
  }

  ctx.globalAlpha = alpha * fade;
  ctx.beginPath();
  ctx.arc(0, 0, r * swell, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.15);
  ctx.strokeStyle = palette.light ? palette.paper : palette.ink;
  ctx.stroke();
  if (r >= 8.5) {
    ctx.fillStyle = palette.light ? palette.paper : palette.ink;
    ctx.font = `700 ${Math.round(r * swell)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(d.combo), 0, r * 0.06);
  }
}

/** A few shades each of turf and soil, picked per texel. */
const GRASS_SHADES = ["#5f9f35", "#6aab3c", "#559030", "#74b84a"];
const DIRT_SHADES = ["#866043", "#79553a", "#966c4a", "#6b4a32"];
/** Pixels along one edge of a block face. */
const TEXELS = 8;
/** Half the width of the block in its sprite, in px; drawn smaller on screen. */
const BLOCK_SPRITE_HALF = 44;
let grassBlock: HTMLCanvasElement | null = null;

/** A repeatable 0–1 value per texel, so the block looks the same every time. */
function texelNoise(face: number, col: number, row: number) {
  let h = (face * 668265263) ^ (col * 2246822519);
  h = Math.imul(h ^ (row * 3266489917), 2654435761);
  h ^= h >>> 15;
  return ((h >>> 0) % 1000) / 1000;
}

function texelColor(face: number, col: number, row: number) {
  const noise = texelNoise(face, col, row);
  const pick = (from: string[]) => from[Math.floor(noise * from.length)];
  if (face === 0) return pick(GRASS_SHADES);
  // Turf hangs over the sides in a ragged fringe, one to three texels deep.
  const fringe = 1 + Math.floor(texelNoise(face, col, 99) * 2.4);
  return pick(row < fringe ? GRASS_SHADES : DIRT_SHADES);
}

/**
 * A grass block seen from a corner, drawn once and reused: a turf top and
 * two soil sides, each an 8x8 grid of flat-coloured texels.
 */
function grassBlockSprite(): HTMLCanvasElement {
  if (grassBlock) return grassBlock;
  const s = BLOCK_SPRITE_HALF;
  const w = s * 0.87;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * 2) + 2;
  canvas.height = s * 2 + 2;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    // Each face maps the unit square onto its parallelogram.
    const faces: [number, number, number, number, number, number, number][] = [
      [w, -s / 2, w, s / 2, -w, -s / 2, 0], // top
      [w, s / 2, 0, s, -w, -s / 2, 0.2], // left, in a little shade
      [w, -s / 2, 0, s, 0, 0, 0.38], // right, in more
    ];
    faces.forEach(([a, b, c, d, e, f, shade], face) => {
      ctx.setTransform(a, b, c, d, cx + e, cy + f);
      const cell = 1 / TEXELS;
      for (let row = 0; row < TEXELS; row++) {
        for (let col = 0; col < TEXELS; col++) {
          ctx.fillStyle = texelColor(face, col, row);
          // Overlapping a hair hides the seams between texels.
          ctx.fillRect(col * cell, row * cell, cell * 1.06, cell * 1.06);
        }
      }
      if (shade > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
        ctx.fillRect(0, 0, 1.01, 1.01);
      }
    });
  }
  grassBlock = canvas;
  return canvas;
}

function drawBlock(ctx: CanvasRenderingContext2D, d: Drifter) {
  const half = sized(d, 12);
  const img = grassBlockSprite();
  const scale = half / BLOCK_SPRITE_HALF;
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
}

export function drawDrifter(
  ctx: CanvasRenderingContext2D,
  d: Drifter,
  palette: Palette,
  time: number,
  scale = 1,
  fade = 1
): void {
  ctx.save();
  ctx.translate(d.screenX, d.screenY);
  ctx.scale(scale, scale);
  // Cream cards on a cream page need more opacity to show up at all.
  ctx.globalAlpha =
    (palette.light ? 0.42 + 0.45 * d.depth : 0.3 + 0.5 * d.depth) * fade;
  if (d.kind === "orbs") {
    drawOrbs(ctx, d, palette, time);
  } else if (d.kind === "circle") {
    drawCircle(ctx, d, palette);
  } else {
    ctx.rotate(d.rot);
    if (d.kind === "card") drawCard(ctx, d, palette);
    else if (d.kind === "note") drawNote(ctx, d, palette);
    else if (d.kind === "block") drawBlock(ctx, d);
    else if (d.kind === "pip") drawPip(ctx, d, palette);
    else if (d.kind === "spark") drawSpark(ctx, d, palette, time);
    else drawGem(ctx, d, palette);
  }
  ctx.restore();
}
