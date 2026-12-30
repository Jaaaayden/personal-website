import { chooseMediumMove } from "./bot";
import { bombLevel, classifyCombo } from "./combos";
import { FastHand, Solver, beats, shapeFor, type FastMove } from "./solver";
import { RANK_TWO, type Combo, type Move, type TienLenState } from "./types";

/**
 * The hard bot (heads-up). It never looks at the other hand. It deals out
 * hands the other player could be holding, given every card and pass so far,
 * solves the rest of the round for each, and plays the move that wins most.
 */

/** Positions per solve. Only the first few turns ever get this far. */
const SOLVE_LIMIT = 200_000;
/** Solves are slow with this many cards, so only the likeliest moves get one. */
const BIG_HAND = 11;
const SHORTLIST = 8;
const MAX_DEALS = 400;
/** How often someone passes despite holding something that would have won. */
const PASSED_ANYWAY = 0.25;
const PASSED_TO_SAVE_A_TWO = 0.6;

const FIRST_TWO = RANK_TWO * 4;

function toFast(combo: Combo): FastMove {
  return {
    mask: 0,
    shape: shapeFor(combo.type, combo.length),
    top: combo.top.id,
    size: combo.cards.length,
    bomb: bombLevel(combo),
  };
}

/** How likely a player holding `ids` was to pass on `top`. */
export function passChance(ids: number[], top: FastMove): number {
  let chance = 1;
  const hand = new FastHand(ids, [top.top]);
  for (const move of hand.moves(hand.full)) {
    if (!beats(top, move)) continue;
    if (move.bomb === 0 && move.top < FIRST_TWO) return PASSED_ANYWAY;
    chance = PASSED_TO_SAVE_A_TWO;
  }
  return chance;
}

/** Cards the other player could still hold, going by what's been shown. */
export function unseenCards(state: TienLenState, seat: number): number[] {
  const seen = new Set(state.hands[seat].map((c) => c.id));
  for (const { move } of state.history) {
    if (move.kind === "play") for (const c of move.combo.cards) seen.add(c.id);
  }
  const unseen: number[] = [];
  // The opening play had the lowest card dealt, so nothing lower is in play.
  for (let id = state.mustIncludeCardId; id < 52; id++) {
    if (!seen.has(id)) unseen.push(id);
  }
  return unseen;
}

/** Deals hands the other player might hold, favoring ones that fit their passes. */
function makeDealer(
  state: TienLenState,
  seat: number,
  unseen: number[],
  rng: () => number
): () => number[] {
  const size = state.hands[1 - seat].length;
  // Each pass, with the cards they've played since: they had those then too.
  const passes: Array<{ top: FastMove; since: number[] }> = [];
  let since: number[] = [];
  for (let i = state.history.length - 1; i >= 0; i--) {
    const { seat: who, move } = state.history[i];
    if (who === seat) continue;
    if (move.kind === "play") {
      since = [...since, ...move.combo.cards.map((c) => c.id)];
      continue;
    }
    const before = state.history[i - 1].move;
    if (before.kind === "play") passes.push({ top: toFast(before.combo), since });
  }

  const pool = [...unseen];
  const draw = () => {
    for (let i = 0; i < size; i++) {
      const j = i + Math.floor(rng() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, size);
  };
  return () => {
    let ids = draw();
    for (let tries = 0; tries < 12; tries++) {
      let chance = 1;
      for (const pass of passes) {
        chance *= passChance([...ids, ...pass.since], pass.top);
      }
      if (rng() < chance) break;
      ids = draw();
    }
    return ids;
  };
}

/** Fewest plays that empty each part of the hand. */
function makeTurnsLeft(hand: FastHand): (mask: number) => number {
  const memo = new Int8Array(hand.full + 1);
  const turnsLeft = (mask: number): number => {
    if (mask === 0) return 0;
    if (memo[mask] > 0) return memo[mask];
    const lowest = mask & -mask;
    let best = Infinity;
    for (const move of hand.moves(mask)) {
      if (move.mask & lowest) best = Math.min(best, 1 + turnsLeft(mask & ~move.mask));
    }
    return (memo[mask] = best);
  };
  return turnsLeft;
}

interface Option {
  /** null is a pass. */
  move: FastMove | null;
  /** Rough cost, lower is better: picks the shortlist and breaks ties. */
  cost: number;
  wins: number;
}

export function chooseHardMove(
  state: TienLenState,
  seat: number,
  rng: () => number = Math.random,
  budgetMs = 700
): Move {
  // The search is for two players.
  if (state.hands.length !== 2) return chooseMediumMove(state, seat, rng);

  const deadline = performance.now() + budgetMs;
  const cards = state.hands[seat];
  const unseen = unseenCards(state, seat);
  const top = state.topCombo && toFast(state.topCombo);
  // The card on the table counts too: with a 2♦ there, 2♣ and 2♥ differ.
  const mine = new FastHand(
    cards.map((c) => c.id),
    top ? [...unseen, top.top] : unseen
  );
  const { full } = mine;
  const turnsLeft = makeTurnsLeft(mine);
  // The card the opening play needs is this hand's lowest: bit 0.
  const needs = state.firstMoveOfGame ? 1 : 0;

  const toMove = (move: FastMove | null): Move =>
    move === null
      ? { kind: "pass" }
      : {
          kind: "play",
          combo: classifyCombo(
            cards.filter((c) => move.mask & (1 << mine.ids.indexOf(c.id)))
          )!,
        };

  let options: Option[] = [];
  for (const move of mine.moves(full)) {
    if (top ? !beats(top, move) : (move.mask & needs) !== needs) continue;
    if (move.mask === full) return toMove(move);
    const reserve = move.top >= FIRST_TWO || move.bomb > 0;
    const cost =
      turnsLeft(full & ~move.mask) * 30 +
      (move.top >> 2) +
      (reserve ? 12 : 0) -
      move.size;
    options.push({ move, cost, wins: 0 });
  }
  options.sort((a, b) => a.cost - b.cost);
  if (cards.length >= BIG_HAND) options = options.slice(0, SHORTLIST);
  if (top) options.push({ move: null, cost: turnsLeft(full) * 30 + 5, wins: 0 });
  if (options.length === 1) return toMove(options[0].move);

  const deal = makeDealer(state, seat, unseen, rng);
  const solver = new Solver();
  let deals = 0;
  while (deals < MAX_DEALS && options.length > 1) {
    const theirs = new FastHand(deal(), mine.ids);
    solver.setHands(mine, theirs);
    for (const option of options) {
      solver.start(SOLVE_LIMIT);
      const won = option.move
        ? solver.playWins(0, full, theirs.full, option.move)
        : !solver.lead(1, full, theirs.full);
      option.wins += solver.gaveUp ? 0.5 : won ? 1 : 0;
    }
    deals++;
    if (performance.now() > deadline) break;
    // Drop moves that are clearly behind and spend the time on the rest.
    if (deals >= 12 && deals % 6 === 0) {
      const most = Math.max(...options.map((o) => o.wins));
      const slack = 0.5 + 1.1 * Math.sqrt(deals);
      options = options.filter((o) => most - o.wins < slack);
    }
  }

  const score = (o: Option) => o.wins / deals - o.cost * 2e-4;
  return toMove(options.reduce((a, b) => (score(b) > score(a) ? b : a)).move);
}
