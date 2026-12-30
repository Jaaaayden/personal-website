import { Suspense } from "react";
import Image from "next/image";
import Tabs from "@/components/tabs/Tabs";
import GamesSection from "@/components/games/GamesSection";
import FrontPageOnly from "@/components/home/FrontPageOnly";
import HeroBio from "@/components/home/HeroBio";
import HeroStatus from "@/components/home/HeroStatus";
import HobbiesOnly from "@/components/home/HobbiesOnly";
import styles from "./page.module.css";

/** ♥ and ♠ with the text-style selector, so phones don't draw emoji. */
const HEART = String.fromCharCode(0x2665, 0xfe0e);
const SPADE = String.fromCharCode(0x2660, 0xfe0e);

export default function Home() {
  return (
    <main className={styles.main}>
      <div className={styles.fold}>
        <section className={styles.hero}>
          <h1 className={`${styles.heroName} rise`}>Jayden Le</h1>
          <p
            className={`${styles.heroTagline} text-dim rise`}
            style={{ "--rise": 1 } as React.CSSProperties}
          >
            a place for me to yap about software, games, music, and food
          </p>
          <HeroStatus />
          <Suspense fallback={null}>
            <HeroBio />
          </Suspense>
          {/* A framed portrait. On the hobbies tab it becomes seven-deuce
              offsuit, the worst hand in hold'em: a 7 in one corner, a 2 of
              another suit in the other. */}
          <figure
            className={`${styles.heroCard} rise`}
            style={{ "--rise": 2 } as React.CSSProperties}
          >
            <span className={styles.heroCardFace}>
              <Image
                src="/portrait-umbrella.webp"
                alt="Jayden Le"
                fill
                preload
                sizes="(max-width: 640px) 66px, 124px"
                className={styles.heroCardPhoto}
              />
            </span>
            <Suspense fallback={null}>
              <HobbiesOnly>
                <span className={`${styles.heroCardIndex} mono`} aria-hidden>
                  7<span className={styles.heroCardRed}>{HEART}</span>
                </span>
                <span
                  className={`${styles.heroCardIndex} ${styles.heroCardIndexFlip} mono`}
                  aria-hidden
                >
                  2<span>{SPADE}</span>
                </span>
              </HobbiesOnly>
            </Suspense>
          </figure>
        </section>

        <Suspense fallback={null}>
          <Tabs />
        </Suspense>
      </div>

      <Suspense fallback={null}>
        <FrontPageOnly>
          <GamesSection />
        </FrontPageOnly>
      </Suspense>
    </main>
  );
}
