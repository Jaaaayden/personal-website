import { describe, expect, it } from "vitest";
import { chooseEasyMove, chooseMediumMove } from "../bot";
import { canBeat, classifyCombo, enumerateCombos } from "../combos";
import { cardFromId, deal, mulberry32 } from "../deck";
import { applyMove, newGame } from "../engine";
import { chooseHardMove, passChance, unseenCards } from "../hard";
import { FastHand, Solver, shapeFor } from "../solver";
import type { Card, Combo, Move, TienLenState } from "../types";

type Bot = (state: TienLenState, seat: number, rng: () => number) => Move;
const hard: Bot = (state, seat, rng) => chooseHardMove(state, seat, rng, 5);

/** How many of 2 x `deals` rounds `a` wins, playing both sides of each deal. */
function wins(a: Bot, b: Bot, deals: number): number {
  let won = 0;
  for (let seed = 1; seed <= deals; seed++) {
    for (const seatA of [0, 1]) {
      const rng = mulberry32(seed * 7 + seatA);
      let state = newGame(mulberry32(seed), 2);
      while (state.phase === "playing") {
        const seat = state.currentSeat;
        // applyMove throws on anything illegal.
        state = applyMove(state, (seat === seatA ? a : b)(state, seat, rng));
      }
      if (state.finished[0] === seatA) won++;
    }
  }
  return won;
}

describe("tienlen difficulty", () => {
  // Over thousands of rounds: medium beats easy ~62%, hard beats medium ~65%.
  it("makes medium stronger than easy", () => {
    expect(wins(chooseMediumMove, chooseEasyMove, 300)).toBeGreaterThan(320);
  });

  it("makes hard stronger than medium", () => {
    expect(wins(hard, chooseMediumMove, 100)).toBeGreaterThan(105);
  }, 60_000);
});

describe("tienlen hard bot", () => {
  it("decides without looking at the other hand", () => {
    const state = newGame(mulberry32(3), 2);
    const seat = state.currentSeat;
    const hidden: TienLenState = {
      ...state,
      hands: state.hands.map((hand, s) =>
        s === seat
          ? hand
          : hand.map(
              (_, i) =>
                new Proxy({} as Card, {
                  get: () => {
                    throw new Error(`looked at card ${i}`);
                  },
                })
            )
      ),
    };
    expect(() => chooseHardMove(hidden, seat, mulberry32(1), 5)).not.toThrow();
  });

  it("plays the 2♥ over a 2♦ when it also holds the 2♣", () => {
    const [threeS, twoC, twoD, twoH] = [0, 49, 50, 51].map(cardFromId);
    const combo = classifyCombo([twoD])!;
    const state: TienLenState = {
      ...newGame(mulberry32(1), 2),
      hands: [[cardFromId(20)], [threeS, twoC, twoH]],
      currentSeat: 1,
      topCombo: combo,
      lastPlay: { seat: 0, combo },
      firstMoveOfGame: false,
      mustIncludeCardId: 0,
      history: [{ seat: 0, move: { kind: "play", combo } }],
    };
    const move = chooseHardMove(state, 1, mulberry32(1), 5);
    expect(move.kind === "play" && move.combo.cards).toEqual([twoH]);
  });

  it("knows a 5♥ beats a 5♦ when reading a pass, even beside a 5♠", () => {
    const fiveD = { mask: 0, shape: shapeFor("single", 1), top: 10, size: 1, bomb: 0 };
    expect(passChance([8, 11], fiveD)).toBeLessThan(1);
    expect(passChance([8, 9], fiveD)).toBe(1);
  });

  it("rules out cards that were played or are lower than the opening card", () => {
    let state = newGame(mulberry32(4), 2);
    const opener = state.currentSeat;
    const move = chooseMediumMove(state, opener, mulberry32(1));
    state = applyMove(state, move);
    const unseen = unseenCards(state, 1 - opener);
    expect(Math.min(...unseen)).toBeGreaterThan(state.mustIncludeCardId);
    for (const card of state.hands[opener]) expect(unseen).toContain(card.id);
  });
});

/** The solver's rules, written the slow way on the real engine's combos. */
function slowWins(mine: Card[], theirs: Card[], top: Combo | null): boolean {
  for (const combo of enumerateCombos(mine)) {
    if (top && !canBeat(top, combo)) continue;
    const rest = mine.filter((c) => !combo.cards.includes(c));
    if (rest.length === 0 || !slowWins(theirs, rest, combo)) return true;
  }
  return top !== null && !slowWins(theirs, mine, null);
}

describe("tienlen solver", () => {
  it("agrees with a plain search of the real rules (200 small deals)", () => {
    const solver = new Solver();
    let won = 0;
    for (let seed = 1; seed <= 200; seed++) {
      // Few ranks, so pairs, runs, quads and 2s all turn up.
      const rng = mulberry32(seed);
      const cards = deal(rng, 4)
        .flat()
        .map((c) => c.id)
        .filter((id) => id >= 32)
        .map((id) => ({ id, order: rng() }))
        .sort((a, b) => a.order - b.order)
        .map(({ id }) => id);
      const [a, b] = [cards.slice(0, 6), cards.slice(6, 12)];
      const [handA, handB] = [new FastHand(a, b), new FastHand(b, a)];
      solver.setHands(handA, handB);
      solver.start(Infinity);
      const fast = solver.lead(0, handA.full, handB.full);
      const sorted = (ids: number[]) =>
        [...ids].sort((x, y) => x - y).map(cardFromId);
      expect(fast, `seed ${seed}`).toBe(slowWins(sorted(a), sorted(b), null));
      if (fast) won++;
    }
    expect(won).toBeGreaterThan(20);
    expect(won).toBeLessThan(200);
  }, 60_000);
});
