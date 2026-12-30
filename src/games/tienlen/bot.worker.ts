import { chooseBotMove, type Difficulty } from "./difficulty";
import type { TienLenState } from "./types";

self.onmessage = (
  event: MessageEvent<{
    id: number;
    difficulty: Difficulty;
    state: TienLenState;
    seat: number;
  }>
) => {
  const { id, difficulty, state, seat } = event.data;
  self.postMessage({ id, move: chooseBotMove(difficulty, state, seat) });
};
