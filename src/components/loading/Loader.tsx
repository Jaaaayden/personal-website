import type { CSSProperties } from "react";
import { ACTIVE_LOADER, type LoaderId } from "./loaders";
import styles from "./loaders.module.css";

/** Inline custom properties, e.g. vars({ "--i": 2 }). */
function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values as CSSProperties;
}

/**
 * Beats (out of the 10-beat loop) on which a planet lands on each tile.
 * Tiles 1-3 are landed on twice: once heading right, once heading back.
 */
const ORBIT_HITS: Array<[number, number]> = [
  [8, 8],
  [7, 10],
  [1, 6],
  [2, 5],
  [3, 3],
];

function Orbit() {
  return (
    <div className={styles.orbit}>
      {ORBIT_HITS.map(([first, second], i) => (
        <span
          key={i}
          className={styles.orbitTile}
          style={vars({ "--i": i, "--hit1": first, "--hit2": second })}
        />
      ))}
      <div className={styles.orbitPivot}>
        <div className={styles.orbitSpin}>
          <div className={styles.orbitArm}>
            <span className={`${styles.orbitPlanet} ${styles.orbitIce}`} />
            <span className={`${styles.orbitPlanet} ${styles.orbitFire}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Which eighth of the loop each lane's notes land on. */
const LANE_CHART = [[0, 4], [2, 5], [3, 7], [1, 6]];

function Lanes() {
  return (
    <div className={styles.lanes}>
      {LANE_CHART.map((steps, lane) => (
        <span key={lane} className={styles.lane}>
          {steps.map((step) => (
            <i
              key={step}
              className={styles.laneNote}
              style={vars({ "--step": step })}
            />
          ))}
          <b className={styles.laneReceptor} />
        </span>
      ))}
    </div>
  );
}

function Approach() {
  return (
    <div className={styles.approach}>
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={`${styles.hitCircle} mono`}
          style={vars({ "--i": n - 1 })}
        >
          {n}
        </span>
      ))}
    </div>
  );
}

/** The lowest straight in tiến lên. "︎" keeps the pips as text, not emoji. */
const DEAL_HAND = [
  { rank: "3", pip: "♠︎", red: false },
  { rank: "4", pip: "♣︎", red: false },
  { rank: "5", pip: "♦︎", red: true },
  { rank: "6", pip: "♥︎", red: true },
  { rank: "7", pip: "♠︎", red: false },
];

function Deal() {
  return (
    <div className={styles.deal}>
      {DEAL_HAND.map((card, i) => (
        <span
          key={card.rank}
          className={styles.dealCard}
          style={vars({ "--i": i, "--spread": i - 2 })}
        >
          <span className={styles.dealFlip}>
            <span className={styles.dealBack} />
            <span
              className={`${styles.dealFace} ${card.red ? styles.dealRed : ""} mono`}
            >
              {card.rank}
              <span className={styles.dealPip}>{card.pip}</span>
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}

function Ducks() {
  return (
    <div className={styles.ducks}>
      <div className={styles.duckRow}>
        {[0, 1, 2].map((i) => (
          <svg
            key={i}
            className={styles.duckling}
            style={vars({ "--i": i })}
            viewBox="-22 -24 46 36"
            width="30"
            height="24"
          >
            <ellipse cx="0" cy="0" rx="15" ry="10" fill="var(--duck)" />
            <path d="M -13 -4 Q -20 -9 -16 -1 Z" fill="var(--duck)" />
            <ellipse cx="-3" cy="1" rx="7" ry="4.5" fill="var(--duck-wing)" />
            <circle cx="8" cy="-13" r="8.5" fill="var(--duck)" />
            <path d="M 15 -14 L 22 -12.5 L 15 -10.5 Z" fill="var(--duck-beak)" />
            <circle cx="10.5" cy="-15" r="1.4" fill="#1a1a1d" />
          </svg>
        ))}
      </div>
      <svg className={styles.duckWater} viewBox="0 0 160 8" width="160" height="8">
        <path
          className={styles.duckWave}
          d="M -40 4 q 5 -4 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0 t 10 0"
        />
      </svg>
    </div>
  );
}

const VARIANTS: Record<LoaderId, () => React.ReactElement> = {
  orbit: Orbit,
  lanes: Lanes,
  approach: Approach,
  deal: Deal,
  ducks: Ducks,
};

/**
 * One loading animation. CSS-only, so it is already moving in the
 * server-rendered HTML, before any JavaScript arrives.
 */
export default function Loader({ id = ACTIVE_LOADER }: { id?: LoaderId }) {
  const Variant = VARIANTS[id];
  return (
    <div className={styles.loader}>
      <Variant />
    </div>
  );
}
