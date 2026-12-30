import { REWARDS, type Difficulty } from "./difficulty";
import type { TienLenState } from "./types";

/**
 * Points for the human (seat 0), computed the moment they finish (or the
 * round ends without them finishing).
 * 1st: the win reward plus a bonus per card still held by opponents, so a
 * dominant win pays more (medium: 60 + 3 per card).
 * 2nd at a 4-player table: a third of a win. Otherwise (including a heads-up
 * loss): 0.
 */
export function pointsForResult(
  state: TienLenState,
  difficulty: Difficulty
): number {
  const { win, perCard } = REWARDS[difficulty];
  const place = state.finished.indexOf(0);
  if (place === 0) {
    let cardsLeft = 0;
    for (let seat = 1; seat < state.hands.length; seat++) {
      cardsLeft += state.hands[seat].length;
    }
    return win + perCard * cardsLeft;
  }
  if (place === 1 && state.hands.length > 2) return win / 3;
  return 0;
}

/** 0-based finishing place for a seat (last place if they never finished). */
export function placementOf(state: TienLenState, seat: number): number {
  const place = state.finished.indexOf(seat);
  return place === -1 ? state.hands.length - 1 : place;
}
