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
