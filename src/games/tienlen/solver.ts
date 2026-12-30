import { RANK_TWO } from "./types";

/**
 * A fast heads-up tiến lên search core for the hard bot.
 *
 * A hand only ever shrinks, so it's written as a 13-bit mask over the cards it
 * started with, and each hand works out its moves once per mask. That makes a
 * whole position two small masks plus whose turn it is.
 */

const SINGLE = 0;
const PAIR = 1;
const TRIPLE = 2;
const QUAD = 3;
const STRAIGHT = 4;
const DOUBLE_RUN = 5;

export interface FastMove {
  /** Which cards of the starting hand it plays. */
  mask: number;
  /** Type and length together: only equal shapes compare by top card. */
  shape: number;
  /** Highest card id. */
  top: number;
  /** Cards played. */
  size: number;
  /** Same scale as bombLevel() in combos.ts. */
  bomb: number;
}

const shapeOf = (type: number, length: number) => type * 16 + length;
const SINGLE_SHAPE = shapeOf(SINGLE, 1);
const PAIR_SHAPE = shapeOf(PAIR, 2);
const FIRST_TWO = RANK_TWO * 4;

const TYPE_CODES = {
  single: SINGLE,
  pair: PAIR,
  triple: TRIPLE,
  quad: QUAD,
  straight: STRAIGHT,
  doubleRun: DOUBLE_RUN,
} as const;

export function shapeFor(type: keyof typeof TYPE_CODES, length: number): number {
  return shapeOf(TYPE_CODES[type], length);
}

/** canBeat() from combos.ts, on the compact form. */
export function beats(top: FastMove, cand: FastMove): boolean {
  if (top.shape === cand.shape) return cand.top > top.top;
  if (cand.bomb === 0) return false;
  if (top.bomb > 0) return cand.bomb > top.bomb;
  if (top.top < FIRST_TWO) return false;
  if (top.shape === SINGLE_SHAPE) return true;
  return top.shape === PAIR_SHAPE && cand.bomb >= 2;
}

/** A starting hand and, worked out on demand, the moves from any part of it. */
export class FastHand {
  readonly ids: number[];
  readonly full: number;
  private readonly cache: Array<FastMove[] | undefined>;
  /** Cards with the same number do the same job: same rank, nothing between. */
  private readonly group: number[];

  /** `others`: cards it may be compared with, in the other hand or on the table. */
  constructor(ids: number[], others: number[]) {
    this.ids = [...ids].sort((a, b) => a - b);
    this.full = (1 << ids.length) - 1;
    this.cache = new Array(1 << ids.length);
    this.group = [0];
    for (let i = 1; i < ids.length; i++) {
      const [low, high] = [this.ids[i - 1], this.ids[i]];
      const same =
        low >> 2 === high >> 2 && !others.some((id) => id > low && id < high);
      this.group.push(this.group[i - 1] + (same ? 0 : 1));
    }
  }

  /**
   * The moves from `mask`, biggest first, and lowest first within a size.
   * Of moves that differ only by a swap that can't matter, just one is listed.
   */
  moves(mask: number): FastMove[] {
    return (this.cache[mask] ??= this.generate(mask));
  }

  maskOf(ids: number[]): number {
    let mask = 0;
    for (const id of ids) mask |= 1 << this.ids.indexOf(id);
    return mask;
  }

  private generate(mask: number): FastMove[] {
    const { ids } = this;
    const out: FastMove[] = [];
    const byRank: number[][] = Array.from({ length: 13 }, () => []);
    for (let i = 0; i < ids.length; i++) {
      if (mask & (1 << i)) byRank[ids[i] >> 2].push(i);
    }
    const add = (cards: number, topIndex: number, type: number, length: number, size: number) => {
      const bomb =
        type === QUAD ? 2 : type === DOUBLE_RUN ? (length === 3 ? 1 : 3) : 0;
      out.push({ mask: cards, shape: shapeOf(type, length), top: ids[topIndex], size, bomb });
    };

    // Is g[i] the same as the card below it, for anyone who has both?
    const swaps = (g: number[], i: number) =>
      i > 0 && this.group[g[i]] === this.group[g[i - 1]];

    for (const g of byRank) {
      const n = g.length;
      for (let a = 0; a < n; a++) {
        if (swaps(g, a)) continue;
        add(1 << g[a], g[a], SINGLE, 1, 1);
        for (let b = a + 1; b < n; b++) {
          if (b > a + 1 && swaps(g, b)) continue;
          const pair = (1 << g[a]) | (1 << g[b]);
          add(pair, g[b], PAIR, 2, 2);
          for (let c = b + 1; c < n; c++) {
            if (c > b + 1 && swaps(g, c)) continue;
            add(pair | (1 << g[c]), g[c], TRIPLE, 3, 3);
          }
        }
      }
      if (n === 4) {
        add((1 << g[0]) | (1 << g[1]) | (1 << g[2]) | (1 << g[3]), g[3], QUAD, 4, 4);
      }
    }

    // Runs take the lowest card of each rank, then any card on the top rank.
    for (let start = 0; start < RANK_TWO; start++) {
      if (byRank[start].length === 0) continue;
      let below = 1 << byRank[start][0];
      for (let end = start + 1; end < RANK_TWO && byRank[end].length > 0; end++) {
        const length = end - start + 1;
        if (length >= 3) {
          byRank[end].forEach((card, i) => {
            if (swaps(byRank[end], i)) return;
            add(below | (1 << card), card, STRAIGHT, length, length);
          });
        }
        below |= 1 << byRank[end][0];
      }
    }
    for (let start = 0; start < RANK_TWO; start++) {
      if (byRank[start].length < 2) continue;
      let below = (1 << byRank[start][0]) | (1 << byRank[start][1]);
      for (let end = start + 1; end < RANK_TWO && byRank[end].length >= 2; end++) {
        const length = end - start + 1;
        const g = byRank[end];
        if (length >= 3) {
          for (let b = 1; b < g.length; b++) {
            if (b > 1 && swaps(g, b)) continue;
            add(below | (1 << g[0]) | (1 << g[b]), g[b], DOUBLE_RUN, length, length * 2);
          }
        }
        below |= (1 << g[0]) | (1 << g[1]);
      }
    }

    return out.sort((a, b) => b.size - a.size || a.top - b.top);
  }
}

const TABLE_BITS = 18;
const TABLE_SIZE = 1 << TABLE_BITS;

/**
 * Solves a position with both hands face up: does the player to move win with
 * perfect play? Only positions where someone leads are remembered, as those
 * are where different lines meet.
 */
export class Solver {
  private readonly keys = new Int32Array(TABLE_SIZE);
  private readonly values = new Int8Array(TABLE_SIZE);
  private hands!: [FastHand, FastHand];
  private nodes = 0;
  /** Set when a solve hit its limit, so its answer means nothing. */
  gaveUp = false;
  private limit = 0;

  setHands(a: FastHand, b: FastHand): void {
    this.hands = [a, b];
    this.keys.fill(0);
  }

  /** Call before each solve; it gives up after looking at `limit` positions. */
  start(limit: number): void {
    this.nodes = 0;
    this.limit = limit;
    this.gaveUp = false;
  }

  /** `side` leads anything. */
  lead(side: 0 | 1, m0: number, m1: number): boolean {
    if (this.gaveUp) return false;
    if (++this.nodes > this.limit) {
      this.gaveUp = true;
      return false;
    }
    const mine = side === 0 ? m0 : m1;
    const moves = this.hands[side].moves(mine);
    if (moves[0].mask === mine) return true;

    const key = (m0 | (m1 << 13) | (side << 26)) + 1;
    const slot = Math.imul(key, 0x9e3779b1) >>> (32 - TABLE_BITS);
    if (this.keys[slot] === key) return this.values[slot] === 1;

    let won = false;
    for (let i = 0; i < moves.length && !won; i++) {
      won = this.playWins(side, m0, m1, moves[i]);
    }
    if (!this.gaveUp) {
      this.keys[slot] = key;
      this.values[slot] = won ? 1 : 0;
    }
    return won;
  }

  /** `side` has to beat `top` or pass, which hands the other side the lead. */
  follow(side: 0 | 1, m0: number, m1: number, top: FastMove): boolean {
    if (this.gaveUp) return false;
    if (++this.nodes > this.limit) {
      this.gaveUp = true;
      return false;
    }
    const mine = side === 0 ? m0 : m1;
    const moves = this.hands[side].moves(mine);
    for (let i = 0; i < moves.length; i++) {
      if (beats(top, moves[i]) && this.playWins(side, m0, m1, moves[i])) return true;
    }
    return !this.lead((1 - side) as 0 | 1, m0, m1);
  }

  /** Does `side` win by playing `move`? */
  playWins(side: 0 | 1, m0: number, m1: number, move: FastMove): boolean {
    const n0 = side === 0 ? m0 & ~move.mask : m0;
    const n1 = side === 1 ? m1 & ~move.mask : m1;
    if ((side === 0 ? n0 : n1) === 0) return true;
    return !this.follow((1 - side) as 0 | 1, n0, n1, move);
  }
}
