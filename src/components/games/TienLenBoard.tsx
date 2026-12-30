"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { askBot } from "@/games/tienlen/askBot";
import { canBeat, classifyCombo } from "@/games/tienlen/combos";
import { applyMove, newGame } from "@/games/tienlen/engine";
import { cardFromId } from "@/games/tienlen/deck";
import {
  DIFFICULTIES,
  REWARDS,
  type Difficulty,
} from "@/games/tienlen/difficulty";
import { pointsForResult } from "@/games/tienlen/scoring";
import {
  RANK_LABELS,
  SUIT_SYMBOLS,
  type Card,
  type ComboType,
  type TienLenState,
} from "@/games/tienlen/types";
import { playSfx } from "@/lib/sfx";
import { useGameStore } from "@/store/gameStore";
import RoboJayden from "./RoboJayden";
import TienLenRules from "./TienLenRules";
import styles from "./games.module.css";

/** What the play button calls each combo: "play pair", "play run". */
const COMBO_NAMES: Record<ComboType, string> = {
  single: "single",
  pair: "pair",
  triple: "triple",
  quad: "four of a kind",
  straight: "run",
  doubleRun: "double run",
};

function cardLabel(id: number): string {
  const card = cardFromId(id);
  return `${RANK_LABELS[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

function PlayingCard({
  card,
  selected,
  onClick,
  small,
}: {
  card: Card;
  selected?: boolean;
  onClick?: () => void;
  small?: boolean;
}) {
  const red = card.suit >= 2;
  // A mouse picks the card up on press rather than on release: waiting for
  // the button to come back up adds a tenth of a second that reads as lag.
  // The click that follows is then skipped. Touch and the keyboard still
  // act on click, so swiping the hand on a phone doesn't select cards.
  const pressed = useRef(false);
  return (
    <button
      className={`${styles.playingCard} ${small ? styles.cardSmall : ""} ${
        selected ? styles.cardSelected : ""
      } ${red ? styles.cardRed : ""}`}
      onPointerDown={(e) => {
        if (!onClick || e.pointerType !== "mouse" || e.button !== 0) return;
        pressed.current = true;
        onClick();
        // The card lifts away as it's picked, so the release can land on
        // something else and no click reaches this card to clear the flag.
        // Clear it just after the release instead (a click, if there is
        // one, runs before the timer).
        const done = new AbortController();
        const release = () => {
          done.abort();
          setTimeout(() => {
            pressed.current = false;
          }, 0);
        };
        window.addEventListener("pointerup", release, { signal: done.signal });
        window.addEventListener("pointercancel", release, {
          signal: done.signal,
        });
      }}
      onClick={(e) => {
        const handled = pressed.current && e.detail > 0;
        pressed.current = false;
        if (!handled) onClick?.();
      }}
      disabled={!onClick}
      tabIndex={onClick ? 0 : -1}
    >
      <span>{RANK_LABELS[card.rank]}</span>
      <span className={styles.cardSuit}>{SUIT_SYMBOLS[card.suit]}</span>
    </button>
  );
}

export default function TienLenBoard() {
  const [game, setGame] = useState<TienLenState>(() =>
    newGame(Math.random, 2)
  );
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [awarded, setAwarded] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  /** The level waiting for a second tap, as switching drops this round. */
  const [asking, setAsking] = useState<Difficulty | null>(null);
  const earn = useGameStore((s) => s.earn);
  const difficulty = useGameStore((s) => s.tienlenDifficulty);
  const setDifficulty = useGameStore((s) => s.setTienlenDifficulty);
  const awardedRef = useRef(false);

  const roundDone = game.phase === "roundOver";
  const humanWon = game.finished[0] === 0;
  const botTurn = game.phase === "playing" && game.currentSeat === 1;

  // The bot moves after a beat, until it's the human's turn or the round ends.
  useEffect(() => {
    if (roundDone || game.currentSeat !== 1) return;
    let stale = false;
    const beat = new Promise((resolve) => setTimeout(resolve, 450));
    Promise.all([askBot(difficulty, game, 1), beat]).then(([move]) => {
      if (stale) return;
      playSfx(move.kind === "play" ? "play" : "pass");
      setGame(applyMove(game, move));
    });
    return () => {
      stale = true;
    };
  }, [game, roundDone, difficulty]);

  // An unanswered "redeal?" goes away by itself.
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(null), 4000);
    return () => clearTimeout(timer);
  }, [asking]);

  // Award points once, when the round ends.
  useEffect(() => {
    if (!roundDone || awardedRef.current) return;
    awardedRef.current = true;
    const raw = pointsForResult(game, difficulty);
    const botCardsLeft =
      game.finished[0] === 0 ? game.hands[1].length : undefined;
    setAwarded(raw > 0 ? earn("tienlen", raw, botCardsLeft) : 0);
    playSfx(game.finished[0] === 0 ? "win" : "lose", 0.25);
  }, [roundDone, game, earn, difficulty]);

  const selectedCards = useMemo(
    () => game.hands[0].filter((c) => selected.has(c.id)),
    [game.hands, selected]
  );

  const selectedCombo = useMemo(
    () => (selectedCards.length > 0 ? classifyCombo(selectedCards) : null),
    [selectedCards]
  );

  const isHumanTurn = game.phase === "playing" && game.currentSeat === 0;
  const canPlay =
    isHumanTurn &&
    selectedCombo !== null &&
    (game.topCombo === null
      ? !game.firstMoveOfGame ||
        selectedCombo.cards.some((c) => c.id === game.mustIncludeCardId)
      : canBeat(game.topCombo, selectedCombo));

  const toggleCard = (id: number) => {
    if (!isHumanTurn) return;
    playSfx(selected.has(id) ? "deselect" : "select");
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const play = () => {
    if (!canPlay || !selectedCombo) return;
    playSfx("play");
    setGame(applyMove(game, { kind: "play", combo: selectedCombo }));
    setSelected(new Set());
  };

  const pass = () => {
    if (!isHumanTurn || game.topCombo === null) return;
    playSfx("pass");
    setGame(applyMove(game, { kind: "pass" }));
    setSelected(new Set());
  };

  const reset = () => {
    setGame(newGame(Math.random, 2));
    setSelected(new Set());
    setAwarded(null);
    setAsking(null);
    awardedRef.current = false;
  };

  // Each level pays differently, so switching always deals a new round. Once
  // you've made a move, it takes a second tap.
  const midRound = !roundDone && game.history.some((h) => h.seat === 0);
  const pickDifficulty = (level: Difficulty) => {
    if (level === difficulty) {
      setAsking(null);
      return;
    }
    if (midRound && asking !== level) {
      setAsking(level);
      return;
    }
    setDifficulty(level);
    reset();
  };

  const botCards = game.hands[1].length;
  const botMid = (botCards - 1) / 2;
  const hand = game.hands[0];
  const handMid = (hand.length - 1) / 2;
  const fanStep = Math.min(4.5, 55 / Math.max(hand.length, 1));
  const mustLead = game.firstMoveOfGame && game.topCombo === null;
  // Only says something when the picked cards can't be played, and why.
  const problem =
    !isHumanTurn || selectedCards.length === 0 || canPlay
      ? ""
      : !selectedCombo
        ? "not a combo"
        : mustLead
          ? `needs the ${cardLabel(game.mustIncludeCardId)}`
          : "doesn't beat the table";

  // The board stays mounted behind the rules view, so the game (and the
  // bot's pending move) picks up exactly where it left off.
  if (showRules) {
    return (
      <div className={styles.gameWrap}>
        <TienLenRules onBack={() => setShowRules(false)} />
      </div>
    );
  }

  return (
    <div className={styles.gameWrap}>
      {/* whose turn it is, and the rules */}
      <div className={styles.tlTopRow}>
        {roundDone ? (
          <span />
        ) : (
          <span
            // Re-mounting on each change of turn replays the pop-in.
            key={isHumanTurn ? "you" : "bot"}
            className={`${styles.tlTurn} ${isHumanTurn ? styles.tlTurnYou : ""}`}
            role="status"
          >
            <span className={styles.tlTurnDot} aria-hidden />
            {isHumanTurn ? "your turn" : "robo-jayden is thinking"}
            {isHumanTurn && (
              <span className={styles.tlTurnSub}>
                {game.topCombo ? "beat it or pass" : "you lead"}
              </span>
            )}
          </span>
        )}
        <div className={styles.tlLevels} role="group" aria-label="difficulty">
          {DIFFICULTIES.map((level) => (
            <button
              key={level}
              className={`${styles.tlLevel} ${
                midRound && asking === level ? styles.tlLevelAsking : ""
              }`}
              aria-pressed={level === difficulty}
              title={`win = ${REWARDS[level].win}◆ + ${REWARDS[level].perCard}◆ per card left · deals a new hand`}
              onClick={() => pickDifficulty(level)}
            >
              {midRound && asking === level ? "redeal?" : level}
            </button>
          ))}
        </div>
        <button
          className={`btn ${styles.tlHelpBtn}`}
          onClick={() => setShowRules(true)}
        >
          how to play
        </button>
      </div>

      <div className={styles.tlScene}>
        {/* the dealer across the table */}
        <div className={styles.tlDealer}>
          <div
            className={`${styles.tlAvatarLarge} ${
              botTurn ? styles.tlAvatarActive : ""
            }`}
          >
            <RoboJayden thinking={botTurn} />
          </div>
          {botCards > 0 && (
            <div className={styles.tlDealerCards} aria-hidden>
              {Array.from({ length: botCards }, (_, i) => (
                <span
                  key={i}
                  className={styles.tlCardBack}
                  style={{ transform: `rotate(${(i - botMid) * 7}deg)` }}
                />
              ))}
            </div>
          )}
          <span className={`${styles.tlDealerName} mono`}>
            robo-jayden · {botCards} cards
            {game.passed[1] && !roundDone ? " · passed" : ""}
          </span>
        </div>

        {/* the felt */}
        <div className={styles.tlFelt}>
          {roundDone ? (
            <div className={styles.tlResult}>
              <p className={styles.pongResult}>
                {humanWon
                  ? `you win! +${awarded} ◆`
                  : "robo-jayden wins — no points this time"}
              </p>
              {/* the play that ended it, so the last move isn't a mystery */}
              {game.lastPlay && (
                <div className={styles.tlLastPlay}>
                  <span className={styles.tlPlayedBy}>
                    {humanWon ? "you went out with" : "robo-jayden went out with"}
                  </span>
                  <div className={styles.tlPile}>
                    {game.lastPlay.combo.cards.map((card) => (
                      <PlayingCard key={card.id} card={card} small />
                    ))}
                  </div>
                </div>
              )}
              <button className="btn btn-accent" onClick={reset}>
                deal again
              </button>
            </div>
          ) : game.lastPlay && game.topCombo ? (
            <>
              <span className={`${styles.tlPlayedBy}`}>
                {game.lastPlay.seat === 0 ? "you played" : "robo-jayden played"}
              </span>
              <div className={styles.tlPile}>
                {game.topCombo.cards.map((card) => (
                  <PlayingCard key={card.id} card={card} small />
                ))}
              </div>
            </>
          ) : (
            <span className={styles.tlFeltHint}>
              {isHumanTurn
                ? mustLead
                  ? `lead with the ${cardLabel(game.mustIncludeCardId)}`
                  : "table's clear"
                : "robo-jayden leads…"}
            </span>
          )}
          <span className={`${styles.tlFeltText} mono`} aria-hidden>
            · FIRST OUT PAYS {REWARDS[difficulty].win}◆ +{" "}
            {REWARDS[difficulty].perCard}◆ PER CARD LEFT ·
          </span>
        </div>

        {/* your hand, held first-person. The fan splays wider than a phone
            screen, so the wrapper scrolls sideways there (see games.module.css,
            which also flattens the fan via --tl-fan-scale). */}
        {!roundDone && (
          <div className={styles.tlHandScroll}>
            <div
              className={styles.tlHandFan}
              style={{ "--tl-fan-step": `${fanStep}deg` } as React.CSSProperties}
            >
              {hand.map((card, i) => (
                <span
                  key={card.id}
                  className={styles.tlFanSlot}
                  style={{ "--tl-fan-i": i - handMid } as React.CSSProperties}
                >
                  <PlayingCard
                    card={card}
                    selected={selected.has(card.id)}
                    onClick={() => toggleCard(card.id)}
                  />
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {!roundDone && (
        <div className={styles.statusRow}>
          {/* pass far left, play far right — too easy to misclick side by side */}
          <button
            className="btn"
            onClick={pass}
            disabled={!isHumanTurn || game.topCombo === null}
          >
            pass
          </button>
          <span className={`${styles.tlStatusText} text-dim`} role="status">
            {problem}
          </span>
          <button
            className="btn btn-accent"
            onClick={play}
            disabled={!canPlay}
          >
            {canPlay && selectedCombo
              ? `play ${COMBO_NAMES[selectedCombo.type]}`
              : "play"}
          </button>
        </div>
      )}
    </div>
  );
}
