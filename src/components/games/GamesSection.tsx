"use client";

import { useState, type ReactNode } from "react";
import Modal from "@/components/ui/Modal";
import ShopPanel from "@/components/shop/ShopPanel";
import PointsHud from "@/components/hud/PointsHud";
import GameCard from "./GameCard";
import ConnectFourBoard from "./ConnectFourBoard";
import PongCanvas from "./PongCanvas";
import SoundToggle from "./SoundToggle";
import TienLenBoard from "./TienLenBoard";
import type { GameId } from "@/lib/awards";
import { primeSfx } from "@/lib/sfx";
import styles from "./games.module.css";

const GAMES: Array<{
  id: GameId;
  title: string;
  blurb: ReactNode;
  reward: string;
}> = [
  {
    id: "tienlen",
    title: "tiến lên",
    blurb: "my childhood card game",
    reward: "30–120+ ◆ per win",
  },
  {
    id: "connect4",
    title: "connect four",
    blurb: "good ol' minimax",
    reward: "90 ◆ per win",
  },
  {
    id: "pong",
    title: "pong",
    blurb: (
      <>
        might be bad at ping pong but not at this &{" "}
        <a
          href="https://apps.apple.com/us/app/2-player-games-offline-games/id1465731199"
          target="_blank"
          rel="noreferrer"
        >
          2 player games
        </a>
      </>
    ),
    reward: "50+ ◆ per win",
  },
];

const TITLES: Record<GameId, string> = {
  tienlen: "tiến lên vs robo-jayden",
  connect4: "connect four vs the bot",
  pong: "pong vs the bot",
};

export default function GamesSection() {
  const [openGame, setOpenGame] = useState<GameId | null>(null);
  const [shopOpen, setShopOpen] = useState(false);

  return (
    <section id="games" className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>the arcade</h2>
          <p className={`${styles.sectionSub} text-dim`}>
            beat my bots to earn points, then spend them in the shop.
          </p>
        </div>
        <PointsHud onToggleShop={() => setShopOpen((v) => !v)} shopOpen={shopOpen} />
      </div>

      {shopOpen && (
        <div className={styles.shopWrap}>
          <ShopPanel />
        </div>
      )}

      <div className={styles.gameGrid}>
        {GAMES.map((game) => (
          <GameCard
            key={game.id}
            id={game.id}
            title={game.title}
            blurb={game.blurb}
            reward={game.reward}
            onPlay={() => {
              primeSfx();
              setOpenGame(game.id);
            }}
          />
        ))}
      </div>

      <Modal
        open={openGame !== null}
        onClose={() => setOpenGame(null)}
        label={openGame ? TITLES[openGame] : "game"}
        size="wide"
        closeOnBackdrop={false}
      >
        {openGame && (
          <>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{TITLES[openGame]}</h3>
              <SoundToggle />
            </div>
            {openGame === "tienlen" && <TienLenBoard />}
            {openGame === "connect4" && <ConnectFourBoard />}
            {openGame === "pong" && <PongCanvas />}
          </>
        )}
      </Modal>
    </section>
  );
}
