import { useId } from "react";
import styles from "./games.module.css";

/**
 * Robo-jayden's portrait: a robot wearing my fringe, tinted glasses and white
 * tee. Its eyes blink now and then; while `thinking` they scan side to side
 * and the antenna pulses.
 */
export default function RoboJayden({ thinking = false }: { thinking?: boolean }) {
  const id = useId();
  const sky = `${id}-sky`;
  const metal = `${id}-metal`;
  const print = `${id}-print`;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="robo-jayden"
      className={`${styles.robo} ${thinking ? styles.roboThinking : ""}`}
    >
      <defs>
        <radialGradient id={sky} cx="50%" cy="38%" r="70%">
          <stop offset="0" className={styles.roboSkyNear} />
          <stop offset="1" className={styles.roboSkyFar} />
        </radialGradient>
        <linearGradient id={metal} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6ebf5" />
          <stop offset="1" stopColor="#b3bdd0" />
        </linearGradient>
        <linearGradient id={print} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fc3cf" />
          <stop offset="1" stopColor="#f0a04b" />
        </linearGradient>
      </defs>

      <rect width="120" height="120" fill={`url(#${sky})`} />

      {/* antenna, poking up through the hair */}
      <rect x="58.6" y="9" width="2.8" height="12" rx="1.4" fill="#8e98ab" />
      <circle cx="60" cy="8.5" r="4.2" className={styles.roboBulb} />

      {/* white tee with a round print, like the one in my photo */}
      <path
        d="M12 120 C14 104 26 97 45 94 L75 94 C94 97 106 104 108 120 Z"
        fill="#f4f5f8"
      />
      <path
        d="M47 94 Q60 103 73 94"
        fill="none"
        stroke="#d5d9e2"
        strokeWidth="2"
      />
      <circle cx="60" cy="118" r="10" fill={`url(#${print})`} opacity="0.85" />

      {/* neck */}
      <rect x="51" y="82" width="18" height="15" rx="3" fill="#8e98ab" />
      <path d="M51 88 H69 M51 92.5 H69" stroke="#707a8e" strokeWidth="1.4" />

      {/* ears */}
      <circle cx="28" cy="63" r="6.5" fill="#9aa5b8" />
      <circle cx="28" cy="63" r="2.6" fill="#5d6679" />
      <circle cx="92" cy="63" r="6.5" fill="#9aa5b8" />
      <circle cx="92" cy="63" r="2.6" fill="#5d6679" />

      {/* head */}
      <rect
        x="30"
        y="29"
        width="60"
        height="59"
        rx="19"
        fill={`url(#${metal})`}
        stroke="#8e98ab"
        strokeWidth="1"
      />
      <circle cx="37" cy="76" r="1.3" fill="#8e98ab" />
      <circle cx="83" cy="76" r="1.3" fill="#8e98ab" />

      {/* tinted glasses */}
      <g stroke="#23252e" strokeWidth="1.7" strokeLinecap="round">
        <rect x="34.5" y="51.5" width="22" height="15" rx="5.5" fill="rgb(38 28 48 / 0.72)" />
        <rect x="63.5" y="51.5" width="22" height="15" rx="5.5" fill="rgb(38 28 48 / 0.72)" />
        <path d="M56.5 57 Q60 54.2 63.5 57" fill="none" />
        <path d="M34.5 57 L30.5 56 M85.5 57 L89.5 56" fill="none" />
      </g>
      {/* eyes, glowing through the tint */}
      <g className={styles.roboEyes}>
        <rect x="40" y="56.2" width="11" height="5.6" rx="2.8" />
        <rect x="69" y="56.2" width="11" height="5.6" rx="2.8" />
      </g>
      <path
        d="M37.5 55 L41.5 53.6 M66.5 55 L70.5 53.6"
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="1.1"
        strokeLinecap="round"
      />

      {/* the small closed-mouth smile */}
      <path
        d="M52.5 76 Q60 80.5 67.5 76"
        fill="none"
        stroke="#5d6679"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* hair: a straight black fringe down to the glasses */}
      <path
        d="M27 59 C21 27 43 15 61 16 C82 14 100 30 93 59 L89.5 59 L88.5 44.5
           Q84 50 79 45.5 Q73.5 50.5 68 45.5 Q62 50.5 56 46 Q50 51 44 46
           Q38 50.5 33 46.5 L30.5 59 Z"
        fill="#1b1d24"
      />
      <path
        d="M40 27 Q52 20 66 23 M74 26 Q83 30 86 39"
        fill="none"
        stroke="#3b4050"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
