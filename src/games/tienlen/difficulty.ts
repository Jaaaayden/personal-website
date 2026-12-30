import { chooseEasyMove, chooseMediumMove } from "./bot";
import { chooseHardMove } from "./hard";
import type { Move, TienLenState } from "./types";

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Points for a first-place finish, plus a bonus per card the others still hold. */
export const REWARDS: Record<Difficulty, { win: number; perCard: number }> = {
  easy: { win: 30, perCard: 1 },
  medium: { win: 60, perCard: 3 },
  hard: { win: 120, perCard: 6 },
};

const CHOOSERS = {
  easy: chooseEasyMove,
  medium: chooseMediumMove,
  hard: chooseHardMove,
};

export function chooseBotMove(
  difficulty: Difficulty,
  state: TienLenState,
  seat: number
): Move {
  return CHOOSERS[difficulty](state, seat);
}
