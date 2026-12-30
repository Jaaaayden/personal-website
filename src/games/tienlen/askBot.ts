import { chooseBotMove, type Difficulty } from "./difficulty";
import type { Move, TienLenState } from "./types";

let worker: Worker | null = null;
let lastId = 0;

/**
 * The bot's move. The hard bot thinks for most of a second, so it does that in
 * a worker and the page stays smooth. If the worker can't run, it thinks here.
 */
export function askBot(
  difficulty: Difficulty,
  state: TienLenState,
  seat: number
): Promise<Move> {
  const here = () => chooseBotMove(difficulty, state, seat);
  if (difficulty !== "hard" || typeof Worker === "undefined") {
    return Promise.resolve(here());
  }
  return new Promise((resolve) => {
    const id = ++lastId;
    try {
      worker ??= new Worker(new URL("./bot.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      resolve(here());
      return;
    }
    const asked = worker;
    const done = new AbortController();
    asked.addEventListener(
      "message",
      (event: MessageEvent<{ id: number; move: Move }>) => {
        if (event.data.id !== id) return;
        done.abort();
        resolve(event.data.move);
      },
      { signal: done.signal }
    );
    asked.addEventListener(
      "error",
      () => {
        done.abort();
        asked.terminate();
        if (worker === asked) worker = null;
        resolve(here());
      },
      { signal: done.signal }
    );
    asked.postMessage({ id, difficulty, state, seat });
  });
}
