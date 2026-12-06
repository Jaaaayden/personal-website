"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BIO } from "@/content/about";
import { EMAIL, LINKS } from "@/content/links";
import styles from "@/app/page.module.css";

/**
 * Special phrases get bespoke links/colors; emails and bare domains become
 * accent-colored links automatically.
 */
const TOKEN =
  /(Department of Economics|AI safety|card\/board games|KBBQ, hotpot|fresh sushi|\bbeach\b|\b[Aa]lways\b|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:[\w-]+\.)+(?:com|org|net|dev|io|app|edu)(?:\/\S*)?)/g;

function renderToken(part: string, key: number) {
  if (/^always$/i.test(part)) {
    return (
      <strong key={key} className={styles.bioAlways}>
        {part}
      </strong>
    );
  }
  // The hobbies sentence: each hobby takes a colour of its own (chess-board
  // green, grilled brown, salmon, sea blue) and jumps to where it lives on
  // the site.
  if (part === "card/board games") {
    return (
      <Link key={key} href="/#games" className={`${styles.bioHobby} ${styles.bioGames}`}>
        {part}
      </Link>
    );
  }
  if (part === "KBBQ, hotpot" || part === "fresh sushi") {
    const tint = part === "fresh sushi" ? styles.bioSushi : styles.bioGrill;
    return (
      <a key={key} href="#good-eats" className={`${styles.bioHobby} ${tint}`}>
        {part}
      </a>
    );
  }
  if (part === "beach") {
    return (
      <a key={key} href="#cool-places" className={`${styles.bioHobby} ${styles.bioBeach}`}>
        {part}
      </a>
    );
  }
  if (part === "Department of Economics") {
    return (
      <span key={key} className={styles.bioGold}>
        {part}
      </span>
    );
  }
  if (part === "AI safety") {
    return (
      <a
        key={key}
        href="https://aisafetyatucla.org/"
        target="_blank"
        rel="noreferrer"
      >
        {part}
      </a>
    );
  }
  if (part.includes("@")) {
    return (
      <a key={key} href={`mailto:${part}`}>
        {part}
      </a>
    );
  }
  const isBruinwalk = part.startsWith("bruinwalk.");
  return (
    <a
      key={key}
      href={`https://${part}`}
      target="_blank"
      rel="noreferrer"
      className={isBruinwalk ? styles.bioBruinwalk : undefined}
    >
      {part}
    </a>
  );
}

function renderRich(text: string) {
  return text
    .split(TOKEN)
    .map((part, i) => (i % 2 === 0 ? part : renderToken(part, i)));
}

/**
 * Hero bio that swaps with the active tab. Must be used inside a <Suspense>
 * boundary (useSearchParams requirement).
 */
export default function HeroBio() {
  const tab = useSearchParams().get("tab");
  const paragraphs = tab === "hobbies" ? BIO.hobbies : BIO.work;

  return (
    <div
      className={`${styles.heroAbout} rise`}
      style={{ "--rise": 3 } as React.CSSProperties}
    >
      {paragraphs.map((paragraph) => {
        const text = typeof paragraph === "string" ? paragraph : paragraph.text;
        const className =
          typeof paragraph === "string"
            ? undefined
            : "lead" in paragraph
              ? styles.bioLead
              : styles.bioNote;
        return (
          <p key={text} className={className}>
            {renderRich(text)}
            {typeof paragraph === "object" && "mail" in paragraph && (
              <a
                href={LINKS.email}
                className={styles.bioMail}
                aria-label="Email me"
                title={EMAIL}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="17"
                  height="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                  <path d="m3.5 7 8.5 6.5L20.5 7" />
                </svg>
              </a>
            )}
          </p>
        );
      })}
    </div>
  );
}
