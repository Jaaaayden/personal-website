/**
 * How much wider than its frame each track photo is drawn. The extra width
 * is what the parallax pans through, so 1.3 leaves 30% of a frame to travel.
 */
export const PAN_SCALE = 1.3;

/** Keep a track offset between its start (0) and its end (-overflow). */
export function clampOffset(offset: number, overflow: number): number {
  // `+ 0` turns the -0 a zero overflow produces back into 0.
  return Math.min(0, Math.max(-overflow, offset)) + 0;
}

/**
 * Ease `current` toward `target`, covering the same share of the gap in the
 * same time at any frame rate. After `tauSeconds` about 63% of the gap is
 * closed; after four of them the move has settled.
 */
export function approach(
  current: number,
  target: number,
  dtSeconds: number,
  tauSeconds: number,
): number {
  if (tauSeconds <= 0) return target;
  return target + (current - target) * Math.exp(-dtSeconds / tauSeconds);
}

/**
 * One step of a critically damped spring: `position` chases `target` without
 * overshooting from rest, and its speed changes smoothly even when the target
 * jumps, which is what makes a dragged strip glide instead of twitch. Exact
 * for any step length, so the motion is the same at every frame rate.
 * `smoothSeconds` is roughly a third of the time the move takes to settle.
 */
export function springStep(
  position: number,
  velocity: number,
  target: number,
  dtSeconds: number,
  smoothSeconds: number,
): [position: number, velocity: number] {
  if (smoothSeconds <= 0) return [target, 0];
  const omega = 2 / smoothSeconds;
  const decay = Math.exp(-omega * dtSeconds);
  const gap = position - target;
  const pull = velocity + omega * gap;
  return [
    target + (gap + pull * dtSeconds) * decay,
    (velocity - omega * pull * dtSeconds) * decay,
  ];
}

/**
 * How far to slide a photo inside its frame, in px, given where the frame
 * sits in the viewport: 0 as it leaves on the left, the full spare width
 * (negative) as it enters on the right. The photo therefore crosses the
 * screen slower than its frame, like a view through a window.
 */
export function panShift(
  frameLeft: number,
  frameWidth: number,
  viewportWidth: number,
): number {
  const span = viewportWidth + frameWidth;
  if (span <= 0) return 0;
  const across = Math.min(1, Math.max(0, (frameLeft + frameWidth) / span));
  return -(PAN_SCALE - 1) * frameWidth * across;
}

/**
 * How many px the track moves per px of mouse drag: enough that a drag
 * across 60% of the viewport sweeps the whole track, within sane limits so
 * short tracks don't crawl and long ones don't fly.
 */
export function dragGain(overflow: number, viewportWidth: number): number {
  if (viewportWidth <= 0) return 1;
  return Math.min(4, Math.max(1.25, overflow / (0.6 * viewportWidth)));
}

/* ---- touch: the feel of an iPhone scroll view ---- */

/**
 * How long a flicked iPhone scroll view coasts: its speed falls to 1/e in
 * this many seconds, so a flick travels (release speed x 0.5s).
 */
const COAST_TAU = 0.5;
/** Below this release speed (px/s) a swipe steps photo by photo. */
const STEP_SPEED = 800;
/** At this release speed a flick reaches the end of the strip. */
const SWEEP_SPEED = 2400;
/** Slower than this and the finger was setting the strip down, not swiping. */
const STILL_SPEED = 40;
/** Seconds of travel a gentle swipe is projected forward by. */
const STEP_CARRY = 0.1;
/** Spring smoothing time for a photo stepping into place. */
const STEP_SMOOTH = 0.25;
/** …and for a flick stopping at an end it has no room to slow down for. */
const MIN_SMOOTH = 0.15;
/** How much of the finger's travel the strip follows past its ends. */
const EDGE_GIVE = 0.55;
/** Finger speed is read over the last stretch of the swipe. */
const SPEED_WINDOW_MS = 80;

export interface TouchSample {
  x: number;
  /** ms */
  at: number;
}

/** Finger speed at lift-off in px/s; 0 if it had stopped before lifting. */
export function releaseSpeed(samples: TouchSample[], liftedAt: number): number {
  const recent = samples.filter((s) => liftedAt - s.at <= SPEED_WINDOW_MS);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  // Two events a hair apart would read as an absurd speed.
  return ((last.x - first.x) / Math.max(last.at - first.at, 8)) * 1000;
}

/** Follow a finger 1:1, then with growing resistance past either end. */
export function dragStep(
  offset: number,
  delta: number,
  overflow: number,
  viewportWidth: number,
): number {
  if (overflow <= 0 || viewportWidth <= 0) return clampOffset(offset, overflow);
  const beyond = Math.abs(offset - clampOffset(offset, overflow));
  if (beyond > 0) {
    const slack = Math.max(0, 1 - beyond / viewportWidth);
    return offset + delta * EDGE_GIVE * slack * slack;
  }
  const next = offset + delta;
  const inside = clampOffset(next, overflow);
  return inside + (next - inside) * EDGE_GIVE;
}

/** How far a quick flick coasts: iPhone distance, stretched up to a full sweep. */
function coast(speed: number, overflow: number): number {
  const natural = Math.abs(speed) * COAST_TAU;
  const t = Math.min(
    1,
    Math.max(0, (Math.abs(speed) - STEP_SPEED) / (SWEEP_SPEED - STEP_SPEED)),
  );
  const boost = t * t * (3 - 2 * t);
  const distance = natural + Math.max(0, overflow - natural) * boost;
  return Math.sign(speed) * distance;
}

/**
 * Where a lifted finger sends the strip, and the spring that takes it there.
 * A gentle swipe moves on by one photo, a quick flick coasts past many, and
 * either way a photo ends up flush with the left edge (or the strip at its
 * end). `lefts` are the photos' left edges in track px; `from` is where the
 * strip was when the finger landed.
 */
export function touchRelease(
  from: number,
  offset: number,
  speed: number,
  lefts: number[],
  overflow: number,
): { target: number; smooth: number } {
  const stops = lefts.map((left) => clampOffset(-left, overflow));
  const nearest = (to: number) =>
    stops.reduce(
      (best, stop) => (Math.abs(stop - to) < Math.abs(best - to) ? stop : best),
      stops[0] ?? 0,
    );

  const quick = Math.abs(speed) >= STEP_SPEED;
  let target = nearest(
    offset + (quick ? coast(speed, overflow) : speed * STEP_CARRY),
  );
  // A short swipe that would fall back to where it began still moves on one.
  const start = nearest(from);
  const onward = Math.sign(speed) === Math.sign(offset - from);
  if (target === start && onward && Math.abs(speed) > STILL_SPEED) {
    target =
      speed < 0
        ? Math.max(...stops.filter((stop) => stop < start), -overflow)
        : Math.min(...stops.filter((stop) => stop > start), 0);
  }

  // With this smoothing the spring is exactly an iPhone's slow-down: it
  // leaves at the finger's speed and runs out of it on the target. A flick
  // into an end has too little room for that, so it overshoots and returns.
  if (!quick) return { target, smooth: STEP_SMOOTH };
  const room = (target - offset) / speed; // seconds; negative past an end
  return {
    target,
    smooth: Math.min(2 * COAST_TAU, Math.max(MIN_SMOOTH, 2 * room)),
  };
}
